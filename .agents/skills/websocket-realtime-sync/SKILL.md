---
name: websocket-realtime-sync
description: Real-time WebSocket synchronization of [3D_TELEMETRY] state, agent targets, screen displays, and speech bubbles between Node backend and 3D frontend.
---
# WebSocket Realtime Sync
- Backend broadcasts full initial snapshot on `connection` and incremental `[3D_TELEMETRY]` state updates + chat/command events on `/ws`.
- Frontend Zustand store ingests telemetry updates without re-creating Three.js meshes, updating target positions, animations, and HUD panels cleanly.
- Include automatic reconnect with exponential backoff if the WebSocket drops.
