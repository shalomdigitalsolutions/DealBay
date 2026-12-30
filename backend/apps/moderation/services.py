from django.apps import apps
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.common.models import ApprovalStatus
from apps.moderation.models import ApprovalHistory, AuditLog, ListingSubmission, ModerationAction
from apps.notifications.services import notify_user

TARGET_MODEL_MAP = {
    "seller_profile": ("shopping", "SellerProfile"),
    "product": ("shopping", "Product"),
    "classified_ad": ("classifieds", "ClassifiedAd"),
    "business_profile": ("b2b", "BusinessProfile"),
    "b2b_listing": ("b2b", "B2BListing"),
    "employer_profile": ("jobs", "EmployerProfile"),
    "job": ("jobs", "Job"),
    "matrimony_profile": ("matrimony", "MatrimonyProfile"),
    "service_provider": ("services", "ServiceProvider"),
    "service": ("services", "Service"),
    "instructor_profile": ("education", "InstructorProfile"),
    "course": ("education", "Course"),
}

TARGET_LINK_MAP = {
    "seller_profile": "/dashboard/listings",
    "product": "/dashboard/listings",
    "classified_ad": "/classifieds",
    "business_profile": "/dashboard/listings",
    "b2b_listing": "/dashboard/listings",
    "employer_profile": "/dashboard/listings",
    "job": "/dashboard/listings",
    "matrimony_profile": "/matrimony",
    "service_provider": "/dashboard/listings",
    "service": "/dashboard/listings",
    "instructor_profile": "/dashboard/courses",
    "course": "/dashboard/courses",
}


def get_client_ip(request):
    if not request:
        return None
    fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def record_audit_log(actor, action: str, entity_type: str, entity_id=None, details=None, request=None):
    return AuditLog.objects.create(
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        ip_address=get_client_ip(request),
        details=details or {},
    )


def upsert_submission(user, module: str, target_type: str, target_id: int, title_snapshot: str, status: str):
    now = timezone.now()
    existing = ListingSubmission.objects.filter(target_type=target_type, target_id=target_id).first()
    from_status = existing.status if existing else ""
    submission, _ = ListingSubmission.objects.update_or_create(
        target_type=target_type,
        target_id=target_id,
        defaults={
            "user": user,
            "module": module,
            "title_snapshot": title_snapshot[:240],
            "status": status,
            "submitted_at": now if status == ApprovalStatus.PENDING_REVIEW else (existing.submitted_at if existing else None),
        },
    )
    if from_status != status:
        ApprovalHistory.objects.create(
            submission=submission,
            actor=user,
            from_status=from_status,
            to_status=status,
            note="Submitted by owner",
        )
    return submission


@transaction.atomic
def apply_approval_decision(submission: ListingSubmission, actor, decision: str, note: str = "", request=None):
    if submission.user_id == actor.id:
        raise PermissionDenied("Admins and moderators cannot approve or moderate their own submissions.")

    status_map = {
        "approve": ApprovalStatus.PUBLISHED,
        "reject": ApprovalStatus.REJECTED,
        "request_changes": ApprovalStatus.CHANGES_REQUESTED,
        "under_review": ApprovalStatus.UNDER_REVIEW,
        "pause": ApprovalStatus.PAUSED,
    }
    if decision not in status_map:
        raise ValidationError("Invalid moderation decision.")

    new_status = status_map[decision]
    if decision in ("reject", "request_changes") and not note.strip():
        raise ValidationError("A reason or note is required when rejecting or requesting changes.")

    old_status = submission.status
    submission.status = new_status
    submission.reviewed_by = actor
    submission.reviewed_at = timezone.now()
    if decision == "reject":
        submission.rejection_reason = note.strip()
    elif decision == "request_changes":
        submission.changes_requested_notes = note.strip()
    elif decision == "approve":
        submission.rejection_reason = ""
        submission.changes_requested_notes = ""
    submission.save()

    # Sync underlying domain record
    model_info = TARGET_MODEL_MAP.get(submission.target_type)
    if model_info:
        app_label, model_name = model_info
        model_cls = apps.get_model(app_label, model_name)
        target_obj = model_cls.objects.filter(pk=submission.target_id).first()
        if target_obj:
            update_fields = ["status", "updated_at"]
            target_obj.status = new_status
            if hasattr(target_obj, "rejection_reason") and decision == "reject":
                target_obj.rejection_reason = note.strip()
                update_fields.append("rejection_reason")
            elif hasattr(target_obj, "rejection_reason") and decision == "approve":
                target_obj.rejection_reason = ""
                update_fields.append("rejection_reason")
            if hasattr(target_obj, "is_verified") and decision == "approve":
                target_obj.is_verified = True
                update_fields.append("is_verified")
            if hasattr(target_obj, "published_at") and decision == "approve" and not target_obj.published_at:
                target_obj.published_at = timezone.now()
                update_fields.append("published_at")
            target_obj.save(update_fields=[f for f in update_fields if hasattr(target_obj, f)])

    ApprovalHistory.objects.create(
        submission=submission,
        actor=actor,
        from_status=old_status,
        to_status=new_status,
        note=note.strip(),
    )
    ModerationAction.objects.create(
        admin_user=actor,
        action_type=f"listing_{decision}",
        target_type=submission.target_type,
        target_id=submission.target_id,
        reason=note.strip(),
        metadata={"submission_id": submission.id, "module": submission.module},
    )
    record_audit_log(
        actor=actor,
        action=f"listing_{decision}",
        entity_type=submission.target_type,
        entity_id=submission.target_id,
        details={"submission_id": submission.id, "note": note.strip()},
        request=request,
    )

    notif_title = (
        f"Listing Approved: {submission.title_snapshot}"
        if decision == "approve"
        else f"Listing Update ({new_status.replace('_', ' ').title()}): {submission.title_snapshot}"
    )
    notif_msg = (
        f"Your {submission.target_type.replace('_', ' ')} '{submission.title_snapshot}' is now published on DealBay."
        if decision == "approve"
        else f"Review note: {note.strip()}"
    )
    notify_user(
        submission.user,
        category="moderation",
        title=notif_title,
        message=notif_msg,
        link=TARGET_LINK_MAP.get(submission.target_type, "/dashboard/listings"),
        send_email=True,
    )
    return submission
