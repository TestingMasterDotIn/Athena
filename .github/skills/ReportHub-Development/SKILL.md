---
name: PlaywrightClarity-ReportHub-Development
description: Build, refactor, and optimize ReportHub features including report ingestion flows, filtering UX, performance strategy, and API integration patterns.
---

# PlaywrightClarity ReportHub Development

## Platform Context
Playwright Clarity is a React plus TypeScript testing platform with multiple hubs. ReportHub is the test report visualization entry point and currently depends on server-side file scanning.

## When to Use This Skill
- Add or improve ReportHub features.
- Refactor ReportHub architecture and component boundaries.
- Improve report loading, filtering, and responsiveness.
- Plan API contracts for report scanning and metadata delivery.
- Define readiness work toward enterprise-grade reporting.

## When Not to Use This Skill
- Styling-only changes with no behavior changes. Use the UI design system skill.
- Observability historical analytics. Use ObservabilityHub skill.
- AI provider, token, and prompt workflows. Use AIHub skill.
- RAG retrieval architecture. Use AI RAG skill.

## Inputs Expected
- Target screen, component, or service path.
- Current problem statement and expected behavior.
- Performance and scale assumptions (report count, size, refresh cadence).
- Any constraints on API shape or backward compatibility.

## Output Format
- Recommended architecture and refactoring sequence.
- Concrete implementation steps with risk notes.
- Data contract suggestions with typed examples.
- Test plan for regression and performance.

## Constraints and Guardrails
- Prefer incremental refactors over full rewrites.
- Preserve existing endpoint behavior unless migration guidance is included.
- Favor pagination, memoization, and staged loading for large datasets.
- Call out reliability and error-handling concerns explicitly.

## Primary Source Documents
- ../../instructions/01-ReportHub-Analysis.md
- ../../instructions/ReportHub-API-Dependencies-Guide.md

## Related Skills
- PlaywrightClarity-ObservabilityHub-Development
- PlaywrightClarity-UI-Design-System
- PlaywrightClarity-AIHub-Development
