---
name: PlaywrightClarity-AI-RAG-Implementation
description: Plan and implement retrieval-augmented generation for Playwright Clarity, including chunking, embeddings, retrieval logic, phased deployment, and cost-aware scaling.
---

# PlaywrightClarity AI RAG Implementation

## Platform Context
Playwright Clarity aims to evolve AI capabilities from direct prompting toward context-aware retrieval over test and failure history to improve precision and reduce token waste.

## When to Use This Skill
- Add retrieval-backed AI analysis features.
- Design chunking and embedding strategy for test data.
- Implement similarity search and context assembly.
- Plan phased migration from in-memory retrieval to managed vector storage.
- Evaluate architecture tradeoffs for cost, scale, and reliability.

## When Not to Use This Skill
- Provider setup and generic chat orchestration. Use AIHub skill.
- Styling and UX-only work. Use UI design skill.
- Non-AI analytics features. Use hub-specific skills.

## Inputs Expected
- Use case and retrieval intent.
- Data size and persistence expectations.
- Budget and latency constraints.
- Deployment phase target (local, managed DB, search service).

## Output Format
- RAG architecture recommendation by phase.
- Retrieval pipeline design with data contracts.
- Cost and scaling tradeoff summary.
- Implementation checklist and validation approach.

## Constraints and Guardrails
- Keep retrieval corpus focused and traceable.
- Prefer incremental rollout with measurable quality checks.
- Avoid coupling retrieval logic tightly to one provider.
- Separate embedding generation, storage, and ranking concerns.

## Primary Source Documents
- ../../instructions/RAG_STRATEGY.md

## Related Skills
- PlaywrightClarity-AIHub-Development
- PlaywrightClarity-ObservabilityHub-Development
- PlaywrightClarity-ReportHub-Development
