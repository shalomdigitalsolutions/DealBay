import uuid

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import generics, permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, UserRole
from apps.common.models import PUBLIC_LISTING_STATUSES, ApprovalStatus
from apps.common.permissions import IsAdminOrModerator
from apps.jobs.models import (
    EmployerProfile,
    Job,
    JobApplication,
    JobCategory,
    JobSeekerProfile,
    Resume,
    SavedJob,
)
from apps.jobs.serializers import (
    EmployerProfileSerializer,
    JobApplicationSerializer,
    JobCategorySerializer,
    JobSeekerProfileSerializer,
    JobSerializer,
    ResumeSerializer,
    SavedJobSerializer,
)
from apps.moderation.services import upsert_submission
from apps.notifications.services import notify_user


class JobCategoryListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = JobCategorySerializer
    pagination_class = None

    def get_queryset(self):
        return JobCategory.objects.filter(is_active=True)


class JobSeekerProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=request.user)
        return Response(JobSeekerProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=request.user)
        serializer = JobSeekerProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ResumeListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ResumeSerializer
    pagination_class = None

    def get_queryset(self):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=self.request.user)
        return Resume.objects.filter(job_seeker=profile)

    def perform_create(self, serializer):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=self.request.user)
        if serializer.validated_data.get("is_default", True):
            Resume.objects.filter(job_seeker=profile, is_default=True).update(is_default=False)
        serializer.save(job_seeker=profile)


