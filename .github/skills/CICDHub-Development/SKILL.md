---
name: PlaywrightClarity-CICDHub-Development
description: Extend CICDHub provider coverage, strengthen pipeline and deployment analytics, and improve performance and reliability in multi-provider CI/CD monitoring.
---

# PlaywrightClarity CICDHub Development

## Platform Context
Playwright Clarity includes a CI/CD monitoring hub with provider abstraction and a tabbed operational dashboard for workflows, pipelines, and deployments.

## When to Use This Skill
- Add new CI/CD providers or improve existing connectors.
- Improve pipeline run ingestion, health metrics, and trend analytics.
- Add realtime status updates and background refresh strategies.
- Implement retry, throttling, and API-limit resilience patterns.
- Plan dashboard and data model expansion for enterprise workflows.

## When Not to Use This Skill
- ReportHub or ObservabilityHub analytics logic.
- AI provider and prompt operations. Use AIHub skill.
- Styling-only tasks. Use UI design skill.

## Inputs Expected
- Target provider or feature area.
- Existing behavior and current pain points.
- API limits and authentication constraints.
- Success criteria and SLO expectations.

## Output Format
- Provider architecture and contract guidance.
- Performance and reliability recommendations.
- Implementation steps with fallback behavior.
- Validation strategy including integration test cases.

## Constraints and Guardrails
- Keep provider interfaces consistent and testable.
- Prefer parallelized fetch patterns where safe.
- Include explicit handling for quota and transient failures.
- Avoid provider-specific coupling in shared UI logic.

## Primary Source Documents
- ../../instructions/06-CICDHub-Analysis.md

## Related Skills
- PlaywrightClarity-UI-Design-System
- PlaywrightClarity-ReportHub-Development
- PlaywrightClarity-ObservabilityHub-Development
