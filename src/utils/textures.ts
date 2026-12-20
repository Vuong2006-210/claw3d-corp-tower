import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

export interface OfficeTextures {
  woodFloor: THREE.CanvasTexture;
  carpetFloor: THREE.CanvasTexture;
  tileFloor: THREE.CanvasTexture;
  deckFloor: THREE.CanvasTexture;
  techFloor: THREE.CanvasTexture;
  corridorFloor: THREE.CanvasTexture;
  whiteboard: THREE.CanvasTexture;
  revenueTV: THREE.CanvasTexture;
  monitorCode: THREE.CanvasTexture;
  monitorDash: THREE.CanvasTexture;
  buildingDay: THREE.CanvasTexture;
  buildingNight: THREE.CanvasTexture;
  asphaltRoad: THREE.CanvasTexture;
  sidewalkTile: THREE.CanvasTexture;
  meetingScreen: THREE.CanvasTexture;
  moodboard: THREE.CanvasTexture;
  lightOakFloor: THREE.CanvasTexture;
  marbleFloor: THREE.CanvasTexture;
  modernCarpetFloor: THREE.CanvasTexture;
  techGridFloor: THREE.CanvasTexture;
  darkWoodFloor: THREE.CanvasTexture;
  nocScreenTex: THREE.CanvasTexture;
  aiLabBoardTex: THREE.CanvasTexture;
  studioBackdropTex: THREE.CanvasTexture;
  boardroomKpiTex: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  campusMapTex: THREE.CanvasTexture;
  busRouteTex: THREE.CanvasTexture;
}

let cachedTextures: OfficeTextures | null = null;

