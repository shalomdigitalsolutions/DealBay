from rest_framework import serializers

from apps.jobs.models import (
    EmployerProfile,
    Job,
    JobApplication,
    JobCategory,
    JobSeekerProfile,
    Resume,
    SavedJob,
)


class JobCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = JobCategory
        fields = ("id", "name", "slug", "icon", "is_active")


class ResumeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Resume
        fields = ("id", "title", "file_url", "is_default", "created_at")


class JobSeekerProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    email = serializers.CharField(source="user.email", read_only=True)
    resumes = ResumeSerializer(many=True, read_only=True)

    class Meta:
        model = JobSeekerProfile
        fields = (
            "id",
            "full_name",
            "email",
            "headline",
            "qualifications",
            "experience_years",
            "skills",
            "preferred_locations",
            "expected_salary_inr",
            "city",
            "state",
            "resumes",
        )


class EmployerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmployerProfile
        fields = (
            "id",
            "user",
            "company_name",
            "slug",
            "industry",
            "company_size",
            "website_url",
            "logo_url",
            "document_url",
            "description",
            "city",
            "state",
            "status",
            "is_verified",
            "rejection_reason",
            "created_at",
        )
        read_only_fields = ("user", "slug", "status", "is_verified", "rejection_reason", "created_at")


class JobSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="employer.company_name", read_only=True)
    company_slug = serializers.CharField(source="employer.slug", read_only=True)
    company_logo = serializers.CharField(source="employer.logo_url", read_only=True)
    employer_verified = serializers.BooleanField(source="employer.is_verified", read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    submit_for_approval = serializers.BooleanField(write_only=True, required=False, default=True)

    class Meta:
        model = Job
        fields = (
            "id",
            "employer",
            "company_name",
            "company_slug",
            "company_logo",
            "employer_verified",
            "category",
            "category_name",
            "title",
            "slug",
            "description",
            "qualifications",
            "skills_required",
            "experience_min_years",
            "experience_max_years",
            "salary_min_inr",
            "salary_max_inr",
            "employment_type",
            "city",
            "state",
            "is_remote",
            "openings",
            "status",
            "rejection_reason",
            "is_active",
            "published_at",
            "submit_for_approval",
            "created_at",
        )
        read_only_fields = ("employer", "slug", "status", "rejection_reason", "published_at", "created_at")


class JobApplicationSerializer(serializers.ModelSerializer):
    job_title = serializers.CharField(source="job.title", read_only=True)
    company_name = serializers.CharField(source="job.employer.company_name", read_only=True)
    job_city = serializers.CharField(source="job.city", read_only=True)
    applicant_name = serializers.CharField(source="applicant.full_name", read_only=True)
    applicant_email = serializers.CharField(source="applicant.email", read_only=True)

    class Meta:
        model = JobApplication
        fields = (
            "id",
            "job",
            "job_title",
            "company_name",
            "job_city",
            "applicant",
            "applicant_name",
            "applicant_email",
            "resume",
            "resume_url_snapshot",
            "cover_letter",
            "status",
            "interview_date",
            "interview_notes",
            "employer_notes",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "applicant",
            "status",
            "interview_date",
            "interview_notes",
            "employer_notes",
            "created_at",
            "updated_at",
        )


class SavedJobSerializer(serializers.ModelSerializer):
    job = JobSerializer(read_only=True)

    class Meta:
        model = SavedJob
        fields = ("id", "job", "created_at")
