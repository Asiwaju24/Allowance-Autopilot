"""AI plan and forecast helpers must fall back safely when model output fails."""
from unittest.mock import patch
from django.test import SimpleTestCase
from .services import DEFAULT_PLAN, forecast_wording, suggest_plan


class AIPlanServiceTests(SimpleTestCase):
    @patch("ai.services._ask_anthropic")
    def test_valid_plan_response_is_accepted(self, ask):
        ask.return_value = '{"envelopes":[{"name":"Food","share_percent":50,"release_rule":"daily"},{"name":"Transport","share_percent":30,"release_rule":"daily"},{"name":"Books","share_percent":20,"release_rule":"lump"}]}'
        result = suggest_plan("I spend most of my allowance on food and transport.")
        self.assertEqual(result["provider"], "anthropic")
        self.assertFalse(result["fallback_used"])
        self.assertEqual(sum(x["share_percent"] for x in result["envelopes"]), 100)

    @patch("ai.services._ask_anthropic")
    def test_invalid_percentage_total_uses_default(self, ask):
        ask.return_value = '{"envelopes":[{"name":"Food","share_percent":60,"release_rule":"daily"},{"name":"Transport","share_percent":20,"release_rule":"daily"},{"name":"Books","share_percent":10,"release_rule":"lump"}]}'
        result = suggest_plan("I spend most of my allowance on food and transport.")
        self.assertTrue(result["fallback_used"])
        self.assertEqual(result["envelopes"], DEFAULT_PLAN)

    @patch("ai.services._ask_anthropic", side_effect=TimeoutError("service timeout"))
    def test_api_failure_uses_default(self, _ask):
        result = suggest_plan("I need help splitting my allowance.")
        self.assertTrue(result["fallback_used"])
        self.assertEqual(sum(x["share_percent"] for x in result["envelopes"]), 100)

    @patch("ai.services._ask_anthropic", return_value=None)
    def test_missing_api_key_uses_forecast_wording_fallback(self, _ask):
        result = forecast_wording({"first_to_run_out": {"name": "Feeding", "estimated_days_until_empty": 3}})
        self.assertTrue(result["fallback_used"])
        self.assertIn("Feeding", result["message"])
        self.assertTrue(result["suggestion"])