class EmployerProfileViewSet(viewsets.ModelViewSet):
    serializer_class = EmployerProfileSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if self.request.query_params.get("mine") == "1" and user.is_authenticated:
            return EmployerProfile.objects.filter(user=user)
        if IsAdminOrModerator().has_permission(self.request, self):
            return EmployerProfile.objects.all()
        return EmployerProfile.objects.filter(status__in=PUBLIC_LISTING_STATUSES)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        existing = EmployerProfile.objects.filter(user=request.user).first()
        if existing:
            serializer = self.get_serializer(existing, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            emp = serializer.save(status=ApprovalStatus.PENDING_REVIEW, is_verified=False)
        else:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            base_slug = slugify(serializer.validated_data["company_name"])[:160] or "company"
            emp = serializer.save(
                user=request.user,
                slug=f"{base_slug}-{uuid.uuid4().hex[:6]}",
                status=ApprovalStatus.PENDING_REVIEW,
            )
            role, _ = Role.objects.get_or_create(
                code="employer", defaults={"name": "Employer", "requires_verification": True}
            )
            UserRole.objects.get_or_create(user=request.user, role=role, defaults={"status": UserRole.Status.PENDING})

        upsert_submission(
            user=request.user,
            module="jobs",
            target_type="employer_profile",
            target_id=emp.id,
            title_snapshot=f"Employer: {emp.company_name}",
            status=ApprovalStatus.PENDING_REVIEW,
        )
        return Response(EmployerProfileSerializer(emp).data, status=status.HTTP_201_CREATED)


class JobViewSet(viewsets.ModelViewSet):
    serializer_class = JobSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if self.request.query_params.get("mine") == "1" and user.is_authenticated:
            qs = Job.objects.filter(employer__user=user)
        elif IsAdminOrModerator().has_permission(self.request, self):
            qs = Job.objects.all()
        else:
            qs = Job.objects.filter(status__in=PUBLIC_LISTING_STATUSES, is_active=True)
        qs = qs.select_related("employer", "category")

        params = self.request.query_params
        if params.get("category"):
            qs = qs.filter(category__slug=params["category"])
        if params.get("city"):
            qs = qs.filter(city__icontains=params["city"])
        if params.get("employment_type"):
            qs = qs.filter(employment_type=params["employment_type"])
        if params.get("min_salary"):
            qs = qs.filter(salary_max_inr__gte=params["min_salary"])
        if params.get("experience"):
            qs = qs.filter(experience_min_years__lte=params["experience"])
        if params.get("search"):
            q = params["search"].strip()
            qs = qs.filter(
                Q(title__icontains=q) | Q(skills_required__icontains=q) | Q(employer__company_name__icontains=q)
            )
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        employer = EmployerProfile.objects.filter(user=request.user).first()
        if not employer:
            raise ValidationError("Please register your Employer Profile before posting jobs.")
        if employer.status not in PUBLIC_LISTING_STATUSES:
            raise ValidationError("Your Employer Profile is pending admin verification.")

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        submit_flag = serializer.validated_data.pop("submit_for_approval", True)
        base_slug = slugify(serializer.validated_data["title"])[:180] or "job"
        target_status = ApprovalStatus.PENDING_REVIEW if submit_flag else ApprovalStatus.DRAFT
        job = serializer.save(
            employer=employer,
            slug=f"{base_slug}-{uuid.uuid4().hex[:6]}",
            status=target_status,
        )
        upsert_submission(
            user=request.user,
            module="jobs",
            target_type="job",
            target_id=job.id,
            title_snapshot=job.title,
            status=target_status,
        )
        return Response(JobSerializer(job).data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.employer.user_id != request.user.id and not IsAdminOrModerator().has_permission(request, self):
            raise PermissionDenied("Not authorized to edit this job.")
        serializer = self.get_serializer(instance, data=request.data, partial=kwargs.pop("partial", False))
        serializer.is_valid(raise_exception=True)
        submit_flag = serializer.validated_data.pop("submit_for_approval", None)
        job = serializer.save()
        if submit_flag is True or job.status in PUBLIC_LISTING_STATUSES:
            job.status = ApprovalStatus.PENDING_REVIEW
            job.save(update_fields=["status", "updated_at"])
            upsert_submission(
                user=job.employer.user,
                module="jobs",
                target_type="job",
                target_id=job.id,
                title_snapshot=job.title,
                status=ApprovalStatus.PENDING_REVIEW,
            )
        return Response(JobSerializer(job).data)


class JobApplicationListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = JobApplicationSerializer

    def get_queryset(self):
        role = self.request.query_params.get("role", "applicant")
        if role == "employer":
            qs = JobApplication.objects.filter(job__employer__user=self.request.user)
            job_id = self.request.query_params.get("job_id")
            if job_id:
                qs = qs.filter(job_id=job_id)
            return qs.select_related("job__employer", "applicant", "resume")
        return JobApplication.objects.filter(applicant=self.request.user).select_related("job__employer", "resume")

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        job_id = request.data.get("job")
        job = get_object_or_404(Job, pk=job_id, status__in=PUBLIC_LISTING_STATUSES, is_active=True)
        if job.employer.user_id == request.user.id:
            raise ValidationError("You cannot apply to your own job posting.")
        if JobApplication.objects.filter(job=job, applicant=request.user).exists():
            raise ValidationError("You have already applied for this job.")

        resume = None
        resume_id = request.data.get("resume")
        if resume_id:
            resume = get_object_or_404(Resume, pk=resume_id, job_seeker__user=request.user)
        resume_url = request.data.get("resume_url_snapshot") or (resume.file_url if resume else "")

        app = JobApplication.objects.create(
            job=job,
            applicant=request.user,
            resume=resume,
            resume_url_snapshot=resume_url,
            cover_letter=request.data.get("cover_letter", ""),
        )
        notify_user(
            job.employer.user,
            category="jobs",
            title=f"New Application: {job.title}",
            message=f"{request.user.full_name} applied for {job.title}.",
            link="/dashboard/applications",
        )
        return Response(JobApplicationSerializer(app).data, status=status.HTTP_201_CREATED)


class JobApplicationStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        application = get_object_or_404(JobApplication, pk=pk, job__employer__user=request.user)
        new_status = request.data.get("status")
        valid = [c[0] for c in JobApplication.Status.choices]
        if new_status not in valid:
            raise ValidationError(f"Invalid application status. Choose from: {', '.join(valid)}")
        application.status = new_status
        if request.data.get("interview_date"):
            application.interview_date = request.data["interview_date"]
        if "interview_notes" in request.data:
            application.interview_notes = request.data["interview_notes"]
        if "employer_notes" in request.data:
            application.employer_notes = request.data["employer_notes"]
        application.save()
        notify_user(
            application.applicant,
            category="jobs",
            title=f"Application Update: {application.job.title}",
            message=f"Your application status is now {new_status.replace('_', ' ').title()}.",
            link="/dashboard/applications",
            send_email=True,
        )
        return Response(JobApplicationSerializer(application).data)


class SavedJobView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        saved = SavedJob.objects.filter(user=request.user).select_related("job__employer", "job__category")
        return Response({"results": SavedJobSerializer(saved, many=True).data})

    def post(self, request):
        job_id = request.data.get("job_id")
        job = get_object_or_404(Job, pk=job_id, status__in=PUBLIC_LISTING_STATUSES)
        item, _ = SavedJob.objects.get_or_create(user=request.user, job=job)
        return Response(SavedJobSerializer(item).data, status=status.HTTP_201_CREATED)


class SavedJobDeleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, job_id):
        SavedJob.objects.filter(user=request.user, job_id=job_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
