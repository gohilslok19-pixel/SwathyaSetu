# SwasthSetu — Clinical Governance & Medical Officer Review Workflow

> **Important:** Rules shipped in `rules/reference-screening-rules.v1.json` start as `DRAFT` with `threshold_review_status` set to `REFERENCE_ONLY` or `NEEDS_CLINICAL_REVIEW`. `PRODUCTION_CLINICAL` evaluation rejects unapproved or expired rule sets by design.

## 1. Authoritative Clinical Reference Sources (Part 13)

Reference citations are source material only and do **not** constitute clinical approval:

1. **NHM India IMNCI Medical Officer Chart Booklet 2023:**
   https://www.nhm.gov.in/images/pdf/programmes/child-health/guidelines/IMNCI-Module-2023-For-Medical-Officers/IMNCI-Chart-booklet-Medical-Officer-2023.pdf
2. **WHO IMCI Chart Booklet:**
   https://pmnch.who.int/resources/publications/i/item/9789241506823
3. **India Hypertension Control Initiative (IHCI) Training Modules:**
   https://www.ihci.in/resources/training-modules
4. **NHM Standard Treatment Guidelines — Hypertension:**
   https://nhm.gov.in/images/pdf/guidelines/nrhm-guidelines/stg/Hypertension_QRG.pdf
5. **ICMR Type 2 Diabetes Guidelines (2018):**
   https://www.icmr.gov.in/icmrobject/custom_data/pdf/resource-guidelines/ICMR_GuidelinesType2diabetes2018_0.pdf
6. **WHO Heat and Health:**
   https://www.who.int/news-room/fact-sheets/detail/climate-change-heat-and-health
7. **2024 ESC Blood Pressure Measurement Guidance:**
   https://academic.oup.com/eurheartj/article/45/38/3912/7741010

---

## 2. Missing Clinical Tables Pending Qualified Medical Review

SwasthSetu intentionally avoids inventing missing physiological values. The following items remain gated (`"Needs clinician interpretation"`) until an approved reference table is imported and signed off:

| Gap | Age / Scope | Current Behavior | Required Clinical Input |
| :--- | :--- | :--- | :--- |
| Paediatric & Adolescent BP Percentiles | `5–9 years`, `10–17 years` | Never falls back to adult cut-offs; returns `"Paediatric BP requires clinician interpretation."` | Age/sex/height-percentile lookup table + adolescent transition cutoff |
| School-Age, Adolescent & Adult RR Cut-offs | `5–9 years`, `10–17 years`, `18+` | Only IMNCI `0–6d`, `2–11m`, and `1–4y` thresholds are defined | Approved NHM/WHO respiratory thresholds for >= 5 years |
| Age-Specific Pulse & Rhythm References | All age groups | Captures pulse rate & rhythm; escalates with chest pain / fainting | Approved age-banded tachycardia/bradycardia tables |
| Adult Low Systolic BP Cut-off (`< 90 mmHg`) | `18+ years` | Marked `NEEDS_CLINICAL_REVIEW`; symptom override active with fainting/confusion | Medical Officer sign-off before standalone threshold activation |
| Postural BP Drop Exact Delta | `65+ years` | Captures separate sitting/lying vs standing BP + flags drop with dizziness | Approved orthostatic mmHg drop criterion |
| Maternal Exact Cut-offs & Postpartum Window | `PREGNANT`, `POSTPARTUM` | Danger signs (`RED`) and >= 140/90 escalation (`ORANGE`) defined | Confirm gestational BP cut-offs & postpartum duration (e.g., 42 days) |

---

## 3. Medical Officer Sign-Off & Activation Checklist

Before calling `POST /api/v1/rules/approve` and `POST /api/v1/rules/activate` for any production deployment:

- [ ] Verify alignment with current **National (NHM / ICMR)** and **Maharashtra State** clinical guidelines.
- [ ] Validate every rule threshold, `age_min`/`age_max` boundary, and deterministic explanation text with a qualified Medical Officer (`DOCTOR` / `CLINICAL_REVIEWER`).
- [ ] Verify field device calibration accuracy (BP cuff sizes including paediatric cuffs, thermometer method equivalence, pulse oximeter cold-extremity/motion checks, glucometer strips).
- [ ] Complete institutional, privacy, and legal governance sign-off (DPDP / clinical safety review).
- [ ] Confirm `effective_from` and `effective_until` dates, record `medicalRegistrationRef`, compute SHA-256 `checksumSha256`, and push bundle metadata to Android devices via `/api/v1/mobile/bootstrap`.
