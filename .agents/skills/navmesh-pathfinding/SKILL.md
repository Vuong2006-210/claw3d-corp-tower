---
name: navmesh-pathfinding
description: Grid/A* NavMesh pathfinding for 3D office locomotion so agents navigate corridors and doorways without clipping through walls or desks.
---
# NavMesh & Grid Pathfinding
- Represent the office floorplan as a 2D walkability grid (e.g., 0.5m or 1m cell resolution) with walls, desks, conference tables, and sofas marked as obstacles.
- Ensure every `DESK_ID`, `ZONE_MEETING` seat, and `ZONE_LOUNGE` spot maps to an adjacent walkable stand-point (`walkTarget`).
- Run A* with 8-directional movement and corner-cutting prevention, followed by string-pulling / waypoint smoothing.
- Agents rotate smoothly toward their next waypoint (`atan2(dx, dz)`) before/while advancing at walking speed (~2.4–3.2 m/s).
