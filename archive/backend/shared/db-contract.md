# Database Contract - Village Health System

Supabase PostgreSQL schema that `sync-api` expects. **9 tables, 4 views, 6 LWW RPCs.**

The API connects with `SUPABASE_SERVICE_ROLE_KEY`, so Row Level Security is bypassed.
Tenant isolation is enforced in application code (`middleware/rbac.ts` + repository queries).
RLS is still recommended as a second line of defence.

---

## 1. Conventions

| Rule | Value |
|---|---|
| Primary keys | `text` (UUID strings from the client, or seeded demo ids such as `village-rampur`) |
| Timestamps | `timestamptz`, always UTC |
| `updated_at` | The **client** `client_updated_at` for LWW rows. The server never invents a newer value. |
| Soft delete | `deleted boolean not null default false` on `families` and `patients` |
| Visits | Append-only. Never `UPDATE` or `DELETE`. |
| JSON | `jsonb` |

---

## 2. Tables (9)

### 2.1 `phcs`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | e.g. `phc-rampur` |
| `name` | text not null | |
| `district` | text not null | |
| `state` | text not null | |
| `created_at` | timestamptz default now() | |
| `updated_at` | timestamptz default now() | |

### 2.2 `villages`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | e.g. `village-rampur` |
| `phc_id` | text not null references `phcs(id)` | tenant key for doctors/supervisors |
| `name` | text not null | |
| `population` | integer not null default 0 | |
| `block` | text not null default '' | |
| `latitude` | double precision | |
| `longitude` | double precision | |
| `created_at` | timestamptz default now() | |
| `updated_at` | timestamptz default now() | |

Index: `create index villages_phc_idx on villages (phc_id);`

### 2.3 `users`

Mirrors `auth.users`. `id` equals the Supabase auth user id.

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | = `auth.users.id` |
| `full_name` | text not null | |
| `role` | text not null check in ('asha','anm','doctor','supervisor') | |
| `is_active` | boolean not null default true | `false` -> API returns 403 FORBIDDEN |
| `village_id` | text references `villages(id)` | required for asha/anm |
| `phc_id` | text references `phcs(id)` | required for doctor/supervisor |
| `phone` | text | |
| `email` | text unique | |
| `created_at` | timestamptz default now() | |
| `updated_at` | timestamptz default now() | |

### 2.4 `families`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `village_id` | text not null references `villages(id)` | |
| `head_name` | text not null | |
| `address` | text | |
| `phone` | text | |
| `house_type` | text check in ('pucca','semi_pucca','kutcha') | |
| `toilet` | boolean | |
| `drinking_water` | text check in ('tap','well','handpump','other') | |
| `member_count` | integer | |
| `deleted` | boolean not null default false | |
| `created_at` | timestamptz default now() | |
| `updated_at` | timestamptz not null | LWW key |

Index: `create index families_village_updated_idx on families (village_id, updated_at);`

### 2.5 `patients`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `family_id` | text not null references `families(id)` | |
| `village_id` | text not null references `villages(id)` | |
| `name` | text not null | |
| `age_years` | integer not null check (age_years between 0 and 120) | |
| `sex` | text not null check in ('male','female','other') | |
| `phone` | text | |
| `is_pregnant` | boolean not null default false | |
| `chronic_conditions` | jsonb not null default '[]' | |
| `risk_level` | text not null default 'LOW' check in ('LOW','MEDIUM','HIGH','CRITICAL') | server-owned |
| `risk_reasons` | jsonb not null default '[]' | matched rule ids |
| `referral_status` | text not null default 'NONE' check in ('NONE','PENDING','ACCEPTED','COMPLETED','REJECTED') | |
| `clinical_notes` | jsonb not null default '[]' | array of `{id, patient_id, author_id, author_name, note, created_at}` |
| `last_visit_at` | timestamptz | |
| `deleted` | boolean not null default false | |
| `created_at` | timestamptz default now() | |
| `updated_at` | timestamptz not null | LWW key |

Indexes:
```sql
create index patients_village_updated_idx on patients (village_id, updated_at);
create index patients_risk_idx on patients (village_id, risk_level);
```

