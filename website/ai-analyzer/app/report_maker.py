from __future__ import annotations

import os
import httpx
from pydantic import BaseModel

from .gemini_adapter import sanitize_ai_text
from .privacy_gate import AggregateReportInput, format_suppressed_count


class GeneratedReportResult(BaseModel):
    report_id: str
    role_scope: str
    scope_label: str
    period_start: str
    period_end: str
    total_visits: int
    total_high_risk: int
    block_coverage_pct: float
    small_cell_suppressed: bool
    executive_narrative: str
    narrative_source: str
    markdown_report: str
    disclaimer: str = (
        "De-identified aggregate report for public-health coordination only; "
        "not a clinical diagnosis."
    )


async def generate_aggregate_report(
    payload: AggregateReportInput,
    *,
    api_key_override: str | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> GeneratedReportResult:
    """
    Produces a deterministic Markdown + metrics report from allowlisted aggregate rows
    and enriches it with a privacy-gated Gemini summary when configured.
    """
    total_visits = sum(v.visits_7d for v in payload.villages)
    total_red = sum(v.red_count for v in payload.villages)
    total_orange = sum(v.orange_count for v in payload.villages)
    total_high_risk = total_red + total_orange
    total_screened_hh = sum(v.screened_households for v in payload.villages)
    total_hh = max(1, sum(v.total_households for v in payload.villages))
    coverage_pct = round((total_screened_hh / total_hh) * 100.0, 1)

    any_suppressed = False
    md_lines = [
        f"# SwasthSetu Aggregate Health Report — {payload.scope_label}",
        f"**Scope:** {payload.role_scope} | **Period:** {payload.period_start} to {payload.period_end}",
        "",
        "## Summary Metrics",
        f"- Total Screenings: **{total_visits}**",
        f"- High-Risk Screenings (ORANGE + RED): **{total_high_risk}**",
        f"- Household Coverage: **{coverage_pct}%** ({total_screened_hh}/{total_hh})",
        "",
        "## Village Breakdown (Small-Cell Suppression Applied Where <5)",
        "| Village | Visits | GREEN | AMBER | ORANGE | RED | Coverage |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :---: |",
    ]

    for row in payload.villages:
        red_disp, r_sup = format_suppressed_count(row.red_count)
        org_disp, o_sup = format_suppressed_count(row.orange_count)
        if r_sup or o_sup:
            any_suppressed = True
        cov = round((row.screened_households / max(1, row.total_households)) * 100.0, 1)
        md_lines.append(
            f"| {row.village_name} | {row.visits_7d} | {row.green_count} | {row.amber_count} | {org_disp} | {red_disp} | {cov}% |"
        )

    deterministic_narrative = (
        f"Across {len(payload.villages)} village(s) in {payload.scope_label} "
        f"({payload.period_start} to {payload.period_end}), {total_visits} total screenings and "
        f"{total_high_risk} high-risk (ORANGE/RED) alerts were recorded with {coverage_pct}% household coverage. "
        "Medical Officer review governs all clinical follow-ups."
    )

    api_key = api_key_override if api_key_override is not None else os.getenv("GEMINI_API_KEY", "").strip()
    narrative = deterministic_narrative
    narrative_source = "DETERMINISTIC_FALLBACK"

    if api_key:
        model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
        timeout_sec = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "8"))
        prompt = (
            "Write a concise 2-sentence operational summary of this de-identified rural healthcare "
            "coverage report. Never invent numbers or make diagnoses. Verified totals: "
            f"visits={total_visits}, high_risk={total_high_risk}, coverage_pct={coverage_pct}%, "
            f"villages={len(payload.villages)}, period={payload.period_start}..{payload.period_end}."
        )
        try:
            async with httpx.AsyncClient(timeout=timeout_sec, transport=transport) as client:
                resp = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                    headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                    json={
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 160},
                    },
                )
                if resp.status_code < 400:
                    data = resp.json()
                    parts = (
                        ((data.get("candidates") or [{}])[0].get("content") or {}).get("parts") or []
                    )
                    text = str(parts[0].get("text", "")).strip() if parts else ""
                    if text:
                        narrative = sanitize_ai_text(text)
                        narrative_source = "GEMINI_PRIVACY_GATED"
        except (httpx.TimeoutException, httpx.HTTPError, ValueError, IndexError, KeyError):
            pass

    md_lines.extend(["", "## Executive Summary", narrative, "", "_Disclaimer: Aggregate screening coordination summary only; not a medical diagnosis._"])

    return GeneratedReportResult(
        report_id=payload.report_id,
        role_scope=payload.role_scope,
        scope_label=payload.scope_label,
        period_start=payload.period_start,
        period_end=payload.period_end,
        total_visits=total_visits,
        total_high_risk=total_high_risk,
        block_coverage_pct=coverage_pct,
        small_cell_suppressed=any_suppressed,
        executive_narrative=narrative,
        narrative_source=narrative_source,
        markdown_report="\n".join(md_lines),
    )
