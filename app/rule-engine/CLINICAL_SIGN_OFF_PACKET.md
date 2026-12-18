# SwasthSetu — Clinical Rule Sign-Off & Validation Packet

> **Safety Gate:** Every draft rule in `ref-v1.0.0-draft` is currently gated by `PRODUCTION_CLINICAL` fail-closed enforcement. **Zero rules are approved for live patient care** until signed below by an authorized Medical Officer and activated via `POST /api/v1/rules/approve` -> `POST /api/v1/rules/activate`.

- **Rule Set ID:** `00000000-0000-4000-9100-000000000001`
- **Rule Version:** `ref-v1.0.0-draft`
- **Bundle Governance Status:** `DRAFT` / `REFERENCE_ONLY`
- **Total Rules Audited:** 19
- **Canonical File SHA-256:** `52968ccd67f14a1d7ad09a37910d30795293bf766284af6d2dd3bbf9c584eb07`
- **Canonical Payload Checksum:** `b2e060c94fb5ec9821e4b9ee74a6f075370fc894c05b4d4c9ac3ba89826430c8`
- **Android Shared Parity:** Verified exact SHA-256 match with `app/frontend/shared/age-screening-rules.v1.json`

---

## Threshold & Guideline Review Matrix

| Rule ID | Age / Scope | Parameter | Operator & Threshold | Risk Tier | Governance Status | Reference Citation | Medical Officer Sign-Off |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `NB_TEMP_HIGH` | NEWBORN (0–6 DAYS) | TEMPERATURE | `GTE 38 degC` | `RED` | `DRAFT` / `REFERENCE_ONLY` | [NHM-IMNCI-2023](https://www.nhm.gov.in/images/pdf/programmes/child-health/guidelines/IMNCI-Module-2023-For-Medical-Officers/IMNCI-Chart-booklet-Medical-Officer-2023.pdf) | [ ] |
| `NB_TEMP_LOW` | NEWBORN (0–6 DAYS) | TEMPERATURE | `LT 35.5 degC` | `RED` | `DRAFT` / `REFERENCE_ONLY` | [NHM-IMNCI-2023](https://www.nhm.gov.in/images/pdf/programmes/child-health/guidelines/IMNCI-Module-2023-For-Medical-Officers/IMNCI-Chart-booklet-Medical-Officer-2023.pdf) | [ ] |
| `NB_RR_FAST` | NEWBORN (0–6 DAYS) | RESPIRATORY_RATE | `GTE 60 breaths/min` | `RED` | `DRAFT` / `REFERENCE_ONLY` | [NHM-IMNCI-2023](https://www.nhm.gov.in/images/pdf/programmes/child-health/guidelines/IMNCI-Module-2023-For-Medical-Officers/IMNCI-Chart-booklet-Medical-Officer-2023.pdf) | [ ] |
| `YI_TEMP_HIGH` | YOUNG_INFANT (7–59 DAYS) | TEMPERATURE | `GTE 38 degC` | `RED` | `DRAFT` / `REFERENCE_ONLY` | [NHM-IMNCI-2023](https://www.nhm.gov.in/images/pdf/programmes/child-health/guidelines/IMNCI-Module-2023-For-Medical-Officers/IMNCI-Chart-booklet-Medical-Officer-2023.pdf) | [ ] |
| `YI_TEMP_LOW` | YOUNG_INFANT (7–59 DAYS) | TEMPERATURE | `LT 35.5 degC` | `RED` | `DRAFT` / `REFERENCE_ONLY` | [NHM-IMNCI-2023](https://www.nhm.gov.in/images/pdf/programmes/child-health/guidelines/IMNCI-Module-2023-For-Medical-Officers/IMNCI-Chart-booklet-Medical-Officer-2023.pdf) | [ ] |
| `NB_YI_DANGER_SIGNS` | NEWBORN (0–59 DAYS) | SYMPTOM | `COMPOUND_ANY` | `RED` | `DRAFT` / `REFERENCE_ONLY` | [NHM-IMNCI-2023](https://www.nhm.gov.in/images/pdf/programmes/child-health/guidelines/IMNCI-Module-2023-For-Medical-Officers/IMNCI-Chart-booklet-Medical-Officer-2023.pdf) | [ ] |
| `INFANT_RR_FAST` | INFANT (2–11 MONTHS) | RESPIRATORY_RATE | `GTE 50 breaths/min` | `ORANGE` | `DRAFT` / `REFERENCE_ONLY` | [NHM-IMNCI-2023](https://www.nhm.gov.in/images/pdf/programmes/child-health/guidelines/IMNCI-Module-2023-For-Medical-Officers/IMNCI-Chart-booklet-Medical-Officer-2023.pdf) | [ ] |
| `TODDLER_RR_FAST` | TODDLER_PRESCHOOL (1–4 YEARS) | RESPIRATORY_RATE | `GTE 40 breaths/min` | `ORANGE` | `DRAFT` / `REFERENCE_ONLY` | [NHM-IMNCI-2023](https://www.nhm.gov.in/images/pdf/programmes/child-health/guidelines/IMNCI-Module-2023-For-Medical-Officers/IMNCI-Chart-booklet-Medical-Officer-2023.pdf) | [ ] |
| `PAEDIATRIC_BP_TABLE_PENDING` | CHILD (5–17 YEARS) | BP_SYSTOLIC | `CLINICAL_PROTOCOL_DELEGATION` | `ORANGE` | `DRAFT` / `NEEDS_CLINICAL_REVIEW` | [CLINICAL-REVIEW-REQUIRED](https://www.ihci.in/resources/training-modules) | [ ] |
| `SPO2_URGENT` | ALL (null–null ) | SPO2 | `LT 90 percent` | `RED` | `DRAFT` / `REFERENCE_ONLY` | [WHO-IMCI](https://pmnch.who.int/resources/publications/i/item/9789241506823) | [ ] |
| `SPO2_RECHECK` | ALL (null–null ) | SPO2 | `BETWEEN 90,93 percent` | `ORANGE` | `DRAFT` / `REFERENCE_ONLY` | [WHO-IMCI](https://pmnch.who.int/resources/publications/i/item/9789241506823) | [ ] |
| `ADULT_BP_STAGE_1_SCREEN` | ADULT_YOUNG (18–null YEARS) | BP_COMPOUND | `COMPOUND_ANY` | `AMBER` | `DRAFT` / `REFERENCE_ONLY` | [IHCI / NHM-STG](https://www.ihci.in/resources/training-modules) | [ ] |
| `ADULT_BP_PRIORITY_160_100` | ADULT_YOUNG (18–null YEARS) | BP_COMPOUND | `COMPOUND_ANY` | `ORANGE` | `DRAFT` / `REFERENCE_ONLY` | [NHM-STG](https://nhm.gov.in/images/pdf/guidelines/nrhm-guidelines/stg/Hypertension_QRG.pdf) | [ ] |
| `ADULT_BP_CRITICAL_180_110` | ADULT_YOUNG (18–null YEARS) | BP_COMPOUND | `COMPOUND_ANY` | `RED` | `DRAFT` / `REFERENCE_ONLY` | [NHM-STG](https://nhm.gov.in/images/pdf/guidelines/nrhm-guidelines/stg/Hypertension_QRG.pdf) | [ ] |
| `ADULT_BP_LOW_SYS_90` | ADULT_YOUNG (18–null YEARS) | BP_SYSTOLIC | `LT 90 mmHg` | `RED` | `DRAFT` / `NEEDS_CLINICAL_REVIEW` | [CLINICAL-REVIEW-REQUIRED](https://nhm.gov.in/images/pdf/guidelines/nrhm-guidelines/stg/Hypertension_QRG.pdf) | [ ] |
| `GENERAL_FEVER_38C` | ALL (null–null ) | TEMPERATURE | `GTE 38 degC` | `AMBER` | `DRAFT` / `REFERENCE_ONLY` | [WHO-IMCI / NHM](https://pmnch.who.int/resources/publications/i/item/9789241506823) | [ ] |
| `ICMR_FASTING_GLUCOSE_SCREEN` | ALL (18–null YEARS) | BLOOD_SUGAR_FASTING | `GTE 126 mg/dL` | `ORANGE` | `DRAFT` / `REFERENCE_ONLY` | [ICMR-2018](https://www.icmr.gov.in/icmrobject/custom_data/pdf/resource-guidelines/ICMR_GuidelinesType2diabetes2018_0.pdf) | [ ] |
| `ICMR_RANDOM_GLUCOSE_SYMPTOMATIC` | ALL (18–null YEARS) | BLOOD_SUGAR_RANDOM | `GTE 200 mg/dL` | `ORANGE` | `DRAFT` / `REFERENCE_ONLY` | [ICMR-2018](https://www.icmr.gov.in/icmrobject/custom_data/pdf/resource-guidelines/ICMR_GuidelinesType2diabetes2018_0.pdf) | [ ] |
| `MATERNAL_DANGER_SIGNS` | ALL (null–null ) | SYMPTOM | `COMPOUND_ANY` | `RED` | `DRAFT` / `REFERENCE_ONLY` | [NHM-MATERNAL](https://nhm.gov.in/) | [ ] |

---

## Qualified Clinical Reviewer Sign-Off Block

- **Reviewer Full Name & Designation:** _Pending Medical Officer Review_
- **Medical Council Registration Number (`medicalRegistrationRef`):** _Pending_
- **Jurisdiction / State Protocol Checked:** National NHM/ICMR + Maharashtra State STG
- **Review Decision:** `PENDING` (Keep `PRODUCTION_CLINICAL` blocked until signed)
- **Approved Effective Window (`effective_from` -> `effective_until`):** _Pending_
