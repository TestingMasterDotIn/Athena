---
name: PlaywrightClarity-ObservabilityHub-Development
description: Design and implement ObservabilityHub analytics, history processing, dashboard behavior, performance tuning, and alert-oriented capabilities.
---

# PlaywrightClarity ObservabilityHub Development

## Platform Context
Playwright Clarity provides modular testing hubs. ObservabilityHub consumes Playwright history data to provide deep historical analytics and trend insights.

## When to Use This Skill
- Build or improve analytics views in ObservabilityHub.
- Optimize history processing and chart rendering performance.
- Add filtering, search, trend logic, or anomaly workflows.
- Improve data flow from history API to dashboard components.
- Plan alerting or real-time observability enhancements.

## When Not to Use This Skill
- ReportHub summary dashboard behavior. Use ReportHub skill.
- Pure styling and visual consistency tasks. Use UI design skill.
- AI provider orchestration and token accounting. Use AIHub skill.
- Vector retrieval architecture and embeddings. Use AI RAG skill.

## Inputs Expected
- Target page or component and current issue.
- Desired analytics output and interaction model.
- Data volume expectations and refresh requirements.
- API and type compatibility requirements.

## Output Format
- Data-flow and architecture recommendations.
- Performance optimization plan with priorities.
- Suggested service and component responsibilities.
- Validation checklist for data correctness and UX behavior.

## Constraints and Guardrails
- Preserve typed transformations from raw reports to UI models.
- Avoid repeated heavy computations during render cycles.
- Prefer modular components with explicit responsibilities.
- Include failure-mode handling for API and parsing errors.

## Primary Source Documents
- ../../instructions/02-ObservabilityHub-Analysis.md
- ../../instructions/ObservabilityHub-API-Dependencies-Analysis.md

## Related Skills
- PlaywrightClarity-ReportHub-Development
- PlaywrightClarity-UI-Design-System
- PlaywrightClarity-AIHub-Development
