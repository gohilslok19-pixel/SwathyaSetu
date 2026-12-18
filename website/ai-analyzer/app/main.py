from __future__ import annotations

import os
from typing import Any
from fastapi import Body, FastAPI, HTTPException
from pydantic import ValidationError

from .anomaly_engine import calculate_anomaly_metrics
from .gemini_adapter import generate_explanation
from .privacy_gate import (
    AggregateClusterInput,
    AggregateReportInput,
    PrivacyViolationError,
    validate_no_pii_payload,
)
from .report_maker import generate_aggregate_report

app = FastAPI(
    title="SwasthSetu AI & Epidemiological Analytics Service",
    version="0.1.0",
    description=(
        "Aggregate-only cluster screening & Gemini privacy-gated narrative service. "
        "Does NOT evaluate individual patient RED/ORANGE/AMBER/GREEN triage risk."
    ),
)


@app.get("/health")
def health_check() -> dict[str, Any]:
    return {
        "ok": True,
        "service": "swasthsetu-ai-service",
        "geminiConfigured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "determinesPatientRisk": False,
    }


@app.post("/api/v1/ai/analyze-cluster")
async def analyze_cluster(raw_payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
    try:
        validate_no_pii_payload(raw_payload)
        clean_input = AggregateClusterInput.model_validate(raw_payload)
    except PrivacyViolationError as exc:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "PRIVACY_POLICY_VIOLATION",
                "message": str(exc),
            },
        ) from exc
    except ValidationError as exc:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "SCHEMA_VALIDATION_ERROR",
                "message": "Only approved aggregate fields are allowed.",
                "errors": exc.errors(),
            },
        ) from exc

    stats, safe_prompt = calculate_anomaly_metrics(clean_input)
    explanation = await generate_explanation(stats, safe_prompt)

    return {
        "ok": True,
        "analysis": stats.model_dump(),
        "explanation": explanation.model_dump(),
        "privacyAudit": {
            "piiScanPassed": True,
            "smallCellSuppressed": stats.small_cell_suppressed,
            "geminiSentKeys": list(safe_prompt.model_dump().keys()),
        },
    }


@app.post("/api/v1/ai/generate-report")
async def create_aggregate_report(raw_payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
    try:
        validate_no_pii_payload(raw_payload)
        clean_input = AggregateReportInput.model_validate(raw_payload)
    except PrivacyViolationError as exc:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "PRIVACY_POLICY_VIOLATION",
                "message": str(exc),
            },
        ) from exc
    except ValidationError as exc:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "SCHEMA_VALIDATION_ERROR",
                "message": "Only approved de-identified report fields are allowed.",
                "errors": exc.errors(),
            },
        ) from exc

    report = await generate_aggregate_report(clean_input)
    return {
        "ok": True,
        "report": report.model_dump(),
        "privacyAudit": {
            "piiScanPassed": True,
            "smallCellSuppressed": report.small_cell_suppressed,
        },
    }
