import { AGENTS, OFFICE_BOUNDS, OFFICE_WALLS, Vec3 } from './officeData';

const CELL_SIZE = 0.5;
const GRID_W = Math.ceil((OFFICE_BOUNDS.maxX - OFFICE_BOUNDS.minX) / CELL_SIZE);
const GRID_H = Math.ceil((OFFICE_BOUNDS.maxZ - OFFICE_BOUNDS.minZ) / CELL_SIZE);

function worldToGrid(x: number, z: number): { gx: number; gz: number } {
  const gx = Math.max(0, Math.min(GRID_W - 1, Math.round((x - OFFICE_BOUNDS.minX) / CELL_SIZE)));
  const gz = Math.max(0, Math.min(GRID_H - 1, Math.round((z - OFFICE_BOUNDS.minZ) / CELL_SIZE)));
  return { gx, gz };
}

function gridToWorld(gx: number, gz: number): Vec3 {
  return {
    x: OFFICE_BOUNDS.minX + gx * CELL_SIZE,
    y: 0,
    z: OFFICE_BOUNDS.minZ + gz * CELL_SIZE,
  };
}

const blockedGrid = new Uint8Array(GRID_W * GRID_H);

function markRectBlocked(cx: number, cz: number, w: number, d: number, pad = 0.35) {
  const minX = cx - w / 2 - pad;
  const maxX = cx + w / 2 + pad;
  const minZ = cz - d / 2 - pad;
  const maxZ = cz + d / 2 + pad;

  const p0 = worldToGrid(minX, minZ);
  const p1 = worldToGrid(maxX, maxZ);

  for (let gz = p0.gz; gz <= p1.gz; gz++) {
    for (let gx = p0.gx; gx <= p1.gx; gx++) {
      blockedGrid[gz * GRID_W + gx] = 1;
    }
  }
}

// Mark walls
for (const wall of OFFICE_WALLS) {
  markRectBlocked(wall.x, wall.z, wall.w, wall.d, 0.3);
}

// Mark Floor 1 cluster desks ONLY (upper-floor desks at y > 0 must NOT block Floor 1 walking paths!)
for (const agent of AGENTS) {
  if ((agent.deskPos.y ?? 0) < 0.5) {
    markRectBlocked(agent.deskPos.x, agent.deskPos.z, 1.85, 0.9, 0.18);
  }
}

// Mark 20-seat Conference table in ZONE_MEETING (-8, -11.2)
markRectBlocked(-8.0, -11.2, 4.2, 6.8, 0.25);

// Mark Warehouse shelves in ZONE_SALES
markRectBlocked(-12.2, 17.5, 2.6, 1.0, 0.2);
markRectBlocked(-8.5, 17.5, 2.6, 1.0, 0.2);
markRectBlocked(-4.8, 17.5, 2.6, 1.0, 0.2);

// Mark Server Rack in ZONE_TECH
markRectBlocked(-30.5, 18.2, 2.8, 1.2, 0.25);

// Mark Sky Garden coffee bar, sofa, koi pond
markRectBlocked(18.5, -15.0, 1.6, 3.6, 0.2);
markRectBlocked(28.5, -7.0, 3.2, 3.2, 0.25);
markRectBlocked(21.5, -4.5, 3.0, 1.4, 0.2);

function isWalkable(gx: number, gz: number): boolean {
  if (gx < 0 || gx >= GRID_W || gz < 0 || gz >= GRID_H) return false;
  return blockedGrid[gz * GRID_W + gx] === 0;
}

function findNearestWalkable(gx: number, gz: number): { gx: number; gz: number } {
  if (isWalkable(gx, gz)) return { gx, gz };
  for (let r = 1; r <= 10; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) === r || Math.abs(dz) === r) {
          if (isWalkable(gx + dx, gz + dz)) {
            return { gx: gx + dx, gz: gz + dz };
          }
        }
      }
    }
  }
  return { gx, gz };
}

// Upper-floor room doorway routing (matches Sliding Glass Doors at X = -17.4 Left Wing & X = +17.4 Right Wing along Z = ±3.5)
function routeUpperFloor(start: Vec3, end: Vec3, y: number): Vec3[] {
  const pts: Vec3[] = [];
  const startInRoom = Math.abs(start.z) > 3.2;
  const endInRoom = Math.abs(end.z) > 3.2;
  const sameQuadrant =
    startInRoom &&
    endInRoom &&
    Math.sign(start.x || 1) === Math.sign(end.x || 1) &&
    Math.sign(start.z) === Math.sign(end.z);

  if (sameQuadrant) {
    return [{ x: end.x, y, z: end.z }];
  }

  if (startInRoom) {
    const startDoorX = start.x < 0 ? -17.4 : 17.4;
    const startDoorZ = start.z < 0 ? -5.0 : 5.0;
    pts.push({ x: startDoorX, y, z: startDoorZ });
    pts.push({ x: startDoorX, y, z: 0 });
  } else {
    pts.push({ x: start.x, y, z: 0 });
  }

  if (endInRoom) {
    const endDoorX = end.x < 0 ? -17.4 : 17.4;
    const endDoorZ = end.z < 0 ? -5.0 : 5.0;
    pts.push({ x: endDoorX, y, z: 0 });
    pts.push({ x: endDoorX, y, z: endDoorZ });
  } else {
    pts.push({ x: end.x, y, z: 0 });
  }

  pts.push({ x: end.x, y, z: end.z });
  return pts;
}

