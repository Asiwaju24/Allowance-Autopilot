from django.urls import path
from .views import AIPlanView, ForecastWordingView

urlpatterns = [
    path("ai/plan", AIPlanView.as_view(), name="ai-plan"),
    path("ai/forecast-wording", ForecastWordingView.as_view(), name="ai-forecast-wording"),
]
