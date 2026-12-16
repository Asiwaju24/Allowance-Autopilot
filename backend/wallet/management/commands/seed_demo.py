"""Create a repeatable, fictional student wallet for the hackathon demo."""
from datetime import date
from django.core.management.base import BaseCommand
from accounts.models import User
from wallet.models import Envelope, Wallet, Transaction
from wallet.services import allocate_income


class Command(BaseCommand):
    help = "Create a fictional demo student, wallet, envelope plan and sample allowance."

    def handle(self, *args, **options):
        email = "demo.student@example.test"
        user, created = User.objects.get_or_create(
            email=email, defaults={"role": User.Role.STUDENT}
        )
        if created:
            user.set_password("DemoStudent123!")
            user.save(update_fields=["password"])
        wallet, _ = Wallet.objects.get_or_create(
            owner=user,
            defaults={
                "period": Wallet.Period.MONTHLY,
                "period_start": date.today(),
                "simulated_today": date.today(),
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
        if not Transaction.objects.filter(envelope__wallet=wallet, type=Transaction.Type.INCOME_ALLOCATION).exists():
            allocate_income(wallet, 150000, "Demo monthly allowance")
        self.stdout.write(self.style.SUCCESS(
            "Demo student ready: demo.student@example.test / DemoStudent123! (fictional demo credentials)"
        ))
