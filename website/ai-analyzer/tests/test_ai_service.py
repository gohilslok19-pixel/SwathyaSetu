import asyncio
import json
import sys
import unittest
from pathlib import Path
import httpx
from fastapi.testclient import TestClient

SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from app.main import app  # noqa: E402
from app.anomaly_engine import calculate_anomaly_metrics  # noqa: E402
from app.gemini_adapter import generate_explanation  # noqa: E402
from app.privacy_gate import (  # noqa: E402
    AggregateClusterInput,
    PrivacyViolationError,
    validate_no_pii_payload,
)


class AiPrivacyAndAnalyticsTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_health_endpoint_reports_no_patient_risk_role(self) -> None:
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["ok"])
        self.assertFalse(body["determinesPatientRisk"])

    def test_privacy_gate_rejects_pii_keys_and_patterns(self) -> None:
        forbidden_payloads = [
            {
                "analysis_id": "an-1",
                "village_name": "Ramnagar",
                "syndrome_category": "FEVER_CLUSTER",
                "period_label": "Week 50",
                "observed_count": 10,
                "baseline_mean": 3.0,
                "patient_name": "Sunita Devi",
            },
            {
                "analysis_id": "an-2",
                "village_name": "Ramnagar contact 9876543210",
                "syndrome_category": "FEVER_CLUSTER",
                "period_label": "Week 50",
                "observed_count": 10,
                "baseline_mean": 3.0,
            },
            {
                "analysis_id": "an-3",
                "village_name": "Ramnagar",
                "syndrome_category": "FEVER_CLUSTER",
                "period_label": "Week 50",
                "observed_count": 10,
                "baseline_mean": 3.0,
                "aadhaar": "1234-5678-9012",
            },
        ]

        for bad in forbidden_payloads:
            with self.subTest(bad=bad):
                with self.assertRaises(PrivacyViolationError):
                    validate_no_pii_payload(bad)
                resp = self.client.post("/api/v1/ai/analyze-cluster", json=bad)
                self.assertEqual(resp.status_code, 422)

    def test_small_cell_suppression_and_missing_denominator_handling(self) -> None:
        payload = AggregateClusterInput(
            analysis_id="an-small-1",
            village_name="Khedgaon",
            syndrome_category="RESPIRATORY_CLUSTER",
            period_label="2026-W50",
            observed_count=3,
            baseline_mean=1.5,
            baseline_stddev=1.0,
            population_denominator=1200,
        )
        stats, safe = calculate_anomaly_metrics(payload)
        self.assertTrue(stats.small_cell_suppressed)
        self.assertEqual(stats.observed_count_display, "<5 (suppressed for k-anonymity)")
        self.assertIsNone(stats.attack_rate_per_1000)
        self.assertEqual(safe.count_display, "<5 (suppressed for k-anonymity)")

        no_denom = AggregateClusterInput(
            analysis_id="an-denom-1",
            village_name="Ramnagar",
            syndrome_category="FEVER_CLUSTER",
            period_label="2026-W50",
            observed_count=12,
            baseline_mean=3.0,
            baseline_stddev=2.0,
            population_denominator=None,
        )
        stats_nd, _ = calculate_anomaly_metrics(no_denom)
        self.assertFalse(stats_nd.small_cell_suppressed)
        self.assertIsNone(stats_nd.attack_rate_per_1000)
        self.assertEqual(stats_nd.signal_level, "ELEVATED_ANOMALY")
        self.assertTrue(stats_nd.requires_human_review)

    def test_gemini_missing_key_and_timeout_fallback_safely(self) -> None:
        payload = AggregateClusterInput(
            analysis_id="an-fb-1",
            village_name="Ramnagar",
            syndrome_category="FEVER_CLUSTER",
            period_label="2026-W50",
            observed_count=11,
            baseline_mean=3.0,
            baseline_stddev=2.0,
            population_denominator=2200,
        )
        stats, safe = calculate_anomaly_metrics(payload)

        # Missing API key fallback
        out_missing = asyncio.run(
            generate_explanation(stats, safe, api_key_override="")
        )
        self.assertEqual(out_missing.source, "DETERMINISTIC_FALLBACK")
        self.assertIn("Ramnagar", out_missing.narrative)

        # Timeout fallback
        def timeout_handler(request: httpx.Request) -> httpx.Response:
            raise httpx.ReadTimeout("Simulated Gemini timeout", request=request)

        out_timeout = asyncio.run(
            generate_explanation(
                stats,
                safe,
                api_key_override="dummy-test-key",
                transport=httpx.MockTransport(timeout_handler),
            )
        )
        self.assertEqual(out_timeout.source, "DETERMINISTIC_FALLBACK")

    def test_mocked_gemini_success_strips_forbidden_diagnostic_language(self) -> None:
        payload = AggregateClusterInput(
            analysis_id="an-gem-1",
            village_name="Ramnagar",
            syndrome_category="FEVER_CLUSTER",
            period_label="2026-W50",
            observed_count=11,
            baseline_mean=3.0,
            baseline_stddev=2.0,
            population_denominator=2200,
        )
        stats, safe = calculate_anomaly_metrics(payload)

        def ok_handler(request: httpx.Request) -> httpx.Response:
            sent = json.loads(request.content.decode("utf-8"))
            prompt_text = sent["contents"][0]["parts"][0]["text"]
            self.assertNotIn("patient_id", prompt_text)
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {
                                        "text": "Aggregate fever count in Ramnagar rose to 11 vs baseline 3.0. This is NOT a confirmed outbreak; Medical Officer verification needed."
                                    }
                                ]
                            }
                        }
                    ]
                },
            )

        out = asyncio.run(
            generate_explanation(
                stats,
                safe,
                api_key_override="dummy-test-key",
                transport=httpx.MockTransport(ok_handler),
            )
        )
        self.assertEqual(out.source, "GEMINI_PRIVACY_GATED")
        self.assertIn("Ramnagar", out.narrative)

    def test_report_maker_generates_markdown_suppresses_small_cells_and_blocks_pii(self) -> None:
        resp = self.client.post(
            "/api/v1/ai/generate-report",
            json={
                "report_id": "rpt-2026-w50",
                "scope_label": "Wardha PHC Catchments",
                "role_scope": "SUPERVISOR",
                "period_start": "2026-12-10",
                "period_end": "2026-12-17",
                "villages": [
                    {
                        "village_name": "Ramnagar",
                        "visits_7d": 42,
                        "green_count": 30,
                        "amber_count": 8,
                        "orange_count": 3,
                        "red_count": 1,
                        "screened_households": 110,
                        "total_households": 130,
                    }
                ],
            },
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertTrue(body["ok"])
        self.assertTrue(body["report"]["small_cell_suppressed"])
        self.assertIn("<5 (suppressed for k-anonymity)", body["report"]["markdown_report"])

        # Reject PII inside report payload
        bad_resp = self.client.post(
            "/api/v1/ai/generate-report",
            json={
                "report_id": "rpt-bad",
                "scope_label": "Ramnagar",
                "role_scope": "DOCTOR",
                "period_start": "2026-12-10",
                "period_end": "2026-12-17",
                "patient_id": "12345",
                "villages": [],
            },
        )
        self.assertEqual(bad_resp.status_code, 422)


if __name__ == "__main__":
    unittest.main()
