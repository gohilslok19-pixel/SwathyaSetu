from __future__ import annotations

from typing import Literal
from pydantic import BaseModel

from .privacy_gate import (
    AggregateClusterInput,
    GeminiSafePromptPayload,
    format_suppressed_count,
)


class DeterministicAnomalyResult(BaseModel):
    analysis_id: str
    village_name: str
    syndrome_category: str
    period_label: str
    observed_count_display: str
    small_cell_suppressed: bool
    baseline_mean: float
    z_score: float
    anomaly_ratio: float
    attack_rate_per_1000: float | None
    denominator_note: str
    signal_level: Literal["BASELINE", "WATCH", "ELEVATED_ANOMALY"]
    ai_support_label: Literal["Screening insight; clinical verification required."] = (
        "Screening insight; clinical verification required."
    )
    requires_human_review: bool = True


def calculate_anomaly_metrics(payload: AggregateClusterInput) -> tuple[DeterministicAnomalyResult, GeminiSafePromptPayload]:
    """Computes pure deterministic epidemiological statistics without calling any LLM."""
    eff_std = max(payload.baseline_stddev, 1.0)
    eff_baseline = max(payload.baseline_mean, 1.0)

    z_score = round((payload.observed_count - payload.baseline_mean) / eff_std, 2)
    anomaly_ratio = round(payload.observed_count / eff_baseline, 2)

    count_display, suppressed = format_suppressed_count(payload.observed_count)

    attack_rate: float | None = None
    if payload.population_denominator is not None and payload.population_denominator >= 100 and not suppressed:
        attack_rate = round((payload.observed_count / payload.population_denominator) * 1000.0, 2)
        denominator_note = f"Computed using validated denominator of {payload.population_denominator}."
    elif suppressed:
        denominator_note = "Attack rate suppressed due to small-cell count (< threshold)."
    else:
        denominator_note = "Denominator unavailable or <100; attack rate suppressed."

    if not suppressed and (z_score >= 2.5 or anomaly_ratio >= 2.0):
        signal_level: Literal["BASELINE", "WATCH", "ELEVATED_ANOMALY"] = "ELEVATED_ANOMALY"
    elif z_score >= 1.5 or anomaly_ratio >= 1.4:
        signal_level = "WATCH"
    else:
        signal_level = "BASELINE"

    stats = DeterministicAnomalyResult(
        analysis_id=payload.analysis_id,
        village_name=payload.village_name,
        syndrome_category=payload.syndrome_category,
        period_label=payload.period_label,
        observed_count_display=count_display,
        small_cell_suppressed=suppressed,
        baseline_mean=round(payload.baseline_mean, 2),
        z_score=z_score,
        anomaly_ratio=anomaly_ratio,
        attack_rate_per_1000=attack_rate,
        denominator_note=denominator_note,
        signal_level=signal_level,
    )

    safe_prompt_payload = GeminiSafePromptPayload(
        village_label=payload.village_name,
        syndrome_category=payload.syndrome_category,
        period_label=payload.period_label,
        count_display=count_display,
        small_cell_suppressed=suppressed,
        baseline_mean=stats.baseline_mean,
        anomaly_ratio=stats.anomaly_ratio,
        z_score=stats.z_score,
        attack_rate_per_1000=stats.attack_rate_per_1000,
        signal_level=signal_level,
    )
    return stats, safe_prompt_payload
