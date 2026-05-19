---
name: PlaywrightClarity-AIHub-Development
description: Implement and improve AIHub capabilities including provider integration, secure key handling, token and cost controls, caching, and AI-driven UX flows.
---

# PlaywrightClarity AIHub Development

## Platform Context
Playwright Clarity uses AI to assist testing workflows across multiple hubs. AIHub and AgentHub provide provider-based AI operations and user-facing assistance.

## When to Use This Skill
- Add or modify AI provider integration patterns.
- Improve AI request lifecycle, caching, and rate limiting.
- Implement token usage tracking and cost controls.
- Harden AI security and key-management workflows.
- Extend AI interactions in hub pages and shared components.

## When Not to Use This Skill
- Retrieval-augmented architecture design. Use AI RAG skill.
- Non-AI report and observability logic. Use hub-specific skills.
- Styling-only changes to AI components. Use UI design skill.

## Inputs Expected
- Feature goal and AI use case.
- Target providers and model constraints.
- Security and compliance expectations.
- Latency, cost, and quota requirements.

## Output Format
- Provider integration blueprint and interface updates.
- Security recommendations with concrete mitigation steps.
- Token, cache, and rate-limit strategy.
- Implementation and verification checklist.

## Constraints and Guardrails
- Keep secrets out of frontend-exposed channels where possible.
- Validate provider configs and fail gracefully.
- Prefer reusable provider abstractions over hardcoded branches.
- Separate retrieval concerns from provider orchestration.

## Primary Source Documents
- ../../instructions/03-AIHub-Analysis.md
- ../../instructions/AI-Integration-Guide.md
- ../../instructions/AI-Hub-Implementation-Summary.md

## Related Skills
- PlaywrightClarity-AI-RAG-Implementation
- PlaywrightClarity-ObservabilityHub-Development
- PlaywrightClarity-UI-Design-System
