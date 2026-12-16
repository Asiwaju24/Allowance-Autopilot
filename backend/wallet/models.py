"""Wallet, envelope and auditable two-bucket ledger models."""
from django.conf import settings
from django.db import models
from django.db.models import Q


class Wallet(models.Model):
    class Period(models.TextChoices):
        WEEKLY = "weekly", "Weekly"
        MONTHLY = "monthly", "Monthly"

    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wallet")
    period = models.CharField(max_length=8, choices=Period.choices)
    period_start = models.DateField()
    simulated_today = models.DateField()
    currency_code = models.CharField(max_length=3, default="NGN")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.owner.email} wallet"


class Envelope(models.Model):
    class ReleaseRule(models.TextChoices):
        LUMP = "lump", "Lump sum"
        DAILY = "daily", "Daily"

    wallet = models.ForeignKey(Wallet, on_delete=models.CASCADE, related_name="envelopes")
    name = models.CharField(max_length=60)
    share_percent = models.PositiveSmallIntegerField()
    planned_amount = models.PositiveBigIntegerField(default=0)  # target spend for one wallet period, in minor units
    release_rule = models.CharField(max_length=8, choices=ReleaseRule.choices, default=ReleaseRule.DAILY)
    # balance is funds not yet released; available_today includes rollover.
    balance = models.BigIntegerField(default=0)
    available_today = models.BigIntegerField(default=0)
    period_start_balance = models.PositiveBigIntegerField(default=0)
    period_released = models.PositiveBigIntegerField(default=0)
    last_released_on = models.DateField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=("wallet", "name"), name="unique_envelope_name_per_wallet"),
            models.CheckConstraint(condition=Q(share_percent__gte=0) & Q(share_percent__lte=100), name="envelope_share_0_100"),
        ]
        ordering = ("id",)

    def __str__(self):
        return self.name


class Transaction(models.Model):
    class Type(models.TextChoices):
        INCOME_ALLOCATION = "income_allocation", "Income allocation"
        RELEASE = "release", "Daily release"
        SPEND = "spend", "Spend"
        OVERRIDE_SPEND = "override_spend", "Override spend"

    envelope = models.ForeignKey(Envelope, on_delete=models.CASCADE, related_name="transactions")
    type = models.CharField(max_length=24, choices=Type.choices)
    amount = models.PositiveBigIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)
    simulated_date = models.DateField()
    note = models.CharField(max_length=180, blank=True)
    idempotency_key = models.CharField(max_length=64, null=True, blank=True)
    request_fingerprint = models.CharField(max_length=64, null=True, blank=True)

    class Meta:
        ordering = ("-created_at", "-id")
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="transaction_amount_positive"),
            models.UniqueConstraint(fields=("envelope", "idempotency_key"), condition=Q(idempotency_key__isnull=False), name="unique_envelope_spend_idempotency"),
        ]


class ReleaseRecord(models.Model):
    """Unique guard makes release retries safe even if an API request is repeated."""
    envelope = models.ForeignKey(Envelope, on_delete=models.CASCADE, related_name="release_records")
    simulated_date = models.DateField()
    amount = models.PositiveBigIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=("envelope", "simulated_date"), name="unique_envelope_daily_release"),
        ]
