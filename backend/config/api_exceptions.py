"""Normalize DRF errors to the API contract's stable response shape."""
from rest_framework.exceptions import (
    AuthenticationFailed, NotAuthenticated, NotFound, PermissionDenied,
    ValidationError,
)
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None
    detail = response.data
    fields = {}
    if isinstance(exc, ValidationError) and isinstance(detail, dict):
        fields = {key: value for key, value in detail.items() if key != "detail"}
        message = str(detail.get("detail", "Please check the information and try again."))
    elif isinstance(detail, dict) and "detail" in detail:
        message = str(detail["detail"])
    else:
        message = "Please check the information and try again."
        fields = detail if isinstance(detail, dict) else {}
    if isinstance(exc, ValidationError):
        code = "validation_error"
    elif isinstance(exc, (AuthenticationFailed, NotAuthenticated)):
        code = "authentication_required"
    elif isinstance(exc, PermissionDenied):
        code = "permission_denied"
    elif isinstance(exc, NotFound):
        code = "not_found"
    else:
        code = "request_error"
    response.data = {"code": code, "message": message, "fields": fields}
    return response
