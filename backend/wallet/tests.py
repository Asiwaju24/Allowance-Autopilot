"""Regression tests for allocation, releases, spending and wallet isolation."""
from datetime import timedelta
from django.urls import reverse
from rest_framework.test import APITestCase
from rest_framework import status
from accounts.models import User
from .models import Envelope, Transaction, Wallet
from .services import advance_day, allocate_income, release_for_date, spend


class WalletMoneyRulesTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(email="student@example.test", password="StrongPass123!", role="student")
        self.wallet = Wallet.objects.create(owner=self.user, period="weekly", period_start="2026-12-16", simulated_today="2026-12-16")
        self.food = Envelope.objects.create(wallet=self.wallet, name="Feeding", share_percent=60, release_rule="daily")
        self.transport = Envelope.objects.create(wallet=self.wallet, name="Transport", share_percent=40, release_rule="lump")

    def test_income_split_uses_integer_minor_units_and_last_envelope_remainder(self):
        allocations = allocate_income(self.wallet, 10001, "Weekly allowance")
        self.assertEqual([amount for _, amount in allocations], [6000, 4001])
        self.food.refresh_from_db()
        self.transport.refresh_from_db()
        self.assertEqual(self.food.balance + self.food.available_today, 6000)
        self.assertEqual(self.transport.balance + self.transport.available_today, 4001)
        self.assertEqual(Transaction.objects.filter(type="income_allocation").aggregate_total if False else
                         sum(x.amount for x in Transaction.objects.filter(type="income_allocation")), 10001)

    def test_daily_release_is_idempotent_for_same_simulated_day(self):
        allocate_income(self.wallet, 7000)
        self.food.refresh_from_db()
        before = self.food.available_today
        release_for_date(self.wallet)
        self.food.refresh_from_db()
        self.assertEqual(self.food.available_today, before)
        self.assertEqual(self.food.balance + self.food.available_today, 4200)

    def test_daily_release_accumulates_and_final_day_absorbs_remainder(self):
        allocate_income(self.wallet, 7000)
        released = []
        for _ in range(7):
            self.food.refresh_from_db()
            released.append(self.food.available_today)
            if len(released) < 7:
                advance_day(self.wallet)
                self.wallet.refresh_from_db()
        self.food.refresh_from_db()
        self.assertEqual(self.food.balance, 0)
        self.assertEqual(self.food.available_today, 4200)
        self.assertEqual(self.food.period_released, 4200)

    def test_spend_limit_and_explicit_override_are_logged(self):
        allocate_income(self.wallet, 7000)
        self.food.refresh_from_db()
        with self.assertRaises(ValueError):
            spend(self.food, self.food.available_today + 1, "Too much")
        entry = spend(self.food, self.food.available_today + 100, "Emergency", override=True)
        self.assertEqual(entry.type, Transaction.Type.OVERRIDE_SPEND)
        self.food.refresh_from_db()
        self.assertEqual(self.food.available_today, -100)

    def test_lump_envelope_is_available_immediately(self):
        allocate_income(self.wallet, 10000)
        self.transport.refresh_from_db()
        self.assertEqual(self.transport.balance, 0)
        self.assertEqual(self.transport.available_today, 4000)

    def test_wallet_endpoints_require_authentication(self):
        response = self.client.get("/api/wallet/dashboard")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_student_cannot_spend_from_another_wallet(self):
        other = User.objects.create_user(email="other@example.test", password="StrongPass123!", role="student")
        other_wallet = Wallet.objects.create(owner=other, period="weekly", period_start="2026-12-16", simulated_today="2026-12-16")
        other_envelope = Envelope.objects.create(wallet=other_wallet, name="Food", share_percent=100)
        self.client.force_authenticate(self.user)
        response = self.client.post(f"/api/envelopes/{other_envelope.id}/spend", {"amount": 1}, format="json")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