export function findPath(start: Vec3, end: Vec3): Vec3[] {
  const sy = start.y ?? 0;
  const ey = end.y ?? 0;

  // Multi-floor pathfinding: route cleanly through Sliding Glass Doorways -> Central Corridor -> Dual Panoramic Elevators (Cabin A: -1.08 UP, Cabin B: +1.08 DOWN)
  if (Math.abs(sy - ey) > 0.5) {
    const cabinX = ey > sy ? -1.08 : 1.08;
    const lobbyZ = 2.1; // Wait right in front of elevator glass doors before stepping into cabin
    const leg1: Vec3[] =
      sy < 0.5
        ? [
            ...findPath({ x: start.x, y: 0, z: start.z }, { x: cabinX, y: 0, z: lobbyZ }),
            { x: cabinX, y: 0, z: 0 },
          ]
        : [
            ...routeUpperFloor(start, { x: cabinX, y: sy, z: 0 }, sy),
          ];
    const elevatorRide: Vec3[] = [
      { x: cabinX, y: ey, z: 0 },
      { x: cabinX, y: ey, z: ey > 16 ? 2.6 : 0 },
    ];
    const leg2: Vec3[] =
      ey < 0.5
        ? [
            { x: cabinX, y: 0, z: lobbyZ },
            ...findPath({ x: cabinX, y: 0, z: lobbyZ }, { x: end.x, y: 0, z: end.z }),
          ]
        : ey > 16
        ? [{ x: end.x, y: ey, z: end.z }] // Open Rooftop Sky Deck
        : routeUpperFloor({ x: cabinX, y: ey, z: 0 }, end, ey);
    return [...leg1, ...elevatorRide, ...leg2];
  }

  // Rooftop open-plan walking
  if (sy > 16) {
    return [{ x: end.x, y: ey, z: end.z }];
  }

  // Upper floor (Floors 2-4) doorway-aware corridor routing (zero glass wall clipping!)
  if (sy > 0.5) {
    return routeUpperFloor(start, end, sy);
  }

  // Floor 1 Main Automatic Sliding Lobby Doorway pass-through (X = 0, Z = 20.2)
  if (end.z > 19.6 && start.z <= 19.6) {
    const inside = findPath(start, { x: 0, y: 0, z: 17.4 });
    return [...inside, { x: 0, y: 0, z: 20.2 }, { x: end.x, y: 0, z: end.z }];
  }
  if (start.z > 19.6 && end.z <= 19.6) {
    const inside = findPath({ x: 0, y: 0, z: 17.4 }, end);
    return [{ x: 0, y: 0, z: 20.2 }, { x: 0, y: 0, z: 17.4 }, ...inside];
  }

  const sRaw = worldToGrid(start.x, start.z);
  const eRaw = worldToGrid(end.x, end.z);
  const s = findNearestWalkable(sRaw.gx, sRaw.gz);
  const e = findNearestWalkable(eRaw.gx, eRaw.gz);

  if (s.gx === e.gx && s.gz === e.gz) {
    return [{ x: end.x, y: ey, z: end.z }];
  }

  const total = GRID_W * GRID_H;
  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);

  const startIdx = s.gz * GRID_W + s.gx;
  const endIdx = e.gz * GRID_W + e.gx;

  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(e.gx - s.gx, e.gz - s.gz);

  const open: number[] = [startIdx];
  inOpen[startIdx] = 1;

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  while (open.length > 0) {
    let bestPos = 0;
    for (let i = 1; i < open.length; i++) {
      if (fScore[open[i]] < fScore[open[bestPos]]) {
        bestPos = i;
      }
    }
    const curr = open.splice(bestPos, 1)[0];
    inOpen[curr] = 0;

    if (curr === endIdx) {
      const rawPoints: Vec3[] = [];
      let trace = curr;
      while (trace !== -1 && trace !== startIdx) {
        const tx = trace % GRID_W;
        const tz = Math.floor(trace / GRID_W);
        rawPoints.push(gridToWorld(tx, tz));
        trace = cameFrom[trace];
      }
      rawPoints.reverse();
      if (rawPoints.length > 0) {
        rawPoints[rawPoints.length - 1] = { x: end.x, y: 0, z: end.z };
      } else {
        rawPoints.push({ x: end.x, y: 0, z: end.z });
      }
      return simplifyPath(rawPoints);
    }

    closed[curr] = 1;
    const cx = curr % GRID_W;
    const cz = Math.floor(curr / GRID_W);

    for (const [dx, dz, cost] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (!isWalkable(nx, nz)) continue;
      if (dx !== 0 && dz !== 0) {
        if (!isWalkable(cx + dx, cz) || !isWalkable(cx, cz + dz)) continue;
      }
      const nIdx = nz * GRID_W + nx;
      if (closed[nIdx]) continue;

      const tentativeG = gScore[curr] + cost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = curr;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(e.gx - nx, e.gz - nz);
        if (!inOpen[nIdx]) {
          open.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }

  return [{ x: end.x, y: 0, z: end.z }];
}

function simplifyPath(points: Vec3[]): Vec3[] {
  if (points.length <= 2) return points;
  const result: Vec3[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = result[result.length - 1];
    const curr = points[i];
    const next = points[i + 1];
    const dx1 = Math.sign(curr.x - prev.x);
    const dz1 = Math.sign(curr.z - prev.z);
    const dx2 = Math.sign(next.x - curr.x);
    const dz2 = Math.sign(next.z - curr.z);
    if (dx1 !== dx2 || dz1 !== dz2) {
      result.push(curr);
    }
  }
  result.push(points[points.length - 1]);
  return result;
}
