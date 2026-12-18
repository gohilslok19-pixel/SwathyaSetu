# SwasthSetu AI & Epidemiological Analytics Service

FastAPI microservice for **de-identified, aggregate** village symptom cluster analysis and optional Gemini-assisted narrative explanation.

## Non-Negotiable Privacy & Safety Rules
1. **Never determines patient risk**: `GREEN`, `AMBER`, `ORANGE`, and `RED` classifications are computed exclusively by `@swasthsetu/rule-engine` and Android offline rules.
2. **Priority alert bypass**: `RED` and `ORANGE` alerts persist directly into PostgreSQL `priority_alert_outbox` and never depend on this service.
3. **Zero PII to Gemini**: Strict allowlist (`extra="forbid"`), denylist field/regex scanner, and small-cell suppression (`observed_count < 5`) run before any prompt is constructed.
4. **Resilient fallback**: Missing `GEMINI_API_KEY`, network blocks, or timeouts return deterministic statistical summaries cleanly.

## Run Tests
```bash
py -m unittest discover -s services/ai-service/tests -v
```

## Run Server
```bash
uvicorn app.main:app --host 127.0.0.1 --port 8001
```
