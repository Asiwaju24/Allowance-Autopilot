"""Permission and lifecycle tests for sponsor wallet access."""
from rest_framework import status
from rest_framework.test import APITestCase
from accounts.models import User
from wallet.models import Envelope, Wallet
from .models import SponsorLink


class SponsorAccessTests(APITestCase):
    def setUp(self):
        self.student = User.objects.create_user(email="student@example.test", password="StrongPass123!", role="student")
        self.sponsor = User.objects.create_user(email="sponsor@example.test", password="StrongPass123!", role="sponsor")
        self.other_sponsor = User.objects.create_user(email="other@example.test", password="StrongPass123!", role="sponsor")
        self.wallet = Wallet.objects.create(owner=self.student, period="monthly", period_start="2026-12-16", simulated_today="2026-12-16")
        self.food = Envelope.objects.create(wallet=self.wallet, name="Feeding", share_percent=60, release_rule="daily")
        self.transport = Envelope.objects.create(wallet=self.wallet, name="Transport", share_percent=40, release_rule="lump")

    def test_student_must_accept_before_sponsor_can_view_or_change_rules(self):
        self.client.force_authenticate(self.sponsor)
        invite = self.client.post("/api/sponsor/link", {"student_email": self.student.email, "can_view": True, "can_set_rules": True}, format="json")
        self.assertEqual(invite.status_code, status.HTTP_201_CREATED)
        self.assertEqual(invite.data["status"], SponsorLink.Status.PENDING)

        denied = self.client.get("/api/sponsor/wallets")
        self.assertEqual(denied.data, [])

        self.client.force_authenticate(self.student)
        accepted = self.client.post(f"/api/sponsor/invitations/{invite.data['invite_code']}/accept", {}, format="json")
        self.assertEqual(accepted.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(self.sponsor)
        wallets = self.client.get("/api/sponsor/wallets")
        self.assertEqual(wallets.status_code, status.HTTP_200_OK)
        self.assertEqual(wallets.data[0]["wallet"]["id"], self.wallet.id)

        changed = self.client.put(f"/api/sponsor/wallets/{self.wallet.id}/rules", {
            "envelopes": [
                {"envelope_id": self.food.id, "release_rule": "lump"},
                {"envelope_id": self.transport.id, "release_rule": "daily"},
            ],
        }, format="json")
        self.assertEqual(changed.status_code, status.HTTP_200_OK)
        self.food.refresh_from_db()
        self.assertEqual(self.food.release_rule, "lump")

    def test_student_controls_permissions_and_can_revoke_link(self):
        link = SponsorLink.objects.create(sponsor=self.sponsor, student=self.student, wallet=self.wallet, status="accepted", can_view=True, can_set_rules=False)
        self.client.force_authenticate(self.student)
        response = self.client.put(f"/api/sponsor/links/{link.id}/permissions", {"can_view": True, "can_set_rules": True}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["can_set_rules"])
        invalid = self.client.put(f"/api/sponsor/links/{link.id}/permissions", {"can_view": False, "can_set_rules": True}, format="json")
        self.assertEqual(invalid.status_code, status.HTTP_400_BAD_REQUEST)
        revoked = self.client.delete(f"/api/sponsor/links/{link.id}")
        self.assertEqual(revoked.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(SponsorLink.objects.get(pk=link.id).status, SponsorLink.Status.REVOKED)

    def test_sponsor_can_list_pending_invitations(self):
        link = SponsorLink.objects.create(sponsor=self.sponsor, student=self.student, wallet=self.wallet)
        self.client.force_authenticate(self.sponsor)
        response = self.client.get("/api/sponsor/invitations/sent")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data[0]["id"], link.id)
        self.assertEqual(response.data[0]["status"], SponsorLink.Status.PENDING)

    def test_student_can_decline_pending_invitation(self):
        link = SponsorLink.objects.create(sponsor=self.sponsor, student=self.student, wallet=self.wallet)
        self.client.force_authenticate(self.student)
        response = self.client.delete(f"/api/sponsor/links/{link.id}")
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        link.refresh_from_db()
        self.assertEqual(link.status, SponsorLink.Status.REVOKED)

    def test_unlinked_sponsor_cannot_view_wallet_or_set_rules(self):
        self.client.force_authenticate(self.other_sponsor)
        response = self.client.put(f"/api/sponsor/wallets/{self.wallet.id}/rules", {
            "envelopes": [{"envelope_id": self.food.id, "release_rule": "lump"}],
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


    def test_link_accepted_before_wallet_creation_can_manage_later_wallet(self):
        self.wallet.delete()
        self.client.force_authenticate(self.sponsor)
        invite = self.client.post("/api/sponsor/link", {"student_email": self.student.email, "can_view": True, "can_set_rules": True}, format="json")
        self.assertEqual(invite.status_code, status.HTTP_201_CREATED)
        self.client.force_authenticate(self.student)
        accepted = self.client.post(f"/api/sponsor/invitations/{invite.data['invite_code']}/accept", {}, format="json")
        self.assertEqual(accepted.status_code, status.HTTP_200_OK)
        wallet = Wallet.objects.create(owner=self.student, period="monthly", period_start="2026-12-16", simulated_today="2026-12-16")
        envelope = Envelope.objects.create(wallet=wallet, name="Food", share_percent=100, release_rule="daily")
        self.client.force_authenticate(self.sponsor)
        response = self.client.put(f"/api/sponsor/wallets/{wallet.id}/rules", {
            "envelopes": [{"envelope_id": envelope.id, "release_rule": "lump"}],
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_sponsor_cannot_invite_another_sponsor(self):
        self.client.force_authenticate(self.sponsor)
        response = self.client.post("/api/sponsor/link", {"student_email": self.other_sponsor.email}, format="json")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
