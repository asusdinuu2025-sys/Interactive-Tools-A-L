---
name: StudyLab Study Room
description: A compact live study cockpit for Sri Lankan A/L students.
colors:
  charcoal-bg: "#0d1016"
  charcoal-panel: "rgba(17, 21, 28, 0.9)"
  charcoal-panel-strong: "rgba(20, 24, 33, 0.97)"
  charcoal-text: "#f3f6fb"
  charcoal-muted: "#aab5c5"
  charcoal-accent: "#3b82f6"
  midnight-blue-bg: "#070d1f"
  midnight-blue-accent: "#60a5fa"
  mint-bg: "#071412"
  mint-accent: "#34d399"
  pinky-bg: "#160912"
  pinky-accent: "#f472b6"
  forest-green-bg: "#071311"
  forest-green-accent: "#10b981"
  lavender-bg: "#0f0b1a"
  lavender-accent: "#a78bfa"
  warm-sand-bg: "#14100b"
  warm-sand-accent: "#f59e0b"
  ocean-bg: "#06131a"
  ocean-accent: "#22d3ee"
  light-bg: "#f2f5fa"
  light-text: "#0f172a"
  light-muted: "#64748b"
  surface-border: "rgba(255, 255, 255, 0.085)"
typography:
  body:
    fontFamily: "Inter, system-ui, sans-serif"
rounded:
  control: "9px"
  card: "13px"
  panel: "16px"
  pill: "999px"
spacing:
  compact: "5px"
  control: "10px"
  section: "12px"
  panel: "16px"
components:
  button-primary:
    backgroundColor: "{colors.charcoal-accent}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    height: "40px"
---

# Design System: StudyLab Study Room

## Overview

**Creative North Star: "The live study cockpit"**

This interface is a working room, not a promotional dashboard: students start a session, keep their attention on the timer, and check real attendance and progress without losing their place. The charcoal reference world uses compact controls, clear states, and a quiet blue accent. Alternate saved palettes remain available through the room appearance control.

The desktop composition pairs a slim left navigation rail with a compact header and full-width live session panel. On phones, the rail becomes a fixed bottom bar and the timer and attendance stack vertically.

**Key Characteristics:**
- Charcoal is the initial palette; appearance choices remain user-controlled.
- The navigation is persistent and moves between real StudyLab feature panels.
- Live data is mounted into the interface; preview values are not production content.
- Existing person cards, ranking rows, emblems, and achievements keep their established visuals and dimensions.

## Colors

The default charcoal palette is near-black with cool, low-contrast surfaces and a clear blue action color. Alternate palettes change the room background and accent while retaining the same component structure.

### Primary
- **Charcoal blue** (`#3b82f6`): primary actions and the active navigation item.
- **Secondary blue** (`#6366f1`): paired with the primary accent for primary-action gradients.

### Secondary
- **Mint** (`#34d399`): mint palette accent and positive study state.
- **Sky blue** (`#60a5fa`): midnight-blue palette accent.
- **Pink** (`#f472b6`): pinky palette accent.
- **Forest green** (`#10b981`): forest palette accent and positive state.
- **Lavender** (`#a78bfa`): lavender palette accent.
- **Amber** (`#f59e0b`): warm-sand palette accent.
- **Cyan** (`#22d3ee`): ocean palette accent.

### Neutral
- **Charcoal background** (`#0d1016`): default page ground.
- **Panel** (`rgba(17, 21, 28, 0.9)`): primary content surfaces.
- **Strong panel** (`rgba(20, 24, 33, 0.97)`): form controls and layered surfaces.
- **Primary text** (`#f3f6fb`): headings and high-priority content.
- **Muted text** (`#aab5c5`): supporting copy and labels.
- **Surface border** (`rgba(255, 255, 255, 0.085)`): panel and control boundaries.

## Typography

**Display and Body Fonts:** Inter, system-ui, sans-serif

**Character:** Compact, high-legibility sans-serif typography keeps the room operational and information-dense. Strong weight and size contrast distinguish headings, controls, and measured values.

### Hierarchy
- **Title:** compact bold page title in the header.
- **Panel heading:** bold section labels, approximately 15px.
- **Body:** inherited system sizing for room instructions and content.
- **Label:** compact semibold labels for controls, status, and metrics.

## Layout

The desktop content is capped at 1320px with a fixed 64px navigation rail and a compact sticky header. The live timer panel spans the main content width and internally divides timer controls and attendance into a 5:7 grid. Optional tasks sit below the timer workspace.

At 1180px, metrics move to a second header row. At 900px, the rail moves to the bottom edge and the page reserves space for it. At 650px, the header and timer/attendance layout collapse to one column. Keep the live panels inside `.room-page` so protected component styles continue to apply.

## Elevation & Depth

The room uses a hybrid of tonal layering and restrained elevation. Panels use a dark surface, fine border, and soft offset shadow; blur is limited to the shell surfaces. Avoid adding colored glow shadows to ordinary controls.

### Shadow Vocabulary
- **Panel:** `0 18px 48px rgba(0, 0, 0, .34)` for the shell, header, and navigation rail.

## Shapes

Use 9px corners for controls, 13px for inner cards, and 16px for main panels. Pills use fully rounded corners. Fine borders define boundaries; do not add thick colored edge accents.

## Components

### Buttons
- **Primary:** 40px minimum height, 9px radius, and a blue-to-indigo accent gradient with white text.
- **Secondary:** quiet tonal surface with a fine border.
- **Focus:** visible 2px accent outline with a 2px offset.

### Cards / Containers
- **Shell panels:** 16px radius, charcoal panel surface, and soft offset elevation.
- **Protected live components:** retain the existing appearance and dimensions of profile cards, leaderboard rows/bars, emblems, and achievements. Do not apply broad redesign selectors to their individual elements.

### Inputs / Fields
- **Style:** strong panel surface, fine border, and 9px radius.
- **Focus:** visible accent outline; preserve native select and keyboard behavior.

### Navigation
- **Desktop:** fixed left rail with icon above a short label; the active destination receives an accent border and tinted surface.
- **Mobile:** fixed bottom rail with horizontally distributed destinations and reserved page clearance.
- **Behavior:** each destination reveals its existing live panel and exposes its selected state with `aria-pressed`.

## Do's and Don'ts

### Do:
- **Do** use live StudyLab nodes and server-backed values in each destination.
- **Do** keep session status, live attendance, and primary study controls easy to find.
- **Do** retain the existing saved appearance choices and allow the reference palette to be the initial choice.
- **Do** preserve keyboard focus, reduced-motion preferences, and narrow-screen reachability.

### Don't:
- **Don't** replace live cards, rankings, emblems, or achievements with demo content.
- **Don't** change the protected components' established shape or dimensions.
- **Don't** leave the hidden legacy layout visually competing with the reference shell.
