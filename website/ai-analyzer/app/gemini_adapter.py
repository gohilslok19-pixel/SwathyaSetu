from __future__ import annotations

import os
import re
from typing import Literal
import httpx
from pydantic import BaseModel

from .anomaly_engine import DeterministicAnomalyResult
from .privacy_gate import GeminiSafePromptPayload


FORBIDDEN_MEDICAL_CLAIMS = re.compile(
    r"\b(diagnos(e|ed|is)|prescrib(e|ed|ing)|confirmed outbreak|take \d+mg|medication)\b",
    re.IGNORECASE,
)


class ExplanationOutput(BaseModel):
    narrative: str
    source: Literal["GEMINI_PRIVACY_GATED", "DETERMINISTIC_FALLBACK"]
    fallback_reason: str | None = None
    disclaimer: str = "Screening insight only; not a clinical diagnosis or outbreak confirmation."


def build_deterministic_fallback(
    stats: DeterministicAnomalyResult, reason: str
) -> ExplanationOutput:
    attack_text = (
        f" Attack rate: {stats.attack_rate_per_1000} per 1,000."
        if stats.attack_rate_per_1000 is not None
        else f" {stats.denominator_note}"
    )
    narrative = (
        f"[{stats.signal_level}] {stats.village_name} ({stats.period_label}) recorded "
        f"{stats.observed_count_display} {stats.syndrome_category.replace('_', ' ').lower()} "
        f"screenings vs. baseline mean {stats.baseline_mean} (ratio {stats.anomaly_ratio}x, "
        f"z-score {stats.z_score}).{attack_text} Medical Officer review is required before "
        "confirming any cluster response."
    )
    return ExplanationOutput(
        narrative=narrative,
        source="DETERMINISTIC_FALLBACK",
        fallback_reason=reason,
    )


def sanitize_ai_text(text: str) -> str:
    cleaned = text.strip()
    if FORBIDDEN_MEDICAL_CLAIMS.search(cleaned):
        cleaned = FORBIDDEN_MEDICAL_CLAIMS.sub("[clinical review required]", cleaned)
    return cleaned


async def generate_explanation(
    stats: DeterministicAnomalyResult,
    safe_payload: GeminiSafePromptPayload,
    *,
    api_key_override: str | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> ExplanationOutput:
    """
    Calls Gemini server-side using strictly de-identified aggregate fields.
    Always falls back cleanly to deterministic narrative if key is absent,
    request times out, or Gemini returns an error.
    """
    api_key = api_key_override if api_key_override is not None else os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return build_deterministic_fallback(stats, "GEMINI_API_KEY not configured")

    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    timeout_sec = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "8"))

    prompt = (
        "Summarize this de-identified rural community health aggregate screening signal in 2 sentences "
        "for a PHC Medical Officer and Block Supervisor. Do NOT state a medical diagnosis, prescribe medicines, "
        "or claim a confirmed outbreak. Only cite these verified aggregate numbers:\n"
        f"{safe_payload.model_dump_json()}"
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 180},
    }

    try:
        async with httpx.AsyncClient(timeout=timeout_sec, transport=transport) as client:
            resp = await client.post(
                url,
                headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                json=body,
            )
            if resp.status_code >= 400:
                return build_deterministic_fallback(stats, f"Gemini HTTP {resp.status_code}")

            data = resp.json()
            candidates = data.get("candidates") or []
            parts = (candidates[0].get("content") or {}).get("parts") or [] if candidates else []
            raw_text = str(parts[0].get("text", "")).strip() if parts else ""
            if not raw_text:
                return build_deterministic_fallback(stats, "Empty Gemini response")

            return ExplanationOutput(
                narrative=sanitize_ai_text(raw_text),
                source="GEMINI_PRIVACY_GATED",
                fallback_reason=None,
            )
    except (httpx.TimeoutException, httpx.HTTPError, ValueError, IndexError, KeyError) as exc:
        return build_deterministic_fallback(stats, f"Gemini fallback ({type(exc).__name__})")
