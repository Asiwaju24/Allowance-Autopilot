"""Regression tests for allocation, releases, spending and wallet isolation."""
from rest_framework.test import APITestCase
from rest_framework import status
from accounts.models import User
from .models import Envelope, Transaction, Wallet
from .services import advance_day, allocate_income, release_for_date, spend


class WalletMoneyRulesTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(email="student@example.test", password="StrongPass123!", role="student")
        self.wallet = Wallet.objects.create(owner=self.user, period="weekly", period_start="2026-12-16", simulated_today="2026-12-16")
        self.wallet.refresh_from_db()
        self.food = Envelope.objects.create(wallet=self.wallet, name="Feeding", share_percent=60, release_rule="daily")
        self.transport = Envelope.objects.create(wallet=self.wallet, name="Transport", share_percent=40, release_rule="lump")

    def test_income_split_uses_integer_minor_units_and_last_envelope_remainder(self):
        allocations = allocate_income(self.wallet, 10001, "Weekly allowance")
        self.assertEqual([amount for _, amount in allocations], [6000, 4001])
        self.food.refresh_from_db()
        self.transport.refresh_from_db()
        self.assertEqual(self.food.balance + self.food.available_today, 6000)
        self.assertEqual(self.transport.balance + self.transport.available_today, 4001)
        self.assertEqual(sum(x.amount for x in Transaction.objects.filter(type="income_allocation")), 10001)

    def test_daily_release_is_idempotent_for_same_simulated_day(self):
        allocate_income(self.wallet, 7000)
        self.food.refresh_from_db()
        before = self.food.available_today
        release_for_date(self.wallet)
        self.food.refresh_from_db()
        self.assertEqual(self.food.available_today, before)
        self.assertEqual(self.food.balance + self.food.available_today, 4200)

    def test_daily_release_accumulates_and_final_day_absorbs_remainder(self):
        allocate_income(self.wallet, 1002)
        released = []
        for _ in range(7):
            self.food.refresh_from_db()
            released.append(self.food.available_today)
            if len(released) < 7:
                advance_day(self.wallet)
                self.wallet.refresh_from_db()
        self.food.refresh_from_db()
        self.assertEqual(self.food.balance, 0)
        self.assertEqual(self.food.available_today, 601)
        self.assertEqual(self.food.period_released, 601)

    def test_spend_limit_and_explicit_override_are_logged(self):
        allocate_income(self.wallet, 7000)
        self.food.refresh_from_db()
        with self.assertRaises(ValueError):
            spend(self.food, self.food.available_today + 1, "Too much", idempotency_key="blocked-spend")
        entry = spend(self.food, self.food.available_today + 100, "Emergency", override=True, idempotency_key="emergency-1")
        repeated = spend(self.food, self.food.available_today + 100, "Emergency", override=True, idempotency_key="emergency-1")
        self.assertEqual(entry.id, repeated.id)
        self.assertEqual(entry.type, Transaction.Type.OVERRIDE_SPEND)
        self.food.refresh_from_db()
        self.assertEqual(self.food.available_today, -100)

    def test_reusing_spend_key_with_different_payload_is_rejected(self):
        allocate_income(self.wallet, 7000)
        self.food.refresh_from_db()
        spend(self.food, 100, "Lunch", idempotency_key="same-key")
        with self.assertRaises(ValueError):
            spend(self.food, 200, "Different spend", idempotency_key="same-key")

    def test_two_bucket_balances_reconcile_to_ledger_transactions(self):
        allocate_income(self.wallet, 10001, "Ledger check")
        self.food.refresh_from_db()
        spend(self.food, min(100, self.food.available_today), "Lunch", idempotency_key="ledger-spend-1")
        self.food.refresh_from_db()
        entries = list(Transaction.objects.filter(envelope=self.food))
        allocated = sum(x.amount for x in entries if x.type == Transaction.Type.INCOME_ALLOCATION)
        released = sum(x.amount for x in entries if x.type == Transaction.Type.RELEASE)
        spent = sum(x.amount for x in entries if x.type in [Transaction.Type.SPEND, Transaction.Type.OVERRIDE_SPEND])
        self.assertEqual(self.food.balance, allocated - released)
        self.assertEqual(self.food.available_today, released - spent)
        self.assertEqual(self.food.balance + self.food.available_today, allocated - spent)

    def test_new_income_starts_a_new_release_period_without_losing_available_funds(self):
        allocate_income(self.wallet, 7000, "First allowance")
        self.wallet.refresh_from_db()
        self.food.refresh_from_db()
        advance_day(self.wallet)
        self.wallet.refresh_from_db()
        self.food.refresh_from_db()
        available_before_new_income = self.food.available_today
        before_new_income = self.wallet.simulated_today
        allocate_income(self.wallet, 14000, "Second allowance")
        self.wallet.refresh_from_db()
        self.food.refresh_from_db()
        self.assertEqual(self.wallet.period_start, before_new_income)
        self.assertEqual(self.food.period_released, self.food.available_today - available_before_new_income)
        self.assertGreaterEqual(self.food.available_today, available_before_new_income)

    def test_lump_envelope_is_available_immediately(self):
        allocate_income(self.wallet, 10000)
        self.transport.refresh_from_db()
        self.assertEqual(self.transport.balance, 0)
        self.assertEqual(self.transport.available_today, 4000)

    def test_student_budget_amounts_drive_allocation_and_can_be_updated_after_funding(self):
        self.client.force_authenticate(self.user)
        response = self.client.put("/api/wallet/envelopes", {
            "envelopes": [
                {"id": self.food.id, "name": "Feeding", "planned_amount": 30000, "release_rule": "daily"},
                {"id": self.transport.id, "name": "Transport", "planned_amount": 10000, "release_rule": "lump"},
            ]
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["planned_total"], 40000)
        self.assertEqual([item["share_percent"] for item in response.data["envelopes"]], [75, 25])

        allocations = allocate_income(self.wallet, 20000, "First allowance")
        self.assertEqual([amount for _, amount in allocations], [15000, 5000])

        self.food.refresh_from_db()
        before_balance = self.food.balance
        before_available = self.food.available_today
        response = self.client.put("/api/wallet/envelopes", {
            "envelopes": [
                {"id": self.food.id, "name": "Feeding", "planned_amount": 50000, "release_rule": "daily"},
                {"id": self.transport.id, "name": "Transport", "planned_amount": 10000, "release_rule": "lump"},
            ]
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.food.refresh_from_db()
        self.assertEqual(self.food.planned_amount, 50000)
        self.assertEqual(self.food.balance, before_balance)
        self.assertEqual(self.food.available_today, before_available)
        self.assertEqual(self.food.share_percent, 83)

    def test_allowance_split_uses_exact_planned_amount_weights_not_rounded_percentages(self):
        self.food.planned_amount = 33333
        self.food.share_percent = 33
        self.food.save(update_fields=["planned_amount", "share_percent"])
        self.transport.planned_amount = 66667
        self.transport.share_percent = 67
        self.transport.save(update_fields=["planned_amount", "share_percent"])
        allocations = allocate_income(self.wallet, 10001, "Rounding check")
        self.assertEqual([amount for _, amount in allocations], [3333, 6668])

    def test_plan_cannot_delete_a_category_with_transaction_history(self):
        self.client.force_authenticate(self.user)
        allocate_income(self.wallet, 10000)
        response = self.client.put("/api/wallet/envelopes", {
            "envelopes": [
                {"id": self.food.id, "name": "Food", "planned_amount": 7000, "release_rule": "daily"}
            ]
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertTrue(Envelope.objects.filter(pk=self.transport.id).exists())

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
