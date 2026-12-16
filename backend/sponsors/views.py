"""Student-controlled sponsor invitations and permission-scoped wallet access."""
from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.models import User
from wallet.models import Envelope, Wallet
from wallet.views import dashboard_data
from .models import SponsorLink


class InviteSerializer(serializers.Serializer):
    student_email = serializers.EmailField()
    can_view = serializers.BooleanField(default=True)
    can_set_rules = serializers.BooleanField(default=False)

    def validate_student_email(self, value):
        return value.strip().lower()

    def validate(self, attrs):
        if attrs.get("can_set_rules") and not attrs.get("can_view", True):
            raise serializers.ValidationError("Rule management also requires wallet viewing permission.")
        return attrs


class PermissionSerializer(serializers.Serializer):
    can_view = serializers.BooleanField()
    can_set_rules = serializers.BooleanField()

    def validate(self, attrs):
        if attrs["can_set_rules"] and not attrs["can_view"]:
            raise serializers.ValidationError("Rule management also requires wallet viewing permission.")
        return attrs


class RulesSerializer(serializers.Serializer):
    envelopes = serializers.ListField(child=serializers.DictField(), allow_empty=False)

    def validate_envelopes(self, value):
        clean = []
        seen = set()
        for item in value:
            envelope_id = item.get("envelope_id")
            rule = item.get("release_rule")
            if not isinstance(envelope_id, int) or isinstance(envelope_id, bool) or envelope_id < 1:
                raise serializers.ValidationError("Every envelope needs a valid envelope_id.")
            if rule not in Envelope.ReleaseRule.values:
                raise serializers.ValidationError("Release rule must be daily or lump.")
            if envelope_id in seen:
                raise serializers.ValidationError("Each envelope can appear only once.")
            seen.add(envelope_id)
            clean.append({"envelope_id": envelope_id, "release_rule": rule})
        return clean


def role_error(user, role):
    if user.role != role:
        return Response({"code": "role_not_allowed", "message": f"This action is available to {role} accounts."}, status=403)
    return None


def link_summary(link):
    return {
        "id": link.id, "sponsor_email": link.sponsor.email, "student_email": link.student.email,
        "status": link.status, "can_view": link.can_view, "can_set_rules": link.can_set_rules,
        "created_at": link.created_at.isoformat(),
        "invite_code": str(link.invite_code) if link.status == SponsorLink.Status.PENDING else None,
    }


class SponsorInviteView(APIView):
    def post(self, request):
        denied = role_error(request.user, User.Role.SPONSOR)
        if denied:
            return denied
        serializer = InviteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        student = User.objects.filter(email__iexact=serializer.validated_data["student_email"], role=User.Role.STUDENT).first()
        if not student:
            return Response({"code": "student_not_found", "message": "No student account was found for that email."}, status=404)
        if student == request.user:
            return Response({"code": "invalid_link", "message": "You cannot link your account to itself."}, status=400)
        try:
            link = SponsorLink.objects.create(
                sponsor=request.user, student=student, wallet=Wallet.objects.filter(owner=student).first(),
                can_view=serializer.validated_data["can_view"],
                can_set_rules=serializer.validated_data["can_set_rules"],
            )
        except IntegrityError:
            return Response({"code": "link_exists", "message": "An active invitation or link already exists for this student."}, status=409)
        return Response(link_summary(link), status=201)


class SponsorPendingInvitationsView(APIView):
    def get(self, request):
        denied = role_error(request.user, User.Role.SPONSOR)
        if denied:
            return denied
        links = SponsorLink.objects.filter(sponsor=request.user, status=SponsorLink.Status.PENDING).select_related("student")
        return Response([link_summary(link) for link in links])


class StudentInvitationsView(APIView):
    def get(self, request):
        denied = role_error(request.user, User.Role.STUDENT)
        if denied:
            return denied
        links = SponsorLink.objects.filter(student=request.user, status=SponsorLink.Status.PENDING).select_related("sponsor")
        return Response([link_summary(link) for link in links])


