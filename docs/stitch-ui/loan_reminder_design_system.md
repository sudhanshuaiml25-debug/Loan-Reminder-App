---
name: "Loan Reminder"
description: "High-contrast, trustworthy Indian fintech mobile design system for small-business and street-vendor loan and daily sales tracking."
---

## Overview

Loan Reminder is designed for Indian kirana shopkeepers and street vendors who need instant financial clarity at a glance. Inspired by Khatabook and PhonePe, the visual language pairs a warm off-white canvas with crisp white cards, subtle 1px borders, deep navy/slate typography, and unmistakable semantic color coding—emerald green for positive sales and paid milestones, amber for upcoming due dates, and coral red for overdue alerts.

Every number is large, bold, and tabular-aligned in Indian Rupee (`₹`) formatting with Indian comma grouping (`₹1,25,000`). Touch targets are generously sized (minimum `48px` height) with plain, Hindi-friendly English labels so busy shopkeepers can log a sale or record a repayment in seconds.

## Colors

The palette is light-mode first for bright outdoor and shop-counter legibility, anchored by deep indigo-navy for primary actions and crisp semantic accents for cashflow and debt status.

- **Primary (`#1E3A8A`)**: Deep indigo-navy for primary navigation, "+ Add Loan", and core account actions.
- **Emerald (`#16A34A`) & Success (`#15803D`)**: Positive daily sales, paid progress, and "+ Add Sale" / "Save Payment" actions.
- **Amber (`#D97706`)**: Upcoming due-soon alerts and attention badges.
- **Danger (`#DC2626`)**: Overdue alerts and urgent repayment calls to action.
- **Repayment Blue (`#2563EB`)**: Loan repayment comparison bars and neutral financial indicators.

```yaml
colors:
  surface-canvas: "#F8FAFC"
  surface: "#FFFFFF"
  surface-subtle: "#F1F5F9"
  on-surface: "#0F172A"
  on-surface-variant: "#475569"
  outline: "#64748B"
  outline-variant: "#E2E8F0"
  primary: "#1E3A8A"
  on-primary: "#FFFFFF"
  primary-container: "#EFF0FF"
  on-primary-container: "#05297A"
  emerald: "#16A34A"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#003914"
  amber: "#D97706"
  amber-container: "#FFEDE3"
  on-amber-container: "#4D2600"
  danger: "#DC2626"
  on-danger: "#FFFFFF"
  danger-container: "#FFEDEA"
  on-danger-container: "#690005"
  repayment-blue: "#2563EB"
  on-repayment-blue: "#FFFFFF"
  repayment-container: "#EEF0FF"
  on-repayment-container: "#002A78"
```

## Typography

**Plus Jakarta Sans** provides crisp, modern geometric numerals and headings with strong legibility at small mobile sizes, paired with **Instrument Sans** for clean UI labels and **Red Hat Mono** for reference IDs if needed. All currency amounts, percentages, and dates use `tabular-nums` so columns and totals align cleanly.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 800
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 700
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first `390x844` layout with a `16px` horizontal page gutter and `16px` vertical rhythm between major sections. Cards use `16px` internal padding and `12px` spacing between stacked items. All interactive buttons, segmented controls, and form inputs maintain at least `48px` height for effortless one-handed thumb use.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 20px
  section: 24px
  page-margin: 16px
```

## Elevation & Depth

Cards sit on `#F8FAFC` (`surface-canvas`) as crisp `#FFFFFF` (`surface`) containers with a subtle `1px` `#E2E8F0` (`outline-variant`) border and soft ambient elevation (`shadow-sm`). Urgent reminder cards use a `4px` colored left accent border (`danger` or `amber`) as explicitly requested for instant status scanning. Bottom navigation is anchored with a crisp top `1px` border and clean white surface.

## Shapes

Friendly, approachable geometry with `16px` (`lg`) corners on primary cards, `12px` (`md`) on inputs and nested stat pills, and `9999px` (`full`) on primary action pills and status badges.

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

Interactions are crisp and immediate (`120ms` `ease-out`) on button presses, tab switches, and segmented filters so the app feels responsive on entry-level Android phones.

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
```

## Voice & Content Strategy

- **Tone**: Warm, respectful, plain-spoken, and reassuring ("Namaste, Ramesh Kirana Store", "Your shop data is private and secure.").
- **Numbers & Currency**: Always format Indian Rupees with `₹` and Indian comma grouping (`₹1,25,000`, `₹42,500`, `₹4,850`).
- **Labels**: Short, verb-led action labels ("Pay Now", "Record Payment", "Save Payment", "+ Add Sale", "+ Add Loan").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
