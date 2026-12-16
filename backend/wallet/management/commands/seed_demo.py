"""Create a repeatable, fictional student wallet for the hackathon demo."""
from datetime import date, timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from accounts.models import User
from wallet.models import Envelope, Wallet, Transaction
from wallet.services import advance_day, allocate_income, spend
from sponsors.models import SponsorLink


class Command(BaseCommand):
    help = "Create a fictional demo student, wallet, envelope plan and sample allowance."

    def handle(self, *args, **options):
        user, _ = User.objects.get_or_create(
            email="demo.student@example.test", defaults={"role": User.Role.STUDENT}
        )
        if not user.check_password("DemoStudent123!"):
            user.set_password("DemoStudent123!")
            user.save(update_fields=["password"])

        wallet, _ = Wallet.objects.get_or_create(
            owner=user,
            defaults={
                "period": Wallet.Period.MONTHLY,
                "period_start": date.today() - timedelta(days=5),
                "simulated_today": date.today() - timedelta(days=5),
                "currency_code": "NGN",
            },
        )
        if not wallet.envelopes.exists():
            Envelope.objects.bulk_create([
                Envelope(wallet=wallet, name="Feeding", share_percent=40, release_rule=Envelope.ReleaseRule.DAILY),
                Envelope(wallet=wallet, name="Transport", share_percent=25, release_rule=Envelope.ReleaseRule.DAILY),
                Envelope(wallet=wallet, name="Data & Airtime", share_percent=15, release_rule=Envelope.ReleaseRule.LUMP),
                Envelope(wallet=wallet, name="Books", share_percent=10, release_rule=Envelope.ReleaseRule.LUMP),
                Envelope(wallet=wallet, name="Miscellaneous", share_percent=10, release_rule=Envelope.ReleaseRule.DAILY),
            ])
        # Backfill the fictional demo's visible budget if this database was seeded
        # before amount-based plans were introduced. Preserve any edited demo amounts.
        demo_budgets = {
            "Feeding": 60000,
            "Transport": 37500,
            "Data & Airtime": 22500,
            "Books": 15000,
            "Miscellaneous": 15000,
        }
        for name, planned_amount in demo_budgets.items():
            Envelope.objects.filter(wallet=wallet, name=name, planned_amount=0).update(planned_amount=planned_amount)

        if not Transaction.objects.filter(envelope__wallet=wallet, type=Transaction.Type.INCOME_ALLOCATION).exists():
            allocate_income(wallet, 150000, "Demo monthly allowance")
        if not Transaction.objects.filter(
            envelope__wallet=wallet,
            type__in=[Transaction.Type.SPEND, Transaction.Type.OVERRIDE_SPEND],
        ).exists():
            # Move the demo clock forward to create a realistic partial-period history.
            for _ in range(5):
                wallet = advance_day(wallet)
            demo_spends = [
                ("Feeding", 5500, "Groceries and lunch", "demo-seed-feeding-1"),
                ("Transport", 2200, "Campus transport", "demo-seed-transport-1"),
                ("Data & Airtime", 4000, "Study data", "demo-seed-data-1"),
                ("Books", 1800, "Course materials", "demo-seed-books-1"),
                ("Miscellaneous", 800, "Personal essentials", "demo-seed-misc-1"),
            ]
            for name, target_amount, note, key in demo_spends:
                envelope = wallet.envelopes.get(name=name)
                envelope.refresh_from_db()
                amount = min(target_amount, max(0, envelope.available_today // 2))
                if amount:
                    spend(envelope, amount, note, idempotency_key=key)

        sponsor, _ = User.objects.get_or_create(
            email="demo.sponsor@example.test", defaults={"role": User.Role.SPONSOR}
        )
        if not sponsor.check_password("DemoSponsor123!"):
            sponsor.set_password("DemoSponsor123!")
            sponsor.save(update_fields=["password"])

        active_link = SponsorLink.objects.filter(
            sponsor=sponsor, student=user,
            status__in=[SponsorLink.Status.PENDING, SponsorLink.Status.ACCEPTED],
        ).first()
        if not active_link:
            SponsorLink.objects.create(
                sponsor=sponsor, student=user, wallet=wallet,
                status=SponsorLink.Status.ACCEPTED, can_view=True, can_set_rules=True,
                accepted_at=timezone.now(),
            )

        self.stdout.write(self.style.SUCCESS(
            "Demo student: demo.student@example.test / DemoStudent123! | "
            "Demo sponsor: demo.sponsor@example.test / DemoSponsor123! (fictional demo credentials)"
        ))
