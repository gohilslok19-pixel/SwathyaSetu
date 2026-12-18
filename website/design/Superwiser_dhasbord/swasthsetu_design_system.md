---
name: "SwasthSetu Operations"
description: "Clean, high-trust healthcare operations design system for rural block-level supervision, ASHA coordination, and village health monitoring."
---

## Overview

SwasthSetu is an enterprise-grade rural healthcare operations platform built for Block Healthcare Supervisors and ANM Supervisors in India. The interface projects calm authority, clinical clarity, and operational precision—helping supervisors scan 24+ villages, track ASHA field activity, coordinate PHC doctors, and manage response operations without visual noise.

The aesthetic is **Modern Enterprise SaaS** with a light, airy neutral canvas (`#F7F9FC`), crisp white data surfaces (`#FFFFFF`), thin structural borders (`#E2E8F0`), and purposeful **Healthcare Green** (`#16A34A`) and **Dark Green** (`#166534`) accents. Color is reserved for brand anchors, active navigation states, and semantic status signals—never decorative gradients or visual clutter.

## Colors

The palette preserves SwasthSetu's exact operational colors while pairing every surface and interactive role with WCAG AA-compliant foregrounds.

- **Healthcare Green (`healthcare-green`) & Dark Green (`primary`):** `#16A34A` anchors brand marks, positive coverage indicators, and chart series; `#166534` serves as the high-contrast primary action fill and active navigation text on Soft Mint (`#E8F7EE`).
- **Neutral Surfaces:** Cool slate-tinted canvas (`#F7F9FC`) separates crisp white cards (`#FFFFFF`) framed by thin `#E2E8F0` borders. Primary text uses deep slate `#172033`, with `#64748B` for secondary metadata.
- **Semantic Status:** Normal (`#16A34A` on `#E8F7EE`), Warning (`#A56A07` / `#653E00` on `#FFEEDE`), and Critical (`#DC2626` / `#93000B` on `#FFEDEA`) are always paired with explicit text labels and icons—never color alone.

```yaml
colors:
  healthcare-green: "#16A34A"
  dark-green: "#166534"
  soft-mint: "#E8F7EE"
  background: "#F7F9FC"
  surface: "#FFFFFF"
  on-surface: "#172033"
  surface-subtle: "#F1F5F9"
  on-surface-subtle: "#475569"
  secondary-text: "#64748B"
  border: "#E2E8F0"
  primary: "#166534"
  on-primary: "#FFFFFF"
  primary-container: "#E8F7EE"
  on-primary-container: "#166534"
  normal: "#16A34A"
  normal-container: "#E8F7EE"
  on-normal-container: "#166534"
  warning: "#A56A07"
  warning-container: "#FFEEDE"
  on-warning-container: "#653E00"
  critical: "#DC2626"
  on-critical: "#FFFFFF"
  critical-container: "#FFEDEA"
  on-critical-container: "#93000B"
```

## Typography

SwasthSetu pairs **Red Hat Text** for headings and KPI figures with **Instrument Sans** for dense operational tables, forms, and navigation, and **Red Hat Mono** for worker IDs, alert codes, and timestamps. All numerical metrics, percentages, and table figures use `tabular-nums` for vertical alignment.

```yaml
typography:
  headline-lg:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.4px
  headline-lg-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Red Hat Text"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Red Hat Text"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
  metric-lg:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.3px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
```

## Layout & Spacing

Desktop-first responsive dashboard shell with a fixed 256px collapsible left sidebar and a 64px sticky top navigation bar. On tablet and mobile viewports (`< 1024px`), the sidebar converts to a slide-over drawer. Main content uses a fluid CSS Grid with `24px` page padding (`16px` on mobile), `20px` card grid gutters, and an `8px` base spacing rhythm (`4px` half-step for compact badge and icon gaps).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 20px
  section: 24px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on crisp surface contrast (`#FFFFFF` cards on `#F7F9FC` canvas) and `1px` `#E2E8F0` borders paired with whisper-soft ambient shadows (`0 1px 2px rgba(15, 23, 42, 0.04)`). Interactive cards and dropdowns elevate subtly on hover (`0 4px 12px rgba(15, 23, 42, 0.06)`). Modals and drawers use a clean scrim (`rgba(23, 32, 51, 0.35)`) without heavy backdrop blur.

## Shapes

Cards, panels, and modals use generous `12px` to `16px` corner radii (`rounded-md` / `rounded-lg`), while buttons, form inputs, and table rows use `8px` (`rounded-DEFAULT`). Status pills, avatars, and badges use `9999px` (`rounded-full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, understated, and functional—no decorative loops or pulsing dots. Interactive state changes (hover, focus, toggle) complete in `120ms`, while drawers and modals enter over `200ms` with smooth deceleration.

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

- **Tone:** Clear, operational, respectful, and non-punitive. SwasthSetu supports ASHA workers and coordinates care—never rank workers punitively or present automated signals as confirmed clinical diagnoses.
- **Capitalisation:** Sentence case for page subtitles, table cells, and alerts; Title Case for navigation items, page titles, and primary action buttons.
- **Data & Safety:** Always label sample/mock dashboards with a subtle `Demo Data` badge and explicit timestamp (e.g., `Last data received: 10 mins ago`). Symptom clusters are framed as signals requiring verification, never autonomous diagnoses.
- **Action Labels:** Verb-first, outcome-specific labels (`Assign Doctor`, `Create Response Task`, `Export CSV`, `Send Advisory`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
