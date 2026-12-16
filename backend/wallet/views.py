"""Authenticated wallet, envelope, ledger and forecast endpoints."""
import calendar
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Envelope, Transaction, Wallet
from .serializers import EnvelopePlanSerializer, EnvelopeSerializer, IncomeSerializer, SpendSerializer, TransactionSerializer, WalletCreateSerializer
from .services import advance_day, allocate_income, forecast, spend


def get_student_wallet(user):
    return Wallet.objects.filter(owner=user).first() if user.role == "student" else None


def dashboard_data(wallet):
    envelopes = list(wallet.envelopes.all())
    transactions = Transaction.objects.filter(envelope__wallet=wallet).select_related("envelope")[:10]
    period_days = 7 if wallet.period == "weekly" else calendar.monthrange(wallet.period_start.year, wallet.period_start.month)[1]
    elapsed = (wallet.simulated_today - wallet.period_start).days
    return {
        "id": wallet.id, "period": wallet.period, "period_start": wallet.period_start.isoformat(),
        "simulated_today": wallet.simulated_today.isoformat(), "currency_code": wallet.currency_code,
        "days_remaining": max(0, period_days - elapsed - 1),
        "plan_locked": wallet.envelopes.filter(transactions__isnull=False).exists(),
        "envelopes": EnvelopeSerializer(envelopes, many=True).data,
        "recent_transactions": TransactionSerializer(transactions, many=True).data,
    }


class WalletCreateView(APIView):
    def post(self, request):
        if request.user.role != "student":
            return Response({"code": "role_not_allowed", "message": "Only student accounts can create a wallet."}, status=403)
        if Wallet.objects.filter(owner=request.user).exists():
            return Response({"code": "wallet_exists", "message": "You already have a wallet."}, status=409)
        serializer = WalletCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        today = timezone.localdate()
        wallet = Wallet.objects.create(owner=request.user, period=serializer.validated_data["period"],
            currency_code=serializer.validated_data["currency"], period_start=today, simulated_today=today)
        return Response(dashboard_data(wallet), status=status.HTTP_201_CREATED)


class DashboardView(APIView):
    def get(self, request):
        wallet = get_student_wallet(request.user)
        if not wallet:
            return Response({"code": "wallet_not_found", "message": "Create your wallet to get started."}, status=404)
        return Response(dashboard_data(wallet))


class EnvelopePlanView(APIView):
    def put(self, request):
        wallet = get_student_wallet(request.user)
        if not wallet:
            return Response({"code": "wallet_not_found", "message": "Create your wallet first."}, status=404)
        serializer = EnvelopePlanSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if wallet.envelopes.filter(transactions__isnull=False).exists():
            return Response({"code": "plan_locked", "message": "Your envelope plan cannot be replaced after money has been added."}, status=409)
        with transaction.atomic():
            wallet.envelopes.all().delete()
            Envelope.objects.bulk_create([Envelope(wallet=wallet, **item) for item in serializer.validated_data["envelopes"]])
        return Response({"envelopes": EnvelopeSerializer(wallet.envelopes.all(), many=True).data, "total_share_percent": 100})


class IncomeView(APIView):
    def post(self, request):
        wallet = get_student_wallet(request.user)
        if not wallet:
            return Response({"code": "wallet_not_found", "message": "Create your wallet first."}, status=404)
        serializer = IncomeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            allocations = allocate_income(wallet, **serializer.validated_data)
        except ValueError as exc:
            return Response({"code": "invalid_income", "message": str(exc)}, status=400)
        wallet.refresh_from_db()
        return Response({"allocations": [{"envelope_id": item.id, "name": item.name, "amount": amount} for item, amount in allocations],
            "dashboard": dashboard_data(wallet)}, status=201)


class SpendView(APIView):
    def post(self, request, envelope_id):
        wallet = get_student_wallet(request.user)
        if not wallet:
            return Response({"code": "wallet_not_found", "message": "Create your wallet first."}, status=404)
        envelope = get_object_or_404(Envelope, pk=envelope_id, wallet=wallet)
        serializer = SpendSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            entry = spend(
                envelope, **serializer.validated_data,
                idempotency_key=request.headers.get("Idempotency-Key"),
            )
        except ValueError as exc:
            return Response({"code": "spend_not_allowed", "message": str(exc)}, status=400)
        return Response(TransactionSerializer(entry).data, status=201)


class TransactionsView(APIView):
    def get(self, request):
        wallet = get_student_wallet(request.user)
        if not wallet:
            return Response({"code": "wallet_not_found", "message": "Create your wallet first."}, status=404)
        entries = Transaction.objects.filter(envelope__wallet=wallet).select_related("envelope")
        envelope_id = request.query_params.get("envelope")
        if envelope_id:
            entries = entries.filter(envelope_id=envelope_id)
        return Response(TransactionSerializer(entries[:100], many=True).data)


class AdvanceDayView(APIView):
    def post(self, request):
        wallet = get_student_wallet(request.user)
        if not wallet:
            return Response({"code": "wallet_not_found", "message": "Create your wallet first."}, status=404)
        return Response(dashboard_data(advance_day(wallet)))


class ForecastView(APIView):
    def get(self, request):
        wallet = get_student_wallet(request.user)
        if not wallet:
            return Response({"code": "wallet_not_found", "message": "Create your wallet first."}, status=404)
        return Response(forecast(wallet))
