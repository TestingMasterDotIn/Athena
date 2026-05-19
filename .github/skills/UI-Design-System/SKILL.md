---
name: PlaywrightClarity-UI-Design-System
description: Apply the unified Playwright Clarity design language across hubs, including color semantics, typography, layout, component styling, animation, and dark-mode parity.
---

# PlaywrightClarity UI Design System

## Platform Context
Playwright Clarity uses a shared visual system across multiple hubs. This skill consolidates dashboard, landing-page, and CI/CD-specific styling guidance into one design authority.

## When to Use This Skill
- Build or update UI components and pages.
- Apply visual consistency across hubs.
- Implement color semantics for statuses and metrics.
- Define typography hierarchy and spacing patterns.
- Add meaningful motion, backgrounds, and interaction polish.

## When Not to Use This Skill
- Functional architecture and service design work.
- API contract and backend integration tasks.
- Provider-specific AI orchestration and RAG architecture.

## Inputs Expected
- Target page or component scope.
- Desired look and interaction behavior.
- Light and dark mode expectations.
- Responsive breakpoints and device priorities.

## Output Format
- Recommended class patterns and component composition.
- Color and typography decisions with rationale.
- Animation and layout guidance.
- Visual QA checklist for consistency.

## Constraints and Guardrails
- Preserve semantic color meaning for pass, fail, warning, and info.
- Support light and dark mode in all primary surfaces.
- Keep UI expressive but operationally clear for data-heavy pages.
- Avoid introducing inconsistent one-off styling patterns.

## Primary Source Documents
- ../../instructions/DESIGN_GUIDE.md
- ../../instructions/IOSStylingGuide.md
- ../../instructions/simpleStylingGuide.md

## Related Skills
- PlaywrightClarity-ReportHub-Development
- PlaywrightClarity-ObservabilityHub-Development
- PlaywrightClarity-CICDHub-Development
