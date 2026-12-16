"""Root URL configuration."""
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def healthcheck(_request):
    return JsonResponse({"status": "ok", "service": "allowance-autopilot-api"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", healthcheck, name="healthcheck"),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("wallet.urls")),
    path("api/", include("sponsors.urls")),
    path("api/", include("ai.urls")),
]
