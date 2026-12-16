# Generated for Allowance Autopilot sponsor permissions.
import uuid
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("wallet", "0002_transaction_idempotency"),
    ]
    operations = [
        migrations.CreateModel(
            name="SponsorLink",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("invite_code", models.UUIDField(default=uuid.uuid4, editable=False, unique=True)),
                ("status", models.CharField(choices=[("pending", "Pending"), ("accepted", "Accepted"), ("revoked", "Revoked")], default="pending", max_length=12)),
                ("can_view", models.BooleanField(default=True)),
                ("can_set_rules", models.BooleanField(default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("accepted_at", models.DateTimeField(blank=True, null=True)),
                ("revoked_at", models.DateTimeField(blank=True, null=True)),
                ("sponsor", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="sponsor_links", to=settings.AUTH_USER_MODEL)),
                ("student", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="received_sponsor_links", to=settings.AUTH_USER_MODEL)),
                ("wallet", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="sponsor_links", to="wallet.wallet")),
            ],
            options={"ordering": ("-created_at",)},
        ),
        migrations.AddConstraint(
            model_name="sponsorlink",
            constraint=models.UniqueConstraint(condition=models.Q(("status__in", ["pending", "accepted"])), fields=("sponsor", "student"), name="unique_active_sponsor_student_link"),
        ),
        migrations.AddConstraint(
            model_name="sponsorlink",
            constraint=models.CheckConstraint(condition=models.Q(("sponsor", models.F("student")), _negated=True), name="sponsor_cannot_link_self"),
        ),
    ]
