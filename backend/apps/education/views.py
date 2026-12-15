import uuid

from django.db import transaction
from django.db.models import Avg, F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import generics, permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, UserRole
from apps.common.models import PUBLIC_LISTING_STATUSES, ApprovalStatus
from apps.common.permissions import IsAdminOrModerator
from apps.education.models import (
    Certificate,
    Course,
    CourseCategory,
    CourseLesson,
    CourseModule,
    CourseReview,
    Enrollment,
    InstructorProfile,
    LessonProgress,
)
from apps.education.serializers import (
    CourseCategorySerializer,
    CourseLessonSerializer,
    CourseModuleSerializer,
    CourseReviewSerializer,
    CourseSerializer,
    EnrollmentSerializer,
    InstructorProfileSerializer,
)
from apps.moderation.services import upsert_submission
from apps.notifications.services import notify_user


class CourseCategoryListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = CourseCategorySerializer
    pagination_class = None

    def get_queryset(self):
        return CourseCategory.objects.filter(is_active=True)


class InstructorProfileViewSet(viewsets.ModelViewSet):
    serializer_class = InstructorProfileSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if self.request.query_params.get("mine") == "1" and user.is_authenticated:
            return InstructorProfile.objects.filter(user=user)
        if IsAdminOrModerator().has_permission(self.request, self):
            return InstructorProfile.objects.all()
        return InstructorProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        existing = InstructorProfile.objects.filter(user=request.user).first()
        if existing:
            serializer = self.get_serializer(existing, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            instructor = serializer.save(status=ApprovalStatus.PENDING_REVIEW, is_verified=False)
        else:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            base_slug = slugify(serializer.validated_data["display_name"])[:150] or "instructor"
            instructor = serializer.save(
                user=request.user,
                slug=f"{base_slug}-{uuid.uuid4().hex[:6]}",
                status=ApprovalStatus.PENDING_REVIEW,
            )
            role, _ = Role.objects.get_or_create(
                code="instructor", defaults={"name": "Instructor", "requires_verification": True}
            )
            UserRole.objects.get_or_create(user=request.user, role=role, defaults={"status": UserRole.Status.PENDING})

        upsert_submission(
            user=request.user,
            module="education",
            target_type="instructor_profile",
            target_id=instructor.id,
            title_snapshot=f"Instructor: {instructor.display_name}",
            status=ApprovalStatus.PENDING_REVIEW,
        )
        return Response(InstructorProfileSerializer(instructor).data, status=status.HTTP_201_CREATED)


class CourseViewSet(viewsets.ModelViewSet):
    serializer_class = CourseSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if self.request.query_params.get("mine") == "1" and user.is_authenticated:
            qs = Course.objects.filter(instructor__user=user)
        elif IsAdminOrModerator().has_permission(self.request, self):
            qs = Course.objects.all()
        else:
            qs = Course.objects.filter(status__in=PUBLIC_LISTING_STATUSES)
        qs = qs.select_related("instructor", "category").prefetch_related("modules__lessons")

        params = self.request.query_params
        if params.get("category"):
            qs = qs.filter(category__slug=params["category"])
        if params.get("level"):
            qs = qs.filter(level=params["level"])
        if params.get("max_price"):
            qs = qs.filter(price__lte=params["max_price"])
        if params.get("search"):
            q = params["search"].strip()
            qs = qs.filter(Q(title__icontains=q) | Q(subtitle__icontains=q) | Q(description__icontains=q))
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        instructor = InstructorProfile.objects.filter(user=request.user).first()
        if not instructor:
            raise ValidationError("Please complete your Instructor profile before creating a course.")
        if instructor.status not in PUBLIC_LISTING_STATUSES:
            raise ValidationError("Your Instructor profile is pending admin verification.")

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        submit_flag = serializer.validated_data.pop("submit_for_approval", True)
        initial_modules = serializer.validated_data.pop("initial_modules", [])

        base_slug = slugify(serializer.validated_data["title"])[:180] or "course"
        target_status = ApprovalStatus.PENDING_REVIEW if submit_flag else ApprovalStatus.DRAFT
        course = serializer.save(
            instructor=instructor,
            slug=f"{base_slug}-{uuid.uuid4().hex[:6]}",
            status=target_status,
        )
        if isinstance(initial_modules, list):
            for idx, mod in enumerate(initial_modules):
                cm = CourseModule.objects.create(
                    course=course, title=mod.get("title", f"Module {idx + 1}"), sort_order=idx
                )
                for l_idx, les in enumerate(mod.get("lessons", [])):
                    CourseLesson.objects.create(
                        module=cm,
                        title=les.get("title", f"Lesson {l_idx + 1}"),
                        content=les.get("content", ""),
                        video_url=les.get("video_url", ""),
                        duration_minutes=les.get("duration_minutes", 15),
                        is_free_preview=bool(les.get("is_free_preview", False)),
                        sort_order=l_idx,
                    )

        upsert_submission(
            user=request.user,
            module="education",
            target_type="course",
            target_id=course.id,
            title_snapshot=course.title,
            status=target_status,
        )
        return Response(CourseSerializer(course, context={"request": request}).data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.instructor.user_id != request.user.id and not IsAdminOrModerator().has_permission(request, self):
            raise PermissionDenied("Not authorized to edit this course.")
        serializer = self.get_serializer(instance, data=request.data, partial=kwargs.pop("partial", False))
        serializer.is_valid(raise_exception=True)
        submit_flag = serializer.validated_data.pop("submit_for_approval", None)
        serializer.validated_data.pop("initial_modules", None)
        course = serializer.save()
        if submit_flag is True or course.status in PUBLIC_LISTING_STATUSES:
            course.status = ApprovalStatus.PENDING_REVIEW
            course.save(update_fields=["status", "updated_at"])
            upsert_submission(
                user=course.instructor.user,
                module="education",
                target_type="course",
                target_id=course.id,
                title_snapshot=course.title,
                status=ApprovalStatus.PENDING_REVIEW,
            )
        return Response(CourseSerializer(course, context={"request": request}).data)


class CourseModuleCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, course_id):
        course = get_object_or_404(Course, pk=course_id, instructor__user=request.user)
        serializer = CourseModuleSerializer(data={**request.data, "course": course.id})
        serializer.is_valid(raise_exception=True)
        mod = serializer.save()
        return Response(CourseModuleSerializer(mod).data, status=status.HTTP_201_CREATED)


class CourseLessonCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, module_id):
        mod = get_object_or_404(CourseModule, pk=module_id, course__instructor__user=request.user)
        serializer = CourseLessonSerializer(data={**request.data, "module": mod.id})
        serializer.is_valid(raise_exception=True)
        lesson = serializer.save()
        return Response(
            CourseLessonSerializer(lesson, context={"has_course_access": True}).data,
            status=status.HTTP_201_CREATED,
        )


class EnrollmentListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = EnrollmentSerializer

    def get_queryset(self):
        return (
            Enrollment.objects.filter(student=self.request.user)
            .select_related("course__instructor", "certificate")
            .prefetch_related("lesson_progress")
        )

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        course_id = request.data.get("course")
        course = get_object_or_404(Course, pk=course_id, status__in=PUBLIC_LISTING_STATUSES)
        existing = Enrollment.objects.filter(student=request.user, course=course).first()
        if existing:
            return Response(EnrollmentSerializer(existing).data)

        if course.price > 0 and not request.data.get("payment_verified"):
            # Require payment via /payments/create/ and /payments/verify/ for paid courses;
            # create pending enrollment or instruct frontend to complete Razorpay checkout.
            return Response(
                {
                    "requires_payment": True,
                    "course_id": course.id,
                    "amount": str(course.price),
                    "message": "Complete Razorpay payment to unlock this course.",
                },
                status=status.HTTP_402_PAYMENT_REQUIRED,
            )

        enrollment = Enrollment.objects.create(
            student=request.user,
            course=course,
            payment_status="paid",
            amount_paid=course.price,
        )
        Course.objects.filter(pk=course.pk).update(enrollment_count=F("enrollment_count") + 1)
        notify_user(
            request.user,
            category="education",
            title=f"Enrolled: {course.title}",
            message=f"You are now enrolled in {course.title}. Start learning anytime!",
            link="/dashboard/courses",
        )
        return Response(EnrollmentSerializer(enrollment).data, status=status.HTTP_201_CREATED)


class CompleteLessonView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, lesson_id):
        lesson = get_object_or_404(CourseLesson, pk=lesson_id)
        course = lesson.module.course
        enrollment = get_object_or_404(Enrollment, student=request.user, course=course)

        quiz_passed = True
        if lesson.quiz_question and lesson.quiz_options:
            selected_idx = request.data.get("quiz_answer_index")
            if selected_idx is not None and int(selected_idx) != lesson.quiz_correct_index:
                raise ValidationError("Incorrect quiz answer. Please try again.")

        progress, _ = LessonProgress.objects.update_or_create(
            enrollment=enrollment,
            lesson=lesson,
            defaults={"is_completed": True, "quiz_passed": quiz_passed, "completed_at": timezone.now()},
        )

        total_lessons = CourseLesson.objects.filter(module__course=course).count() or 1
        completed_lessons = LessonProgress.objects.filter(enrollment=enrollment, is_completed=True).count()
        pct = min(100, int((completed_lessons / total_lessons) * 100))
        enrollment.progress_percent = pct
        if pct >= 100 and not enrollment.completed_at:
            enrollment.completed_at = timezone.now()
            if course.has_certificate and not hasattr(enrollment, "certificate"):
                Certificate.objects.create(
                    enrollment=enrollment,
                    certificate_code=f"DBY-CERT-{uuid.uuid4().hex[:8].upper()}",
                )
        enrollment.save()
        return Response(EnrollmentSerializer(enrollment).data)


class CourseReviewListCreateView(generics.ListCreateAPIView):
    serializer_class = CourseReviewSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        return CourseReview.objects.filter(course_id=self.kwargs["course_id"]).select_related("user")

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        course = get_object_or_404(Course, pk=self.kwargs["course_id"])
        if not Enrollment.objects.filter(student=request.user, course=course).exists():
            raise PermissionDenied("Only enrolled students can review this course.")
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = serializer.save(course=course, user=request.user)
        agg = course.reviews.aggregate(avg=Avg("rating"))
        course.rating_avg = round(agg["avg"] or 0, 2)
        course.review_count = course.reviews.count()
        course.save(update_fields=["rating_avg", "review_count"])
        return Response(CourseReviewSerializer(review).data, status=status.HTTP_201_CREATED)
