---
name: "SwasthSetu"
description: "Offline-first rural healthcare screening and coordination design system for ASHA and ANM health workers in India."
---

## Overview

SwasthSetu is a calm, human-centered Android mobile healthcare interface designed for ASHA and ANM community health workers operating in rural India, often with basic smartphones and intermittent or unavailable internet connectivity. The visual language combines modern consumer health clarity with government-grade reliability: generous white cards on a soft sage-tinted background, crisp green primary actions, large 48dp+ touch targets, minimal typing, and unmistakable risk communication that always pairs color with text and icons.

## Colors

The palette anchors on SwasthSetu's signature healthcare greens (`#16865B` and `#116746`) paired with soft mint (`#E7F6EE`), a calm off-white canvas (`#F6F8F7`), and pure white cards (`#FFFFFF`). High-contrast forest-charcoal text (`#182C25`) ensures outdoor readability on budget Android displays. Warning Amber (`#F2A900`) and Critical Red (`#D93636`) are reserved strictly for patient risk, sync alerts, and urgent referrals—and are never used without accompanying text and icons.

```yaml
colors:
  primary-green: "#16865B"
  dark-green: "#116746"
  mint-green: "#E7F6EE"
  background: "#F6F8F7"
  white-surface: "#FFFFFF"
  primary-text: "#182C25"
  secondary-text: "#718078"
  warning-amber: "#F2A900"
  critical-red: "#D93636"
  border: "#E4EBE7"

  primary: "#16865B"
  on-primary: "#FFFFFF"
  primary-dark: "#116746"
  on-primary-dark: "#FFFFFF"
  primary-container: "#E7F6EE"
  on-primary-container: "#182C25"
  surface: "#F6F8F7"
  on-surface: "#182C25"
  surface-card: "#FFFFFF"
  on-surface-card: "#182C25"
  surface-muted: "#EDF2EC"
  on-surface-muted: "#434844"
  outline: "#E4EBE7"
  warning: "#F2A900"
  on-warning: "#182C25"
  warning-container: "#FFF6DB"
  on-warning-container: "#4D3400"
  critical: "#D93636"
  on-critical: "#FFFFFF"
  critical-container: "#FFEDEA"
  on-critical-container: "#690005"
  success: "#16865B"
  on-success: "#FFFFFF"
  success-container: "#E7F6EE"
  on-success-container: "#003823"
```

## Typography

**Inter** is used for all headings, UI labels, and body copy for its open counters, high legibility on budget screens, and clean tabular numerals. **Red Hat Mono** is used for vital readings, timestamps, and reference codes. Supporting text is sized at a minimum of 14px (14sp equivalent) with comfortable line height, while risk statuses and primary metrics scale up boldly. When Hindi mode is enabled, screens pair Inter with Noto Sans Devanagari.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

The layout uses a single-column mobile-first fluid grid (`390px` Android viewport) with `16px` horizontal page margins and `12px–16px` vertical gaps between cards. Touch targets for buttons, list rows, keypad keys, and bottom navigation items are at least `48px` tall. Content scrolls cleanly above a fixed `88px`-clearance zone for the floating bottom navigation bar and `+ New Visit` action button.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  page-margin: 16px
  section: 24px
```

## Elevation & Depth

Hierarchy relies on clean tonal contrast between the `#F6F8F7` background and `#FFFFFF` cards, reinforced by subtle `1px` `#E4EBE7` borders and soft ambient shadows (`0 2px 10px rgba(24, 44, 37, 0.05)`). The floating rounded bottom navigation bar and `+ New Visit` FAB use a slightly deeper ambient shadow (`0 8px 24px rgba(24, 44, 37, 0.10)`) to sit clearly above scrolling content. No backdrop blur or heavy gradients are used.

## Shapes

Generous rounded corners give SwasthSetu a friendly, approachable healthcare feel: `16px` to `24px` on cards and bottom sheets, `14px`–`16px` on inputs and primary buttons, and full pills (`9999px`) on filters, status chips, and the floating navigation highlight.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, calm, and understated—never decorative or distracting in field conditions. Interactive taps respond within `100ms`, while bottom sheets and step transitions enter smoothly over `220ms` and exit in `150ms`.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is warm, direct, and easy to scan for rural health workers, supporting both English and Hindi (Devanagari). Sentences are short and action-oriented (`Start Visit`, `Save Health Visit`, `Call PHC`, `Mark Referred`). Offline states reassure rather than alarm (`Saved on this device`, `Sync pending`). Clinical disclaimers are calm and explicit (`Screening alert — medical assessment required. Final decision belongs to the qualified doctor.`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
