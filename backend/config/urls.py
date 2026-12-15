"""Root URL configuration."""
from django.contrib import admin
from django.http import JsonResponse
from django.urls import path


def healthcheck(_request):
    return JsonResponse({"status": "ok", "service": "allowance-autopilot-api"})


urlpatterns = [path("admin/", admin.site.urls), path("api/health/", healthcheck, name="healthcheck")]
