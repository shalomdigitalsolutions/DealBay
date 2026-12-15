from django.conf import settings
from django.db import models

from apps.common.models import ApprovalStatus, SoftDeleteModel, TimeStampedModel


class CourseCategory(TimeStampedModel):
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    icon = models.CharField(max_length=50, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "course_categories"
        ordering = ["name"]

    def __str__(self):
        return self.name


class InstructorProfile(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="instructor_profile"
    )
    display_name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=180, unique=True)
    headline = models.CharField(max_length=200)
    bio = models.TextField()
    expertise = models.CharField(max_length=255)
    avatar_url = models.CharField(max_length=500, blank=True)
    document_url = models.CharField(max_length=500, blank=True)
    city = models.CharField(max_length=80, blank=True)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING_REVIEW, db_index=True
    )
    is_verified = models.BooleanField(default=False, db_index=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = "instructor_profiles"
        ordering = ["-created_at"]

    def __str__(self):
        return self.display_name


class Course(SoftDeleteModel):
    class Level(models.TextChoices):
        BEGINNER = "beginner", "Beginner"
        INTERMEDIATE = "intermediate", "Intermediate"
        ADVANCED = "advanced", "Advanced"

    instructor = models.ForeignKey(InstructorProfile, on_delete=models.CASCADE, related_name="courses")
    category = models.ForeignKey(CourseCategory, on_delete=models.PROTECT, related_name="courses")
    title = models.CharField(max_length=220, db_index=True)
    slug = models.SlugField(max_length=240, unique=True)
    subtitle = models.CharField(max_length=255, blank=True)
    description = models.TextField()
    thumbnail_url = models.CharField(max_length=500, blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2, default=0, db_index=True)
    level = models.CharField(max_length=20, choices=Level.choices, default=Level.BEGINNER, db_index=True)
    language = models.CharField(max_length=40, default="English / Hindi")
    duration_hours = models.DecimalField(max_digits=5, decimal_places=1, default=6.0)
    has_certificate = models.BooleanField(default=True)
    rating_avg = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    review_count = models.PositiveIntegerField(default=0)
    enrollment_count = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=30, choices=ApprovalStatus.choices, default=ApprovalStatus.DRAFT, db_index=True
    )
    rejection_reason = models.TextField(blank=True)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "courses"
        ordering = ["-created_at"]


class CourseModule(TimeStampedModel):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="modules")
    title = models.CharField(max_length=200)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "course_modules"
        ordering = ["sort_order", "id"]


class CourseLesson(TimeStampedModel):
    module = models.ForeignKey(CourseModule, on_delete=models.CASCADE, related_name="lessons")
    title = models.CharField(max_length=200)
    content = models.TextField(blank=True)
    video_url = models.CharField(max_length=500, blank=True)
    resource_url = models.CharField(max_length=500, blank=True)
    duration_minutes = models.PositiveSmallIntegerField(default=15)
    is_free_preview = models.BooleanField(default=False)
    quiz_question = models.CharField(max_length=300, blank=True)
    quiz_options = models.JSONField(default=list, blank=True)
    quiz_correct_index = models.PositiveSmallIntegerField(default=0)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "course_lessons"
        ordering = ["sort_order", "id"]


class Enrollment(TimeStampedModel):
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="enrollments")
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="enrollments")
    payment_status = models.CharField(max_length=20, default="paid")
    amount_paid = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    progress_percent = models.PositiveSmallIntegerField(default=0)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "enrollments"
        unique_together = ("student", "course")
        ordering = ["-created_at"]


class LessonProgress(TimeStampedModel):
    enrollment = models.ForeignKey(Enrollment, on_delete=models.CASCADE, related_name="lesson_progress")
    lesson = models.ForeignKey(CourseLesson, on_delete=models.CASCADE, related_name="progress_records")
    is_completed = models.BooleanField(default=False)
    quiz_passed = models.BooleanField(default=False)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "lesson_progress"
        unique_together = ("enrollment", "lesson")


class CourseReview(TimeStampedModel):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="reviews")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="course_reviews")
    rating = models.PositiveSmallIntegerField()
    comment = models.TextField()

    class Meta:
        db_table = "course_reviews"
        unique_together = ("course", "user")
        ordering = ["-created_at"]


class Certificate(TimeStampedModel):
    enrollment = models.OneToOneField(Enrollment, on_delete=models.CASCADE, related_name="certificate")
    certificate_code = models.CharField(max_length=40, unique=True, db_index=True)
    issued_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "certificates"
