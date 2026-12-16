# Initial wallet, envelope and transaction schema.
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = [migrations.swappable_dependency(settings.AUTH_USER_MODEL)]
    operations = [
        migrations.CreateModel(
            name="Wallet",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("period", models.CharField(choices=[("weekly", "Weekly"), ("monthly", "Monthly")], max_length=8)),
                ("period_start", models.DateField()),
                ("simulated_today", models.DateField()),
                ("currency_code", models.CharField(default="NGN", max_length=3)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("owner", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name="wallet", to=settings.AUTH_USER_MODEL)),
            ],
        ),
        migrations.CreateModel(
            name="Envelope",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=60)),
                ("share_percent", models.PositiveSmallIntegerField()),
                ("release_rule", models.CharField(choices=[("lump", "Lump sum"), ("daily", "Daily")], default="daily", max_length=8)),
                ("balance", models.BigIntegerField(default=0)),
                ("available_today", models.BigIntegerField(default=0)),
                ("period_start_balance", models.PositiveBigIntegerField(default=0)),
                ("period_released", models.PositiveBigIntegerField(default=0)),
                ("last_released_on", models.DateField(blank=True, null=True)),
                ("wallet", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="envelopes", to="wallet.wallet")),
            ],
            options={"ordering": ("id",)},
        ),
        migrations.CreateModel(
            name="Transaction",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("type", models.CharField(choices=[("income_allocation", "Income allocation"), ("release", "Daily release"), ("spend", "Spend"), ("override_spend", "Override spend")], max_length=24)),
                ("amount", models.PositiveBigIntegerField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("simulated_date", models.DateField()),
                ("note", models.CharField(blank=True, max_length=180)),
                ("envelope", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="transactions", to="wallet.envelope")),
            ],
            options={"ordering": ("-created_at", "-id")},
        ),
        migrations.CreateModel(
            name="ReleaseRecord",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("simulated_date", models.DateField()),
                ("amount", models.PositiveBigIntegerField(default=0)),
                ("envelope", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="release_records", to="wallet.envelope")),
            ],
        ),
        migrations.AddConstraint(model_name="envelope", constraint=models.UniqueConstraint(fields=("wallet", "name"), name="unique_envelope_name_per_wallet")),
        migrations.AddConstraint(model_name="envelope", constraint=models.CheckConstraint(condition=models.Q(("share_percent__gte", 0), ("share_percent__lte", 100)), name="envelope_share_0_100")),
        migrations.AddConstraint(model_name="transaction", constraint=models.CheckConstraint(condition=models.Q(("amount__gt", 0)), name="transaction_amount_positive")),
        migrations.AddConstraint(model_name="releaserecord", constraint=models.UniqueConstraint(fields=("envelope", "simulated_date"), name="unique_envelope_daily_release")),
    ]