### 2.6 `visits` (append-only)

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `patient_id` | text not null references `patients(id)` | |
| `village_id` | text not null references `villages(id)` | |
| `worker_id` | text not null references `users(id)` | |
| `visit_type` | text not null check in ('home_visit','clinic_visit','follow_up','immunization','clinical_note') | |
| `visit_date` | timestamptz not null | |
| `vitals` | jsonb not null default '{}' | `spo2, temp_c, systolic_bp, diastolic_bp, pulse, respiratory_rate, weight_kg, height_cm` |
| `symptoms` | jsonb not null default '[]' | |
| `notes` | text | |
| `risk_level` | text not null check in ('LOW','MEDIUM','HIGH','CRITICAL') | computed by the server |
| `risk_reasons` | jsonb not null default '[]' | |
| `referred` | boolean not null default false | |
| `created_at` | timestamptz default now() | |
| `updated_at` | timestamptz not null | |

Indexes:
```sql
create index visits_village_updated_idx on visits (village_id, updated_at);
create index visits_patient_date_idx on visits (patient_id, visit_date desc);
```

### 2.7 `alerts`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `patient_id` | text not null references `patients(id)` | |
| `village_id` | text not null references `villages(id)` | |
| `phc_id` | text not null references `phcs(id)` | |
| `risk_level` | text not null check in ('LOW','MEDIUM','HIGH','CRITICAL') | |
| `rule_ids` | jsonb not null default '[]' | |
| `title` | text not null | |
| `message` | text not null | |
| `status` | text not null default 'OPEN' check in ('OPEN','ACKNOWLEDGED','RESOLVED') | |
| `acknowledged_by` | text references `users(id)` | |
| `resolved_by` | text references `users(id)` | |
| `created_at` | timestamptz default now() | |
| `updated_at` | timestamptz not null | |

Index: `create index alerts_village_status_idx on alerts (village_id, status, created_at desc);`

### 2.8 `ai_reports`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `village_id` | text not null references `villages(id)` | |
| `phc_id` | text not null references `phcs(id)` | |
| `summary` | text not null | |
| `risk_level` | text not null check in ('LOW','MEDIUM','HIGH','CRITICAL') | |
| `recommendations` | jsonb not null default '[]' | |
| `payload` | jsonb not null default '{}' | raw AI response |
| `generated_at` | timestamptz not null | |
| `created_at` | timestamptz default now() | |

Index: `create index ai_reports_village_idx on ai_reports (village_id, generated_at desc);`

This table is the **offline fallback** for the AI gateway.

### 2.9 `sync_logs`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK default gen_random_uuid() | |
| `user_id` | text references `users(id)` | |
| `device_id` | text | |
| `direction` | text not null check in ('push','pull') | |
| `accepted_count` | integer not null default 0 | |
| `failed_count` | integer not null default 0 | |
| `ip` | text | |
| `created_at` | timestamptz default now() | |

Index: `create index sync_logs_user_idx on sync_logs (user_id, created_at desc);`

---

## 3. Views (4)

```sql
-- 3.1 Patient risk summary (one row per patient)
create or replace view v_patient_risk_summary as
select
  p.id                as patient_id,
  p.village_id,
  v.phc_id,
  p.name,
  p.age_years,
  p.sex,
  p.risk_level,
  p.risk_reasons,
  p.referral_status,
  p.last_visit_at,
  (select count(*) from visits x where x.patient_id = p.id) as visit_count
from patients p
join villages v on v.id = p.village_id
where p.deleted = false;

-- 3.2 Village KPIs
create or replace view v_village_kpis as
select
  v.id as village_id,
  v.phc_id,
  v.name,
  count(distinct p.id) filter (where p.deleted = false) as patient_count,
  count(distinct p.id) filter (where p.risk_level in ('HIGH','CRITICAL')) as high_risk_count,
  count(distinct a.id) filter (where a.status = 'OPEN') as open_alerts,
  count(distinct s.id) filter (where s.visit_date >= now() - interval '7 days') as visits_last_7_days
from villages v
left join patients p on p.village_id = v.id
left join alerts a on a.village_id = v.id
left join visits s on s.village_id = v.id
group by v.id, v.phc_id, v.name;

-- 3.3 PHC KPIs
create or replace view v_phc_kpis as
select
  phc_id,
  sum(patient_count)      as total_patients,
  sum(high_risk_count)    as high_risk_patients,
  sum(open_alerts)        as open_alerts,
  sum(visits_last_7_days) as visits_last_7_days
from v_village_kpis
group by phc_id;

-- 3.4 Outbreak signals (>= 3 cases of one symptom in 7 days per village)
create or replace view v_outbreak_signals as
select
  s.village_id,
  v.name as village_name,
  symptom.value as symptom,
  count(*) as case_count,
  now() as detected_at
from visits s
join villages v on v.id = s.village_id
cross join lateral jsonb_array_elements_text(s.symptoms) as symptom(value)
where s.visit_date >= now() - interval '7 days'
  and symptom.value in ('fever','diarrhoea','vomiting','cough','breathing_difficulty')
group by s.village_id, v.name, symptom.value
having count(*) >= 3;
```

