---
name: frontend-design
description: Sleek glassmorphic HUD overlay design for 3D workspaces (Kanban, Agent Monitor & Chat drawer, Command bar, Telemetry stream, Minimap).
---
# Frontend HUD Design for 3D Living Office
- Keep the 3D Canvas 100% full-bleed (`100vw x 100vh`) with `pointer-events-none` wrappers and `pointer-events-auto` only on interactive HUD cards.
- Use dark translucent glass (`bg-slate-900/80 backdrop-blur-md border-slate-700/60`) so the 3D office remains crisp and legible.
- Provide quick-access pills for Zones, `/standup`, `/crisis`, `/tour`, Kanban, and Telemetry Console, plus an interactive Agent Inspector drawer showing their live 3D screen content and direct chat.
