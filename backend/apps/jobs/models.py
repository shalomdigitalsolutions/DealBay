from django.conf import settings
from django.db import models

from apps.common.models import ApprovalStatus, SoftDeleteModel, TimeStampedModel


class JobCategory(TimeStampedModel):
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    icon = models.CharField(max_length=50, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "job_categories"
        ordering = ["name"]

    def __str__(self):
        return self.name


class JobSeekerProfile(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="job_seeker_profile"
    )
    headline = models.CharField(max_length=180, blank=True)
    qualifications = models.CharField(max_length=255, blank=True)
    experience_years = models.PositiveSmallIntegerField(default=0)
    skills = models.TextField(blank=True)
    preferred_locations = models.CharField(max_length=255, blank=True)
    expected_salary_inr = models.PositiveIntegerField(null=True, blank=True)
    city = models.CharField(max_length=80, blank=True)
    state = models.CharField(max_length=80, blank=True)

    class Meta:
        db_table = "job_seeker_profiles"


class EmployerProfile(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="employer_profile"
    )
    company_name = models.CharField(max_length=180, db_index=True)
    slug = models.SlugField(max_length=200, unique=True)
    industry = models.CharField(max_length=120)
    company_size = models.CharField(max_length=60, blank=True)
    website_url = models.CharField(max_length=300, blank=True)
    logo_url = models.CharField(max_length=500, blank=True)
    document_url = models.CharField(max_length=500, blank=True)
    description = models.TextField()
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING_REVIEW, db_index=True
    )
    is_verified = models.BooleanField(default=False, db_index=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = "employer_profiles"
        ordering = ["-created_at"]

    def __str__(self):
        return self.company_name


class Resume(TimeStampedModel):
    job_seeker = models.ForeignKey(JobSeekerProfile, on_delete=models.CASCADE, related_name="resumes")
    title = models.CharField(max_length=150)
    file_url = models.CharField(max_length=500)
    is_default = models.BooleanField(default=True)

    class Meta:
        db_table = "resumes"
        ordering = ["-is_default", "-created_at"]


class Job(SoftDeleteModel):
    class EmploymentType(models.TextChoices):
        FULL_TIME = "full_time", "Full Time"
        PART_TIME = "part_time", "Part Time"
        CONTRACT = "contract", "Contract"
        INTERNSHIP = "internship", "Internship"
        REMOTE = "remote", "Remote"

    employer = models.ForeignKey(EmployerProfile, on_delete=models.CASCADE, related_name="jobs")
    category = models.ForeignKey(JobCategory, on_delete=models.PROTECT, related_name="jobs")
    title = models.CharField(max_length=220, db_index=True)
    slug = models.SlugField(max_length=240, unique=True)
    description = models.TextField()
    qualifications = models.CharField(max_length=255)
    skills_required = models.TextField()
    experience_min_years = models.PositiveSmallIntegerField(default=0)
    experience_max_years = models.PositiveSmallIntegerField(default=5)
    salary_min_inr = models.PositiveIntegerField(default=300000, db_index=True)
    salary_max_inr = models.PositiveIntegerField(default=800000, db_index=True)
    employment_type = models.CharField(
        max_length=20, choices=EmploymentType.choices, default=EmploymentType.FULL_TIME, db_index=True
    )
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80)
    is_remote = models.BooleanField(default=False)
    openings = models.PositiveSmallIntegerField(default=1)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.DRAFT, db_index=True
    )
    rejection_reason = models.TextField(blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "jobs"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["status", "city", "employment_type"])]

    def __str__(self):
        return self.title


class JobApplication(TimeStampedModel):
    class Status(models.TextChoices):
        APPLIED = "applied", "Applied"
        UNDER_REVIEW = "under_review", "Under Review"
        SHORTLISTED = "shortlisted", "Shortlisted"
        INTERVIEW = "interview", "Interview"
        SELECTED = "selected", "Selected"
        REJECTED = "rejected", "Rejected"

    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="applications")
    applicant = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="job_applications"
    )
    resume = models.ForeignKey(Resume, on_delete=models.SET_NULL, null=True, blank=True)
    resume_url_snapshot = models.CharField(max_length=500, blank=True)
    cover_letter = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.APPLIED, db_index=True)
    interview_date = models.DateTimeField(null=True, blank=True)
    interview_notes = models.TextField(blank=True)
    employer_notes = models.TextField(blank=True)

    class Meta:
        db_table = "job_applications"
        unique_together = ("job", "applicant")
        ordering = ["-created_at"]


class SavedJob(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_jobs")
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="saved_by")

    class Meta:
        db_table = "saved_jobs"
        unique_together = ("user", "job")
