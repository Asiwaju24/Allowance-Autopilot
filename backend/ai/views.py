"""Authenticated AI planning and forecast wording endpoints."""
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView
from wallet.models import Wallet
from wallet.services import forecast
from .services import forecast_wording, suggest_plan


class PlanRequestSerializer(serializers.Serializer):
    description = serializers.CharField(min_length=8, max_length=700, trim_whitespace=True)


class AIPlanView(APIView):
    def post(self, request):
        if request.user.role != "student":
            return Response({"code": "role_not_allowed", "message": "AI plan suggestions are available to student accounts."}, status=403)
        serializer = PlanRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = suggest_plan(serializer.validated_data["description"])
        return Response(result)


class ForecastWordingView(APIView):
    def post(self, request):
        if request.user.role != "student":
            return Response({"code": "role_not_allowed", "message": "Forecast guidance is available to student accounts."}, status=403)
        wallet = Wallet.objects.filter(owner=request.user).first()
        if not wallet:
            return Response({"code": "wallet_not_found", "message": "Create your wallet first."}, status=404)
        return Response(forecast_wording(forecast(wallet)))
