from django.urls import path
from .views import AdvanceDayView, DashboardView, EnvelopePlanView, ForecastView, IncomeView, SpendView, TransactionsView, WalletCreateView

urlpatterns = [
    path("wallet", WalletCreateView.as_view(), name="wallet-create"),
    path("wallet/dashboard", DashboardView.as_view(), name="wallet-dashboard"),
    path("wallet/envelopes", EnvelopePlanView.as_view(), name="wallet-envelopes"),
    path("wallet/income", IncomeView.as_view(), name="wallet-income"),
    path("envelopes/<int:envelope_id>/spend", SpendView.as_view(), name="envelope-spend"),
    path("transactions", TransactionsView.as_view(), name="transactions"),
    path("dev/advance-day", AdvanceDayView.as_view(), name="advance-day"),
    path("wallet/forecast", ForecastView.as_view(), name="wallet-forecast"),
]