class StudentLinksView(APIView):
    def get(self, request):
        denied = role_error(request.user, User.Role.STUDENT)
        if denied:
            return denied
        links = SponsorLink.objects.filter(student=request.user, status=SponsorLink.Status.ACCEPTED).select_related("sponsor")
        return Response([link_summary(link) for link in links])


class AcceptInvitationView(APIView):
    def post(self, request, invite_code):
        denied = role_error(request.user, User.Role.STUDENT)
        if denied:
            return denied
        link = get_object_or_404(SponsorLink, invite_code=invite_code, student=request.user, status=SponsorLink.Status.PENDING)
        with transaction.atomic():
            link = SponsorLink.objects.select_for_update().get(pk=link.pk)
            link.status = SponsorLink.Status.ACCEPTED
            link.accepted_at = timezone.now()
            link.wallet = Wallet.objects.filter(owner=request.user).first()
            link.save(update_fields=["status", "accepted_at", "wallet"])
        return Response(link_summary(link))


class SponsorWalletsView(APIView):
    def get(self, request):
        denied = role_error(request.user, User.Role.SPONSOR)
        if denied:
            return denied
        links = SponsorLink.objects.filter(sponsor=request.user, status=SponsorLink.Status.ACCEPTED, can_view=True).select_related("student", "wallet")
        result = []
        for link in links:
            wallet = link.wallet or Wallet.objects.filter(owner=link.student).first()
            result.append({**link_summary(link), "wallet": dashboard_data(wallet) if wallet else None})
        return Response(result)


class SponsorPermissionsView(APIView):
    def put(self, request, link_id):
        denied = role_error(request.user, User.Role.STUDENT)
        if denied:
            return denied
        link = get_object_or_404(SponsorLink, pk=link_id, student=request.user, status=SponsorLink.Status.ACCEPTED)
        serializer = PermissionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        link.can_view = serializer.validated_data["can_view"]
        link.can_set_rules = serializer.validated_data["can_set_rules"]
        link.save(update_fields=["can_view", "can_set_rules"])
        return Response(link_summary(link))


class SponsorRulesView(APIView):
    def put(self, request, wallet_id):
        denied = role_error(request.user, User.Role.SPONSOR)
        if denied:
            return denied
        wallet = get_object_or_404(Wallet, pk=wallet_id)
        link = get_object_or_404(
            SponsorLink, sponsor=request.user, student=wallet.owner,
            status=SponsorLink.Status.ACCEPTED, can_view=True, can_set_rules=True,
        )
        if link.wallet_id is None:
            link.wallet = wallet
            link.save(update_fields=["wallet"])
        serializer = RulesSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rules = serializer.validated_data["envelopes"]
        ids = {item["envelope_id"] for item in rules}
        owned = set(wallet.envelopes.filter(id__in=ids).values_list("id", flat=True))
        if ids != owned:
            return Response({"code": "invalid_envelopes", "message": "One or more envelopes do not belong to this student's wallet."}, status=400)
        with transaction.atomic():
            for item in rules:
                Envelope.objects.filter(wallet=wallet, pk=item["envelope_id"]).update(release_rule=item["release_rule"])
        return Response({"wallet": dashboard_data(wallet), "updated_rules": len(rules)})


class SponsorRevokeView(APIView):
    def delete(self, request, link_id):
        link = get_object_or_404(SponsorLink, pk=link_id, status__in=[SponsorLink.Status.PENDING, SponsorLink.Status.ACCEPTED])
        if request.user.pk not in (link.sponsor_id, link.student_id):
            return Response({"code": "not_allowed", "message": "You do not have access to this sponsor link."}, status=403)
        link.status = SponsorLink.Status.REVOKED
        link.revoked_at = timezone.now()
        link.save(update_fields=["status", "revoked_at"])
        return Response(status=204)
