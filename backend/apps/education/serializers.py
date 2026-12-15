from rest_framework import serializers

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


class CourseCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseCategory
        fields = ("id", "name", "slug", "icon", "is_active")


class InstructorProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = InstructorProfile
        fields = (
            "id",
            "user",
            "display_name",
            "slug",
            "headline",
            "bio",
            "expertise",
            "avatar_url",
            "document_url",
            "city",
            "status",
            "is_verified",
            "rejection_reason",
            "created_at",
        )
        read_only_fields = ("user", "slug", "status", "is_verified", "rejection_reason", "created_at")


class CourseLessonSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseLesson
        fields = (
            "id",
            "module",
            "title",
            "content",
            "video_url",
            "resource_url",
            "duration_minutes",
            "is_free_preview",
            "quiz_question",
            "quiz_options",
            "quiz_correct_index",
            "sort_order",
        )

    def to_representation(self, instance):
        data = super().to_representation(instance)
        has_access = self.context.get("has_course_access", False)
        if not has_access and not instance.is_free_preview:
            data["content"] = ""
            data["video_url"] = ""
            data["resource_url"] = ""
            data["quiz_question"] = ""
            data["quiz_options"] = []
            data.pop("quiz_correct_index", None)
        return data


class CourseModuleSerializer(serializers.ModelSerializer):
    lessons = CourseLessonSerializer(many=True, read_only=True)

    class Meta:
        model = CourseModule
        fields = ("id", "course", "title", "sort_order", "lessons")


class CourseSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    instructor_name = serializers.CharField(source="instructor.display_name", read_only=True)
    instructor_slug = serializers.CharField(source="instructor.slug", read_only=True)
    instructor_headline = serializers.CharField(source="instructor.headline", read_only=True)
    instructor_verified = serializers.BooleanField(source="instructor.is_verified", read_only=True)
    modules = serializers.SerializerMethodField()
    is_enrolled = serializers.SerializerMethodField()
    submit_for_approval = serializers.BooleanField(write_only=True, required=False, default=True)
    initial_modules = serializers.JSONField(write_only=True, required=False)

    class Meta:
        model = Course
        fields = (
            "id",
            "instructor",
            "instructor_name",
            "instructor_slug",
            "instructor_headline",
            "instructor_verified",
            "category",
            "category_name",
            "title",
            "slug",
            "subtitle",
            "description",
            "thumbnail_url",
            "price",
            "level",
            "language",
            "duration_hours",
            "has_certificate",
            "rating_avg",
            "review_count",
            "enrollment_count",
            "status",
            "rejection_reason",
            "modules",
            "is_enrolled",
            "submit_for_approval",
            "initial_modules",
            "created_at",
        )
        read_only_fields = (
            "instructor",
            "slug",
            "rating_avg",
            "review_count",
            "enrollment_count",
            "status",
            "rejection_reason",
            "created_at",
        )

    def _has_access(self, obj) -> bool:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return False
        if user.is_staff or obj.instructor.user_id == user.id:
            return True
        return Enrollment.objects.filter(student=user, course=obj, payment_status="paid").exists()

    def get_modules(self, obj):
        has_access = self._has_access(obj)
        return CourseModuleSerializer(
            obj.modules.prefetch_related("lessons").all(),
            many=True,
            context={**self.context, "has_course_access": has_access},
        ).data

    def get_is_enrolled(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return False
        return Enrollment.objects.filter(student=user, course=obj).exists()


class CertificateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certificate
        fields = ("certificate_code", "issued_at")


class LessonProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = LessonProgress
        fields = ("lesson", "is_completed", "quiz_passed", "completed_at")


class EnrollmentSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)
    course_slug = serializers.CharField(source="course.slug", read_only=True)
    course_thumbnail = serializers.CharField(source="course.thumbnail_url", read_only=True)
    instructor_name = serializers.CharField(source="course.instructor.display_name", read_only=True)
    certificate = CertificateSerializer(read_only=True)
    lesson_progress = LessonProgressSerializer(many=True, read_only=True)

    class Meta:
        model = Enrollment
        fields = (
            "id",
            "course",
            "course_title",
            "course_slug",
            "course_thumbnail",
            "instructor_name",
            "payment_status",
            "amount_paid",
            "progress_percent",
            "completed_at",
            "certificate",
            "lesson_progress",
            "created_at",
        )


class CourseReviewSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = CourseReview
        fields = ("id", "course", "user", "user_name", "rating", "comment", "created_at")
        read_only_fields = ("course", "user", "user_name", "created_at")