---

## 4. LWW RPCs (6)

All six are `security definer` and are called by the service role only.

```sql
-- 4.1 upsert_family_lww
create or replace function upsert_family_lww(p jsonb)
returns families language plpgsql security definer as $$
declare r families;
begin
  insert into families (id, village_id, head_name, address, phone, house_type, toilet,
                        drinking_water, member_count, deleted, updated_at)
  values (p->>'id', p->>'village_id', p->>'head_name', p->>'address', p->>'phone',
          p->>'house_type', (p->>'toilet')::boolean, p->>'drinking_water',
          (p->>'member_count')::int, coalesce((p->>'deleted')::boolean, false),
          (p->>'updated_at')::timestamptz)
  on conflict (id) do update set
    village_id = excluded.village_id,
    head_name = excluded.head_name,
    address = excluded.address,
    phone = excluded.phone,
    house_type = excluded.house_type,
    toilet = excluded.toilet,
    drinking_water = excluded.drinking_water,
    member_count = excluded.member_count,
    deleted = excluded.deleted,
    updated_at = excluded.updated_at
  where families.updated_at < excluded.updated_at   -- Last-Write-Wins
  returning * into r;
  return r;
end $$;

-- 4.2 upsert_patient_lww  (same shape, table patients)
-- 4.3 insert_visit_append_only
create or replace function insert_visit_append_only(p jsonb)
returns visits language plpgsql security definer as $$
declare r visits;
begin
  insert into visits (id, patient_id, village_id, worker_id, visit_type, visit_date,
                      vitals, symptoms, notes, risk_level, risk_reasons, referred, updated_at)
  values (p->>'id', p->>'patient_id', p->>'village_id', p->>'worker_id', p->>'visit_type',
          (p->>'visit_date')::timestamptz, coalesce(p->'vitals','{}'::jsonb),
          coalesce(p->'symptoms','[]'::jsonb), p->>'notes', p->>'risk_level',
          coalesce(p->'risk_reasons','[]'::jsonb), coalesce((p->>'referred')::boolean, false),
          (p->>'updated_at')::timestamptz)
  on conflict (id) do nothing          -- append-only: never overwrite
  returning * into r;
  return r;
end $$;

-- 4.4 upsert_alert_lww
-- 4.5 upsert_ai_report_lww
-- 4.6 pull_changes_since(p_village_ids text[], p_since timestamptz, p_limit int)
create or replace function pull_changes_since(
  p_village_ids text[], p_since timestamptz, p_limit int default 200
) returns jsonb language sql security definer as $$
  with rows as (
    select 'family' as kind, to_jsonb(f) as row, f.updated_at from families f
      where f.village_id = any(p_village_ids) and f.updated_at > p_since
    union all
    select 'patient', to_jsonb(p), p.updated_at from patients p
      where p.village_id = any(p_village_ids) and p.updated_at > p_since
    union all
    select 'visit', to_jsonb(v), v.updated_at from visits v
      where v.village_id = any(p_village_ids) and v.updated_at > p_since
    union all
    select 'alert', to_jsonb(a), a.updated_at from alerts a
      where a.village_id = any(p_village_ids) and a.updated_at > p_since
    order by updated_at asc
    limit p_limit
  )
  select jsonb_build_object(
    'server_time', now(),
    'next_since', coalesce(max(updated_at), p_since),
    'rows', coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'row', row)), '[]'::jsonb)
  ) from rows;
$$;
```

---

## 5. Seed data (optional, for a demo Supabase project)

The in-memory repository (`USE_MOCK_DB=true`) already contains the same demo data:
2 PHCs (`phc-rampur`, `phc-khed`), 3 villages (`village-rampur`, `village-sonapur`, `village-khed`),
4 active demo users + 1 deactivated user, 5 families, 6 patients, 6 visits, 3 alerts and 1 AI report.

To reproduce it in Supabase, insert the same rows with the same ids.
