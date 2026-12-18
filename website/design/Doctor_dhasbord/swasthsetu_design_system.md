---
name: "SwasthSetu Clinical & Operations Design System"
description: "Clean, high-trust healthcare SaaS design system for rural clinical triage, patient coordination, and block-level operational monitoring."
---

## Overview

SwasthSetu is a calm, authoritative healthcare technology platform built for Primary Health Centre (PHC) Medical Officers and Block-level Supervisors. Inspired by Linear and Stripe Dashboard, the interface pairs generous white surfaces with a soft sage-gray canvas (`#F6F8F7`), crisp hairline borders (`#E4EBE7`), and a grounded clinical green (`#16865B`) to surface urgent patient risks and operational bottlenecks without visual noise.

## Colors

The palette anchors on **Primary Green (`#16865B`)** for primary actions, active navigation states, and healthy operational baselines, supported by **Dark Green (`#116746`)** for hover/pressed depth and **Mint Green (`#E7F6EE`)** for soft active highlights. Semantic amber (`#F2A900`) and critical red (`#D93636`) are reserved strictly for clinical risk levels, sync warnings, and outbreak alerts.

```yaml
colors:
  primary: "#16865B"
  on-primary: "#FFFFFF"
  primary-dark: "#116746"
  primary-container: "#E7F6EE"
  on-primary-container: "#116746"
  mint-green: "#E7F6EE"
  background: "#F6F8F7"
  on-background: "#182C25"
  surface: "#FFFFFF"
  on-surface: "#182C25"
  surface-container-low: "#F6F8F7"
  surface-container: "#EFF4F1"
  surface-container-high: "#E4EBE7"
  on-surface-variant: "#627068"
  outline: "#718078"
  outline-variant: "#E4EBE7"
  warning: "#F2A900"
  on-warning: "#182C25"
  warning-container: "#FFEEDA"
  on-warning-container: "#432C00"
  error: "#D93636"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#930011"
  info: "#005AC2"
  on-info: "#FFFFFF"
  info-blue: "#3B82F6"
  info-container: "#EDF0FF"
  on-info-container: "#001A42"
```

## Typography

**Manrope** drives page titles, KPI numbers, and section headings with clean geometric authority, while **Inter** handles data tables, form controls, and clinical metadata for effortless legibility at compact sizes. **Source Code Pro** is used for patient/household reference IDs, timestamps, and vital measurement readouts with `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Manrope"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Manrope"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Manrope"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Manrope"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
  body-lg:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
  label-lg:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
```

## Layout & Spacing

The application uses a persistent collapsible left sidebar (`256px` expanded, `72px` collapsed on desktop; drawer overlay on tablet/mobile) paired with a `64px` sticky white top bar and a fluid main content area (`max-w-[1440px]`) on a `12`-column CSS Grid. A strict `4px`/`8px` spacing scale governs card padding (`20px–24px`), grid gutters (`16px–24px`), and comfortable table row heights (`52px–60px`).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies primarily on surface contrast (white cards `#FFFFFF` resting on the `#F6F8F7` canvas) and crisp `1px` borders (`#E4EBE7`). Ambient shadows are subtle and reserved for floating elements (dropdowns, modals, popovers) and hover states (`0 4px 16px -2px rgba(24, 44, 37, 0.06)`). Never pair heavy drop shadows with thick borders.

## Shapes

Corners are generously rounded without feeling playful: dashboard cards use `16px` (`rounded-lg`) or `20px` (`rounded-xl`), primary and secondary buttons use `12px` (`rounded-md`), and status badges, filter pills, and search inputs use `9999px` (`rounded-full`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and clinical: hover and active state changes complete in `120ms` (`ease-out`), while modals and drawers enter over `200ms`. Only `transform`, `opacity`, and color properties are animated.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Clear, clinical, supportive, and action-oriented. Never alarmist, never punitive toward ASHA workers.
- **Capitalisation:** Sentence case for headings, buttons, and table headers; uppercase only for compact status badges (`CRITICAL`, `NEW`, `SYNCED`).
- **Action labels:** Verb-first outcomes (`Review Case`, `Send Advice`, `Assign Doctor`, `Export CSV`).
- **Synthetic Data & Medical Safety:** All prototype screens clearly label synthetic demo data and enforce decision-support boundaries (screening and coordination, never autonomous diagnosis or prescriptions).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
