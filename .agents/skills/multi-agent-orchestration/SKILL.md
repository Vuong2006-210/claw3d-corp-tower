---
name: multi-agent-orchestration
description: Orchestration engine for 15 autonomous office agents with task queues, WALK_AND_HANDOFF, GATHER_MEETING, LIVING_IDLE, CRISIS_REACTION, EXECUTIVE_WALK, and OFFICE_RHYTHM.
---
# Multi-Agent Orchestration (15 Agents)
- Maintain a central task queue and per-agent state (`WORKING`, `WALKING`, `MEETING`, `HANDOFF`, `REVIEWING`, `IDLE_LOUNGE`, `BLOCKED`).
- Enforce loop-safe handoffs (`WALK_AND_HANDOFF`) with explicit max-hop / completion criteria so agents never infinite-loop.
- Support Chairman commands: `/standup`, `/meeting`, `/crisis`, `/handoff @A @B`, `/follow @Role`, `/tour`, `/reset`, and natural-language directives.
- Emit structured `[3D_TELEMETRY]` YAML blocks for every state transition.
