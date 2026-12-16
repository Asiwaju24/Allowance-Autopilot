"""Sponsor access links with explicit student-controlled permissions."""
import uuid
from django.conf import settings
from django.db import models
from django.db.models import Q
from wallet.models import Wallet


class SponsorLink(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        REVOKED = "revoked", "Revoked"

    sponsor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="sponsor_links")
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="received_sponsor_links")
    wallet = models.ForeignKey(Wallet, on_delete=models.SET_NULL, null=True, blank=True, related_name="sponsor_links")
    invite_code = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    can_view = models.BooleanField(default=True)
    can_set_rules = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=("sponsor", "student"), condition=Q(status__in=["pending", "accepted"]), name="unique_active_sponsor_student_link"),
            models.CheckConstraint(condition=~Q(sponsor=models.F("student")), name="sponsor_cannot_link_self"),
        ]
        ordering = ("-created_at",)