export function getOfficeTextures(): OfficeTextures {
  if (cachedTextures) return cachedTextures;

  // 1. Warm Oak Wood Floor
  const [wc, wctx] = makeCanvas(256, 256);
  wctx.fillStyle = '#c9a67d';
  wctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    wctx.fillStyle = row % 2 === 0 ? '#cfa982' : '#be966c';
    wctx.fillRect(0, y, 256, 30);
    wctx.fillStyle = 'rgba(92, 61, 35, 0.16)';
    wctx.fillRect(0, y + 30, 256, 2);
    const seam = ((row * 97) % 200) + 20;
    wctx.fillRect(seam, y, 2, 32);
    // subtle wood grain
    wctx.strokeStyle = 'rgba(110, 72, 38, 0.09)';
    wctx.beginPath();
    wctx.moveTo(0, y + 10);
    wctx.bezierCurveTo(85, y + 6, 170, y + 16, 256, y + 11);
    wctx.stroke();
  }
  const woodFloor = finalizeTexture(wc, 6, 6);

  // 2. Modern Carpet Tile
  const [cc, cctx] = makeCanvas(256, 256);
  cctx.fillStyle = '#475569';
  cctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      cctx.fillStyle = (x + y) % 128 === 0 ? '#4e5d73' : '#435166';
      cctx.fillRect(x + 1, y + 1, 62, 62);
    }
  }
  for (let i = 0; i < 900; i++) {
    cctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    cctx.fillRect((i * 47) % 256, (i * 83) % 256, 2, 2);
  }
  const carpetFloor = finalizeTexture(cc, 5, 5);

  // 3. Clean Porcelain Tile (Sales & Warehouse)
  const [tc, tctx] = makeCanvas(256, 256);
  tctx.fillStyle = '#e2e8f0';
  tctx.fillRect(0, 0, 256, 256);
  tctx.strokeStyle = '#cbd5e1';
  tctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    tctx.beginPath();
    tctx.moveTo(i, 0);
    tctx.lineTo(i, 256);
    tctx.stroke();
    tctx.beginPath();
    tctx.moveTo(0, i);
    tctx.lineTo(256, i);
    tctx.stroke();
  }
  const tileFloor = finalizeTexture(tc, 6, 6);

  // 4. Sky Garden Timber Deck
  const [dc, dctx] = makeCanvas(256, 256);
  dctx.fillStyle = '#9a5b32';
  dctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    dctx.fillStyle = i % 2 === 0 ? '#a4643a' : '#8e512b';
    dctx.fillRect(0, i * 32, 256, 28);
    dctx.fillStyle = '#451a03';
    dctx.fillRect(0, i * 32 + 28, 256, 4);
  }
  const deckFloor = finalizeTexture(dc, 5, 6);

  // 5. Tech Hub Raised Access Floor
  const [tec, tectx] = makeCanvas(256, 256);
  tectx.fillStyle = '#1e293b';
  tectx.fillRect(0, 0, 256, 256);
  tectx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  tectx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    tectx.beginPath();
    tectx.moveTo(i, 0);
    tectx.lineTo(i, 256);
    tectx.stroke();
    tectx.beginPath();
    tectx.moveTo(0, i);
    tectx.lineTo(256, i);
    tectx.stroke();
  }
  const techFloor = finalizeTexture(tec, 6, 6);

  // 6. Marble Corridor Floor
  const [corc, corctx] = makeCanvas(256, 256);
  corctx.fillStyle = '#cbd5e1';
  corctx.fillRect(0, 0, 256, 256);
  corctx.strokeStyle = '#94a3b8';
  corctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 128) {
    corctx.beginPath();
    corctx.moveTo(i, 0);
    corctx.lineTo(i, 256);
    corctx.stroke();
    corctx.beginPath();
    corctx.moveTo(0, i);
    corctx.lineTo(256, i);
    corctx.stroke();
  }
  const corridorFloor = finalizeTexture(corc, 14, 2);

  // 7. Whiteboard with Sticky Notes & Kanban
  const [wbc, wbctx] = makeCanvas(512, 256);
  wbctx.fillStyle = '#f8fafc';
  wbctx.fillRect(0, 0, 512, 256);
  wbctx.fillStyle = '#0f172a';
  wbctx.font = 'bold 20px sans-serif';
  wbctx.fillText('CLAW3D SPRINT & OKR BOARD', 24, 34);
  wbctx.strokeStyle = '#cbd5e1';
  wbctx.lineWidth = 2;
  for (let col = 1; col < 4; col++) {
    wbctx.beginPath();
    wbctx.moveTo(col * 128, 48);
    wbctx.lineTo(col * 128, 240);
    wbctx.stroke();
  }
  const noteColors = ['#fde047', '#f472b6', '#60a5fa', '#4ade80', '#fb923c', '#c084fc'];
  for (let i = 0; i < 14; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    wbctx.fillStyle = noteColors[i % noteColors.length];
    wbctx.fillRect(16 + col * 128 + (row % 2) * 8, 62 + row * 48, 88, 36);
    wbctx.fillStyle = 'rgba(15,23,42,0.45)';
    wbctx.fillRect(24 + col * 128 + (row % 2) * 8, 74 + row * 48, 60, 4);
    wbctx.fillRect(24 + col * 128 + (row % 2) * 8, 84 + row * 48, 42, 4);
  }
  const whiteboard = finalizeTexture(wbc, 1, 1);

  // 8. Realtime Revenue TV Screen
  const [tvc, tvctx] = makeCanvas(512, 256);
  tvctx.fillStyle = '#090d16';
  tvctx.fillRect(0, 0, 512, 256);
  tvctx.fillStyle = '#10b981';
  tvctx.font = 'bold 22px sans-serif';
  tvctx.fillText('ENTERPRISE LIVE REVENUE +24.8%', 22, 36);
  tvctx.fillStyle = '#94a3b8';
  tvctx.font = '14px monospace';
  tvctx.fillText('CLAW3D 4 FLOORS · 15 DEPTS · 60/60 ACTIVE AGENTS', 22, 60);
  const bars = [70, 95, 88, 120, 138, 155, 178, 195];
  bars.forEach((bh, idx) => {
    tvctx.fillStyle = idx > 5 ? '#34d399' : '#0ea5e9';
    tvctx.fillRect(28 + idx * 58, 232 - bh * 0.75, 38, bh * 0.75);
  });
  tvctx.strokeStyle = '#fbbf24';
  tvctx.lineWidth = 4;
  tvctx.beginPath();
  bars.forEach((bh, idx) => {
    const px = 47 + idx * 58;
    const py = 225 - bh * 0.78;
    if (idx === 0) tvctx.moveTo(px, py);
    else tvctx.lineTo(px, py);
  });
  tvctx.stroke();
  const revenueTV = finalizeTexture(tvc, 1, 1);

  // 9. Monitor Code Screen
  const [mc, mctx] = makeCanvas(256, 160);
  mctx.fillStyle = '#0f172a';
  mctx.fillRect(0, 0, 256, 160);
  mctx.fillStyle = '#1e293b';
  mctx.fillRect(0, 0, 48, 160);
  const lineColors = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6'];
  for (let i = 0; i < 12; i++) {
    mctx.fillStyle = lineColors[i % lineColors.length];
    const indent = (i % 3) * 14;
    mctx.fillRect(58 + indent, 14 + i * 11, 55 + ((i * 37) % 100), 5);
  }
  const monitorCode = finalizeTexture(mc, 1, 1);

  // 10. Monitor Dashboard Screen
  const [mdc, mdctx] = makeCanvas(256, 160);
  mdctx.fillStyle = '#0b1120';
  mdctx.fillRect(0, 0, 256, 160);
  mdctx.fillStyle = '#1e293b';
  mdctx.fillRect(10, 10, 112, 60);
  mdctx.fillRect(132, 10, 114, 60);
  mdctx.fillRect(10, 80, 236, 70);
  mdctx.fillStyle = '#38bdf8';
  mdctx.fillRect(20, 40, 80, 16);
  mdctx.fillStyle = '#10b981';
  mdctx.fillRect(142, 40, 86, 16);
  for (let i = 0; i < 6; i++) {
    mdctx.fillStyle = i % 2 === 0 ? '#06b6d4' : '#8b5cf6';
    mdctx.fillRect(24 + i * 35, 140 - (20 + (i * 9) % 45), 22, 20 + (i * 9) % 45);
  }
  const monitorDash = finalizeTexture(mdc, 1, 1);

  // 11. Photorealistic Architectural Curtain-Wall Skyscraper Facade (Day & Warm Night)
  const makeBuildingTex = (isNight: boolean) => {
    const [bc, bctx] = makeCanvas(256, 512);
    // Dark charcoal steel spandrel & structural frame
    bctx.fillStyle = isNight ? '#0d131c' : '#262d36';
    bctx.fillRect(0, 0, 256, 512);

    const nightWindowColors = ['#fde68a', '#fef3c7', '#cbd5e1', '#bae6fd', '#fcd34d', '#e2e8f0'];
    const dayWindowColors = ['#6b7f94', '#7d93a8', '#5c7085', '#8fa5b8', '#4f6275', '#9ab0c2'];

    // Crisp multi-story architectural glass grid
    for (let y = 6; y < 506; y += 20) {
      // Horizontal floor slab spandrel band
      bctx.fillStyle = isNight ? '#111827' : '#2d3540';
      bctx.fillRect(0, y + 14, 256, 6);

      for (let x = 6; x < 250; x += 20) {
        const hash = (x * 17 + y * 13) % 97;
        const lit = hash % 11 > 2;
        if (isNight) {
          bctx.fillStyle = lit ? nightWindowColors[hash % nightWindowColors.length] : '#17202c';
        } else {
          // Subtle sky reflection gradient per glass pane
          const paneCol = dayWindowColors[hash % dayWindowColors.length];
          bctx.fillStyle = paneCol;
        }
        bctx.fillRect(x, y, 16, 13);

        // Subtle daytime sky reflection diagonal highlight + interior blind variation
        if (!isNight) {
          bctx.fillStyle = hash % 3 === 0 ? 'rgba(226, 238, 248, 0.24)' : 'rgba(15, 23, 42, 0.16)';
          bctx.fillRect(x, y, 16, 5);
          if (hash % 7 === 0) {
            bctx.fillStyle = 'rgba(255, 237, 213, 0.22)';
            bctx.fillRect(x + 2, y + 5, 12, 7);
          }
        }
      }
    }
    // Crisp dark architectural vertical mullions
    bctx.fillStyle = isNight ? 'rgba(15,23,42,0.75)' : 'rgba(24, 30, 38, 0.72)';
    for (let x = 0; x < 256; x += 20) bctx.fillRect(x, 0, 4, 512);
    return finalizeTexture(bc, 1, 1);
  };

  // 12. Realistic Urban Matte Charcoal Asphalt Road with Crisp White Lane Dashes
  const [rc, rctx] = makeCanvas(256, 128);
  rctx.fillStyle = '#444a53';
  rctx.fillRect(0, 0, 256, 128);
  // Realistic subtle asphalt aggregate texture
  for (let i = 0; i < 950; i++) {
    rctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.065)';
    rctx.fillRect((i * 37) % 256, (i * 59) % 128, 3, 2);
  }
  // Light curb edge lines
  rctx.fillStyle = 'rgba(226,232,240,0.65)';
  rctx.fillRect(0, 5, 256, 3);
  rctx.fillRect(0, 120, 256, 3);
  // Crisp white urban center dashed lane dividers
  rctx.fillStyle = '#e5e7eb';
  rctx.fillRect(20, 61, 78, 5);
  rctx.fillRect(148, 61, 78, 5);
  const asphaltRoad = finalizeTexture(rc, 26, 1);

  // 13. Clean Light Warm-Grey Architectural Granite Plaza Pavers
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#b4bcc6';
  sctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      sctx.fillStyle = (x + y) % 128 === 0 ? '#dce0e5' : '#d2d7dd';
      sctx.fillRect(x + 1.5, y + 1.5, 61, 61);
      // Subtle stone grain
      sctx.fillStyle = 'rgba(255,255,255,0.12)';
      sctx.fillRect(x + 4, y + 4, 56, 2);
    }
  }
  const sidewalkTile = finalizeTexture(sc, 20, 14);

  // 14. Colorful Conference Room Presentation Screen
  const [psc, psctx] = makeCanvas(512, 256);
  const pGrad = psctx.createLinearGradient(0, 0, 512, 256);
  pGrad.addColorStop(0, '#0f172a');
  pGrad.addColorStop(1, '#1e1b4b');
  psctx.fillStyle = pGrad;
  psctx.fillRect(0, 0, 512, 256);
  psctx.fillStyle = '#38bdf8';
  psctx.font = 'bold 20px sans-serif';
  psctx.fillText('Q4 ENTERPRISE GROWTH & AI ROADMAP', 24, 34);
  const slices = [
    { a: 0, b: 2.3, c: '#10b981' },
    { a: 2.3, b: 4.1, c: '#3b82f6' },
    { a: 4.1, b: 5.4, c: '#ec4899' },
    { a: 5.4, b: Math.PI * 2, c: '#f59e0b' },
  ];
  slices.forEach((sl) => {
    psctx.beginPath();
    psctx.moveTo(110, 148);
    psctx.arc(110, 148, 66, sl.a, sl.b);
    psctx.closePath();
    psctx.fillStyle = sl.c;
    psctx.fill();
  });
  psctx.beginPath();
  psctx.arc(110, 148, 30, 0, Math.PI * 2);
  psctx.fillStyle = '#0f172a';
  psctx.fill();
  const mbColors = ['#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#f97316'];
  [75, 110, 95, 142, 165, 190].forEach((val, idx) => {
    psctx.fillStyle = mbColors[idx];
    psctx.fillRect(225 + idx * 44, 224 - val * 0.72, 28, val * 0.72);
  });
  const meetingScreen = finalizeTexture(psc, 1, 1);

  // 15. Creative Marketing Moodboard
  const [mbc, mbctx] = makeCanvas(512, 256);
  mbctx.fillStyle = '#1e293b';
  mbctx.fillRect(0, 0, 512, 256);
  mbctx.fillStyle = '#f43f5e';
  mbctx.font = 'bold 18px sans-serif';
  mbctx.fillText('CREATIVE STUDIO MOODBOARD & BRAND KIT', 20, 30);
  const swatches = ['#ec4899', '#f43f5e', '#f59e0b', '#06b6d4', '#10b981', '#8b5cf6', '#3b82f6', '#f97316'];
  swatches.forEach((col, i) => {
    const colX = 20 + (i % 4) * 118;
    const rowY = 48 + Math.floor(i / 4) * 98;
    mbctx.fillStyle = col;
    mbctx.fillRect(colX, rowY, 102, 78);
    mbctx.fillStyle = 'rgba(255,255,255,0.85)';
    mbctx.fillRect(colX + 8, rowY + 54, 62, 8);
    mbctx.fillStyle = 'rgba(15,23,42,0.4)';
    mbctx.fillRect(colX + 8, rowY + 12, 40, 26);
  });
  const moodboard = finalizeTexture(mbc, 1, 1);

  // 16. Bright Scandinavian Light Oak Floor (Floor 2 Academy & Floor 4 VIP)
  const [loc, loctx] = makeCanvas(256, 256);
  loctx.fillStyle = '#e5cfa8';
  loctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    loctx.fillStyle = row % 2 === 0 ? '#ebd6b3' : '#dec49a';
    loctx.fillRect(0, y, 256, 30);
    loctx.fillStyle = 'rgba(130, 95, 58, 0.14)';
    loctx.fillRect(0, y + 30, 256, 2);
    loctx.fillRect(((row * 83) % 210) + 22, y, 2, 32);
    loctx.strokeStyle = 'rgba(160, 120, 75, 0.1)';
    loctx.beginPath();
    loctx.moveTo(0, y + 14);
    loctx.bezierCurveTo(90, y + 8, 170, y + 20, 256, y + 13);
    loctx.stroke();
  }
  const lightOakFloor = finalizeTexture(loc, 7, 9);

  // 17. Luxury White-Cream Veined Marble Floor (Floor 4 Boardroom & Sky Bar)
  const [mrc, mrctx] = makeCanvas(256, 256);
  mrctx.fillStyle = '#edf2f7';
  mrctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 128) {
    for (let x = 0; x < 256; x += 128) {
      mrctx.fillStyle = (x + y) % 256 === 0 ? '#f1f5f9' : '#e8eef5';
      mrctx.fillRect(x + 1, y + 1, 126, 126);
    }
  }
  mrctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  mrctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    mrctx.beginPath();
    mrctx.moveTo((i * 41) % 256, 0);
    mrctx.bezierCurveTo((i * 73) % 256, 88, (i * 29 + 110) % 256, 168, (i * 53 + 40) % 256, 256);
    mrctx.stroke();
  }
  mrctx.strokeStyle = 'rgba(217, 175, 92, 0.16)';
  mrctx.lineWidth = 1.5;
  mrctx.beginPath();
  mrctx.moveTo(18, 0);
  mrctx.bezierCurveTo(95, 95, 165, 165, 240, 256);
  mrctx.stroke();
  const marbleFloor = finalizeTexture(mrc, 6, 8);

  // 18. Modern Geometric Office Carpet Tile (Light Slate Weave)
  const [mcc, mcctx] = makeCanvas(256, 256);
  mcctx.fillStyle = '#5b6b82';
  mcctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      mcctx.fillStyle = (x + y) % 128 === 0 ? '#64748b' : '#55657c';
      mcctx.fillRect(x + 1, y + 1, 62, 62);
      mcctx.strokeStyle = 'rgba(255,255,255,0.06)';
      mcctx.strokeRect(x + 4, y + 4, 56, 56);
    }
  }
  const modernCarpetFloor = finalizeTexture(mcc, 6, 7);

  // 19. Illuminated Tech Grid Raised Floor (Floor 2 AI Lab & Floor 3 Cloud NOC)
  const [tgc, tgctx] = makeCanvas(256, 256);
  tgctx.fillStyle = '#26354d';
  tgctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      tgctx.fillStyle = (x + y) % 128 === 0 ? '#2c3d57' : '#24334a';
      tgctx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  tgctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
  tgctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    tgctx.beginPath();
    tgctx.moveTo(i, 0);
    tgctx.lineTo(i, 256);
    tgctx.stroke();
    tgctx.beginPath();
    tgctx.moveTo(0, i);
    tgctx.lineTo(256, i);
    tgctx.stroke();
  }
  tgctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
  for (let y = 0; y <= 256; y += 64) {
    for (let x = 0; x <= 256; x += 64) {
      tgctx.fillRect(x - 2, y - 2, 4, 4);
    }
  }
  const techGridFloor = finalizeTexture(tgc, 7, 9);

  // 20. Rich Walnut Dark Wood Floor (Floor 3 Media Hub)
  const [dwc, dwctx] = makeCanvas(256, 256);
  dwctx.fillStyle = '#6b472d';
  dwctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    dwctx.fillStyle = row % 2 === 0 ? '#744e32' : '#634128';
    dwctx.fillRect(0, y, 256, 30);
    dwctx.fillStyle = 'rgba(30, 15, 5, 0.25)';
    dwctx.fillRect(0, y + 30, 256, 2);
    dwctx.fillRect(((row * 67) % 200) + 25, y, 2, 32);
  }
  const darkWoodFloor = finalizeTexture(dwc, 7, 9);

  // 21. Floor 3 NOC Curved Telemetry Video Wall Texture
  const [nocc, nocctx] = makeCanvas(512, 256);
  nocctx.fillStyle = '#070d1f';
  nocctx.fillRect(0, 0, 512, 256);
  nocctx.strokeStyle = '#1e3a8a';
  nocctx.lineWidth = 2;
  nocctx.strokeRect(8, 8, 496, 240);
  nocctx.fillStyle = '#38bdf8';
  nocctx.font = 'bold 18px monospace';
  nocctx.fillText('CLAW3D GLOBAL CLOUD NOC 24/7 · UPTIME 99.995%', 20, 34);
  // Left Network Map Nodes
  const netPts: [number, number][] = [
    [60, 110],
    [130, 80],
    [195, 130],
    [115, 175],
    [220, 185],
  ];
  nocctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  for (let i = 0; i < netPts.length; i++) {
    for (let j = i + 1; j < netPts.length; j++) {
      nocctx.beginPath();
      nocctx.moveTo(netPts[i][0], netPts[i][1]);
      nocctx.lineTo(netPts[j][0], netPts[j][1]);
      nocctx.stroke();
    }
  }
  netPts.forEach(([nx, ny], idx) => {
    nocctx.fillStyle = idx === 2 ? '#34d399' : '#38bdf8';
    nocctx.beginPath();
    nocctx.arc(nx, ny, 7, 0, Math.PI * 2);
    nocctx.fill();
  });
  // Right Realtime CPU / RAM / GPU Bars
  const metrics = [
    { lbl: 'CPU CLUSTER', val: 0.42, col: '#38bdf8' },
    { lbl: 'RAM FABRIC', val: 0.58, col: '#818cf8' },
    { lbl: 'AI GPU NODES', val: 0.76, col: '#34d399' },
    { lbl: 'NET THROUGHPUT', val: 0.64, col: '#f59e0b' },
  ];
  metrics.forEach((m, idx) => {
    const yy = 68 + idx * 42;
    nocctx.fillStyle = '#cbd5e1';
    nocctx.font = 'bold 12px monospace';
    nocctx.fillText(`${m.lbl} ${Math.round(m.val * 100)}%`, 268, yy);
    nocctx.fillStyle = '#1e293b';
    nocctx.fillRect(268, yy + 7, 215, 14);
    nocctx.fillStyle = m.col;
    nocctx.fillRect(268, yy + 7, Math.round(215 * m.val), 14);
  });
  const nocScreenTex = finalizeTexture(nocc, 1, 1);

  // 22. Floor 2 AI Lab Glass Whiteboard Architecture Diagram
  const [aic, aictx] = makeCanvas(512, 256);
  aictx.fillStyle = 'rgba(241, 245, 249, 0.94)';
  aictx.fillRect(0, 0, 512, 256);
  aictx.fillStyle = '#0f172a';
  aictx.font = 'bold 18px sans-serif';
  aictx.fillText('AI R&D LAB — 40-AGENT NEURAL ARCHITECTURE', 20, 32);
  const boxes = [
    { x: 24, y: 66, w: 120, h: 52, c: '#0ea5e9', t: 'OBSERVE' },
    { x: 190, y: 66, w: 120, h: 52, c: '#6366f1', t: 'LLM REASON' },
    { x: 356, y: 66, w: 130, h: 52, c: '#10b981', t: '3D EXECUTE' },
    { x: 108, y: 160, w: 135, h: 52, c: '#f59e0b', t: 'MEMORY GRAPH' },
    { x: 288, y: 160, w: 150, h: 52, c: '#ec4899', t: 'HANDOFF BUS' },
  ];
  aictx.strokeStyle = '#334155';
  aictx.lineWidth = 3;
  aictx.beginPath();
  aictx.moveTo(144, 92);
  aictx.lineTo(190, 92);
  aictx.moveTo(310, 92);
  aictx.lineTo(356, 92);
  aictx.moveTo(250, 118);
  aictx.lineTo(180, 160);
  aictx.moveTo(250, 118);
  aictx.lineTo(355, 160);
  aictx.stroke();
  boxes.forEach((b) => {
    aictx.fillStyle = b.c;
    aictx.fillRect(b.x, b.y, b.w, b.h);
    aictx.fillStyle = '#ffffff';
    aictx.font = 'bold 14px sans-serif';
    aictx.fillText(b.t, b.x + 12, b.y + 32);
  });
  const aiLabBoardTex = finalizeTexture(aic, 1, 1);

  // 23. Floor 3 Virtual Production LED Studio Backdrop
  const [stc, stctx] = makeCanvas(512, 256);
  const stGrad = stctx.createLinearGradient(0, 0, 512, 256);
  stGrad.addColorStop(0, '#312e81');
  stGrad.addColorStop(0.5, '#be185d');
  stGrad.addColorStop(1, '#0284c7');
  stctx.fillStyle = stGrad;
  stctx.fillRect(0, 0, 512, 256);
  stctx.fillStyle = 'rgba(255,255,255,0.14)';
  stctx.beginPath();
  stctx.arc(256, 128, 92, 0, Math.PI * 2);
  stctx.fill();
  stctx.fillStyle = '#ffffff';
  stctx.font = '900 34px sans-serif';
  stctx.textAlign = 'center';
  stctx.fillText('CLAW3D LIVE STUDIO', 256, 124);
  stctx.fillStyle = '#fef08a';
  stctx.font = 'bold 18px sans-serif';
  stctx.fillText('● ON AIR · @nocvuong06 · 4K STREAM', 256, 162);
  const studioBackdropTex = finalizeTexture(stc, 1, 1);

  // 24. Floor 4 Boardroom Executive Shareholder KPI Screen
  const [bkc, bkctx] = makeCanvas(512, 256);
  const bkGrad = bkctx.createLinearGradient(0, 0, 512, 256);
  bkGrad.addColorStop(0, '#0c1222');
  bkGrad.addColorStop(1, '#1e1b2e');
  bkctx.fillStyle = bkGrad;
  bkctx.fillRect(0, 0, 512, 256);
  bkctx.strokeStyle = '#f59e0b';
  bkctx.lineWidth = 4;
  bkctx.strokeRect(8, 8, 496, 240);
  bkctx.fillStyle = '#fbbf24';
  bkctx.font = 'bold 20px sans-serif';
  bkctx.fillText('BOARD OF DIRECTORS · EXECUTIVE KPI 2026', 24, 40);
  bkctx.fillStyle = '#f8fafc';
  bkctx.font = 'bold 15px monospace';
  bkctx.fillText('ARR GROWTH: +240% YoY   |   VALUATION: SERIES A', 24, 70);
  const kpiBars = [62, 84, 112, 138, 165, 194, 215];
  kpiBars.forEach((v, i) => {
    bkctx.fillStyle = i >= 5 ? '#fbbf24' : '#38bdf8';
    bkctx.fillRect(36 + i * 64, 230 - v * 0.65, 36, v * 0.65);
  });
  const boardroomKpiTex = finalizeTexture(bkc, 1, 1);

  // 25. Seamless Shimmering Water Ripple Texture (animated via offset in useFrame)
  const [watc, watctx] = makeCanvas(256, 256);
  watctx.fillStyle = '#0ea5e9';
  watctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    watctx.strokeStyle = y % 32 === 0 ? 'rgba(186, 230, 253, 0.34)' : 'rgba(3, 105, 161, 0.28)';
    watctx.lineWidth = 3;
    watctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 4 + y * 0.15) * 4.5;
      if (x === 0) watctx.moveTo(x, wy);
      else watctx.lineTo(x, wy);
    }
    watctx.stroke();
  }
  for (let i = 0; i < 60; i++) {
    watctx.fillStyle = 'rgba(224, 242, 254, 0.22)';
    watctx.fillRect((i * 53) % 248, (i * 71) % 248, 12, 2);
  }
  const waterRipple = finalizeTexture(watc, 4, 4);

  // 26. Campus Wayfinding Directory Map Kiosk
  const [cmc, cmctx] = makeCanvas(512, 320);
  cmctx.fillStyle = '#0b1120';
  cmctx.fillRect(0, 0, 512, 320);
  cmctx.strokeStyle = '#38bdf8';
  cmctx.lineWidth = 6;
  cmctx.strokeRect(8, 8, 496, 304);
  cmctx.fillStyle = '#38bdf8';
  cmctx.font = 'bold 26px sans-serif';
  cmctx.fillText('CLAW3D CORP · CAMPUS MAP', 26, 46);
  cmctx.fillStyle = '#94a3b8';
  cmctx.font = '600 15px sans-serif';
  cmctx.fillText('YOU ARE HERE · SOUTH GRAND PLAZA', 26, 72);
  const mapZones = [
    ['🏢 HQ TOWER (4F · 60 AI)', '#06b6d4', 26, 100, 220, 48],
    ['🌿 ZEN POND & ARBORETUM', '#10b981', 266, 100, 220, 48],
    ['🏀 SPORTS & TENNIS PARK', '#f59e0b', 26, 162, 220, 48],
    ['🎭 AMPHITHEATER PLAZA', '#a855f7', 266, 162, 220, 48],
    ['⛵ ECO LAKE & SKYBRIDGE', '#38bdf8', 26, 224, 220, 48],
    ['⚡ EV HUB & DRONE PORT', '#ec4899', 266, 224, 220, 48],
  ] as const;
  for (const [label, col, x, y, w, h] of mapZones) {
    cmctx.fillStyle = '#13203a';
    cmctx.fillRect(x, y, w, h);
    cmctx.fillStyle = col;
    cmctx.fillRect(x, y, 6, h);
    cmctx.fillStyle = '#f8fafc';
    cmctx.font = 'bold 13px sans-serif';
    cmctx.fillText(label, x + 14, y + 29);
  }
  const campusMapTex = finalizeTexture(cmc, 1, 1);

  // 27. Smart Bus Shelter Live Route Display
  const [brc, brctx] = makeCanvas(512, 160);
  brctx.fillStyle = '#090f1d';
  brctx.fillRect(0, 0, 512, 160);
  brctx.strokeStyle = '#0ea5e9';
  brctx.lineWidth = 4;
  brctx.strokeRect(4, 4, 504, 152);
  brctx.fillStyle = '#38bdf8';
  brctx.font = 'bold 22px monospace';
  brctx.fillText('SMART TRANSIT · CLAW3D CENTRAL', 20, 38);
  brctx.fillStyle = '#34d399';
  brctx.font = 'bold 20px monospace';
  brctx.fillText('BUS 01  TECH PARK EXPRESS   2 MIN', 20, 82);
  brctx.fillStyle = '#fbbf24';
  brctx.font = 'bold 20px monospace';
  brctx.fillText('SKY 02  AIRPORT MONORAIL    5 MIN', 20, 124);
  const busRouteTex = finalizeTexture(brc, 1, 1);

  cachedTextures = {
    woodFloor,
    carpetFloor,
    tileFloor,
    deckFloor,
    techFloor,
    corridorFloor,
    whiteboard,
    revenueTV,
    monitorCode,
    monitorDash,
    buildingDay: makeBuildingTex(false),
    buildingNight: makeBuildingTex(true),
    asphaltRoad,
    sidewalkTile,
    meetingScreen,
    moodboard,
    lightOakFloor,
    marbleFloor,
    modernCarpetFloor,
    techGridFloor,
    darkWoodFloor,
    nocScreenTex,
    aiLabBoardTex,
    studioBackdropTex,
    boardroomKpiTex,
    waterRipple,
    campusMapTex,
    busRouteTex,
  };

  return cachedTextures;
}
