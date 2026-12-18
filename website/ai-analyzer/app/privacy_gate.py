from __future__ import annotations

import os
import re
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

FORBIDDEN_KEY_TOKENS = {
    "patient",
    "patient_id",
    "patient_name",
    "full_name",
    "household",
    "household_id",
    "household_label",
    "worker_id",
    "asha_id",
    "asha_name",
    "phone",
    "mobile",
    "email",
    "aadhaar",
    "aadhar",
    "dob",
    "date_of_birth",
    "birth",
    "gps",
    "lat",
    "lng",
    "latitude",
    "longitude",
    "address",
    "free_text",
    "notes",
    "visit_notes",
    "doctor_notes",
    "photo",
    "image",
    "attachment",
    "token",
    "password",
    "secret",
}

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?:\+?91[- ]?)?[6-9]\d{9}\b")
TWELVE_DIGIT_RE = re.compile(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b")
GPS_COORD_RE = re.compile(r"\b-?\d{1,2}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}\b")


class PrivacyViolationError(ValueError):
    """Raised when forbidden PII, identifiers, or free-text payloads are detected."""


def _scan_raw_value(path: str, value: Any) -> None:
    if isinstance(value, dict):
        for raw_key, nested_val in value.items():
            norm_key = str(raw_key).strip().lower()
            if norm_key in FORBIDDEN_KEY_TOKENS or any(
                token in norm_key
                for token in ("patient", "household_id", "household_label", "household_name", "aadhaar", "phone", "gps", "address", "worker_id")
            ):
                raise PrivacyViolationError(
                    f"Forbidden identifier or PII field detected at '{path}.{raw_key}'."
                )
            _scan_raw_value(f"{path}.{raw_key}", nested_val)
    elif isinstance(value, list):
        for idx, item in enumerate(value):
            _scan_raw_value(f"{path}[{idx}]", item)
    elif isinstance(value, str):
        if EMAIL_RE.search(value):
            raise PrivacyViolationError(f"Email pattern rejected in aggregate input at '{path}'.")
        if PHONE_RE.search(value):
            raise PrivacyViolationError(f"Phone number pattern rejected in aggregate input at '{path}'.")
        if TWELVE_DIGIT_RE.search(value):
            raise PrivacyViolationError(
                f"12-digit identifier pattern rejected in aggregate input at '{path}'."
            )
        if GPS_COORD_RE.search(value):
            raise PrivacyViolationError(f"Precise GPS coordinate rejected in aggregate input at '{path}'.")


def validate_no_pii_payload(raw_payload: dict[str, Any]) -> None:
    """Rejects forbidden PII keys, identifiers, free text, and PII regex patterns."""
    if not isinstance(raw_payload, dict):
        raise PrivacyViolationError("Payload must be a JSON object.")
    _scan_raw_value("payload", raw_payload)


class AggregateClusterInput(BaseModel):
    """Strict allowlist schema for village-level epidemiological cluster screening."""

    model_config = ConfigDict(extra="forbid")

    analysis_id: str = Field(min_length=3, max_length=64)
    village_name: str = Field(min_length=2, max_length=80)
    syndrome_category: Literal[
        "FEVER_CLUSTER",
        "RESPIRATORY_CLUSTER",
        "DIARRHOEA_VOMITING",
        "HEAT_ILLNESS_CLUSTER",
    ]
    period_label: str = Field(min_length=3, max_length=64)
    observed_count: int = Field(ge=0, le=100000)
    baseline_mean: float = Field(ge=0.0, le=100000.0)
    baseline_stddev: float = Field(default=1.0, ge=0.0, le=10000.0)
    population_denominator: int | None = Field(default=None, ge=0, le=10000000)

    @field_validator("village_name", "period_label", "analysis_id")
    @classmethod
    def check_no_pii_strings(cls, v: str) -> str:
        _scan_raw_value("field", v)
        return v.strip()


class GeminiSafePromptPayload(BaseModel):
    """De-identified, small-cell-suppressed summary safe for Gemini explanation."""

    model_config = ConfigDict(extra="forbid")

    village_label: str
    syndrome_category: str
    period_label: str
    count_display: str
    small_cell_suppressed: bool
    baseline_mean: float
    anomaly_ratio: float
    z_score: float
    attack_rate_per_1000: float | None
    signal_level: Literal["BASELINE", "WATCH", "ELEVATED_ANOMALY"]


def get_small_cell_threshold() -> int:
    raw = os.getenv("SMALL_CELL_THRESHOLD", "5")
    try:
        parsed = int(raw)
        return max(3, min(parsed, 20))
    except ValueError:
        return 5


def format_suppressed_count(observed_count: int, threshold: int | None = None) -> tuple[str, bool]:
    limit = threshold if threshold is not None else get_small_cell_threshold()
    if 0 < observed_count < limit:
        return f"<{limit} (suppressed for k-anonymity)", True
    return str(observed_count), False


class AggregateReportVillageRow(BaseModel):
    """Allowlisted de-identified village metrics row for aggregate reports."""

    model_config = ConfigDict(extra="forbid")

    village_name: str = Field(min_length=2, max_length=80)
    visits_7d: int = Field(ge=0, le=500000)
    green_count: int = Field(ge=0, le=500000)
    amber_count: int = Field(ge=0, le=500000)
    orange_count: int = Field(ge=0, le=500000)
    red_count: int = Field(ge=0, le=500000)
    screened_households: int = Field(ge=0, le=100000)
    total_households: int = Field(ge=1, le=100000)

    @field_validator("village_name")
    @classmethod
    def validate_village_name(cls, v: str) -> str:
        _scan_raw_value("village_name", v)
        return v.strip()


class AggregateReportInput(BaseModel):
    """Strict allowlist schema for Doctor / Supervisor aggregate report generation."""

    model_config = ConfigDict(extra="forbid")

    report_id: str = Field(min_length=3, max_length=64)
    scope_label: str = Field(min_length=2, max_length=100)
    role_scope: Literal["DOCTOR", "SUPERVISOR"]
    period_start: str = Field(min_length=8, max_length=32)
    period_end: str = Field(min_length=8, max_length=32)
    villages: list[AggregateReportVillageRow] = Field(min_length=1, max_length=200)

    @field_validator("report_id", "scope_label", "period_start", "period_end")
    @classmethod
    def check_report_fields(cls, v: str) -> str:
        _scan_raw_value("report_field", v)
        return v.strip()

