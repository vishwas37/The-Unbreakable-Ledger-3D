import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Seeded PRNG so procedural surface textures stay deterministic */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ProceduralTextures {
  wetRoadMap: THREE.CanvasTexture;
  wetRoadRoughness: THREE.CanvasTexture;
  wetRoadBump: THREE.CanvasTexture;
  blueTinMap: THREE.CanvasTexture;
  blueTinBump: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  mudTrackMap: THREE.CanvasTexture;
  chainLinkMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  signageNode412Map: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const rng = mulberry32(41209);

  // 1. Wet Granite / Asphalt Boulevard (albedo + puddle roughness + bump)
  const [roadC, rCtx] = createCanvas(512, 512);
  const [roughC, rgCtx] = createCanvas(512, 512);
  const [bumpC, bCtx] = createCanvas(512, 512);

  rCtx.fillStyle = '#0e131b';
  rCtx.fillRect(0, 0, 512, 512);
  rgCtx.fillStyle = '#8c8c8c'; // damp night asphalt base roughness ~0.55
  rgCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Fine granite grain aggregate
  for (let i = 0; i < 6500; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const sz = 1 + rng() * 1.8;
    const v = 10 + Math.floor(rng() * 16);
    rCtx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    rCtx.fillRect(x, y, sz, sz);

    const bv = 112 + Math.floor(rng() * 34);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, sz, sz);
  }

  // Broad subtle damp streaks instead of harsh round puddle rings
  for (let p = 0; p < 14; p++) {
    const px = rng() * 512;
    const py = rng() * 512;
    const rad = 70 + rng() * 110;
    const grad = rgCtx.createRadialGradient(px, py, rad * 0.05, px, py, rad);
    grad.addColorStop(0, 'rgba(65,65,65,0.62)');
    grad.addColorStop(0.55, 'rgba(110,110,110,0.28)');
    grad.addColorStop(1, 'rgba(140,140,140,0)');
    rgCtx.fillStyle = grad;
    rgCtx.beginPath();
    rgCtx.arc(px, py, rad, 0, Math.PI * 2);
    rgCtx.fill();

    const aGrad = rCtx.createRadialGradient(px, py, rad * 0.05, px, py, rad);
    aGrad.addColorStop(0, 'rgba(4,7,12,0.34)');
    aGrad.addColorStop(1, 'rgba(4,7,12,0)');
    rCtx.fillStyle = aGrad;
    rCtx.beginPath();
    rCtx.arc(px, py, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle paving expansion joints
  rCtx.strokeStyle = 'rgba(4, 7, 12, 0.42)';
  rCtx.lineWidth = 1.5;
  bCtx.strokeStyle = '#565656';
  bCtx.lineWidth = 1.5;
  for (let g = 0; g < 512; g += 128) {
    rCtx.beginPath();
    rCtx.moveTo(g, 0);
    rCtx.lineTo(g, 512);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, g);
    rCtx.lineTo(512, g);
    rCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(g, 0);
    bCtx.lineTo(g, 512);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, g);
    bCtx.lineTo(512, g);
    bCtx.stroke();
  }

  const wetRoadMap = finalizeTexture(roadC, aniso, true, 12, 12);
  const wetRoadRoughness = finalizeTexture(roughC, aniso, false, 12, 12);
  const wetRoadBump = finalizeTexture(bumpC, aniso, false, 12, 12);

  // 2. Corrugated Blue Municipal Tin Hoarding
  const [tinC, tCtx] = createCanvas(512, 256);
  const [tinB, tbCtx] = createCanvas(512, 256);
  for (let x = 0; x < 512; x++) {
    const wave = Math.sin((x / 512) * Math.PI * 2 * 22);
    const shade = 0.78 + wave * 0.22;
    const r = Math.round(28 * shade);
    const g = Math.round(78 * shade);
    const b = Math.round(168 * shade);
    tCtx.fillStyle = `rgb(${r},${g},${b})`;
    tCtx.fillRect(x, 0, 1, 256);

    const bv = Math.round(128 + wave * 110);
    tbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    tbCtx.fillRect(x, 0, 1, 256);
  }
  // Rain grime & subtle rust along bottom edge
  const rustGrad = tCtx.createLinearGradient(0, 195, 0, 256);
  rustGrad.addColorStop(0, 'rgba(30,22,18,0)');
  rustGrad.addColorStop(1, 'rgba(58,34,22,0.58)');
  tCtx.fillStyle = rustGrad;
  tCtx.fillRect(0, 195, 512, 61);

  // Subtle horizontal yellow-black municipal caution stripe near bottom
  tCtx.save();
  tCtx.beginPath();
  tCtx.rect(0, 186, 512, 18);
  tCtx.clip();
  tCtx.fillStyle = '#d99b1e';
  tCtx.fillRect(0, 186, 512, 18);
  tCtx.fillStyle = '#18202c';
  for (let sx = -32; sx < 544; sx += 28) {
    tCtx.beginPath();
    tCtx.moveTo(sx, 204);
    tCtx.lineTo(sx + 14, 186);
    tCtx.lineTo(sx + 26, 186);
    tCtx.lineTo(sx + 12, 204);
    tCtx.closePath();
    tCtx.fill();
  }
  tCtx.restore();

  // Rivets & subtle top framing bar
  tCtx.fillStyle = 'rgba(203,213,225,0.45)';
  tCtx.fillRect(0, 0, 512, 10);
  tCtx.fillStyle = 'rgba(15,23,42,0.55)';
  tCtx.fillRect(0, 10, 512, 4);

  const blueTinMap = finalizeTexture(tinC, aniso, true, 3, 1);
  const blueTinBump = finalizeTexture(tinB, aniso, false, 3, 1);

  // 3. Weather-stained Concrete for Plot 9-E Bunker & Barriers
  const [concC, cCtx] = createCanvas(256, 256);
  const [concB, cbCtx] = createCanvas(256, 256);
  cCtx.fillStyle = '#47505c';
  cCtx.fillRect(0, 0, 256, 256);
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const v = 56 + Math.floor(rng() * 34);
    cCtx.fillStyle = `rgb(${v},${v + 4},${v + 8})`;
    cCtx.fillRect(x, y, 2, 2);
    const bv = 95 + Math.floor(rng() * 64);
    cbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    cbCtx.fillRect(x, y, 2, 2);
  }
  // Vertical monsoon streak stains
  for (let s = 0; s < 22; s++) {
    const sx = rng() * 256;
    const sg = cCtx.createLinearGradient(sx, 0, sx, 160 + rng() * 96);
    sg.addColorStop(0, 'rgba(20,26,33,0.42)');
    sg.addColorStop(1, 'rgba(20,26,33,0)');
    cCtx.fillStyle = sg;
    cCtx.fillRect(sx, 0, 3 + rng() * 6, 256);
  }
  const concreteMap = finalizeTexture(concC, aniso, true, 2, 1);
  const concreteBump = finalizeTexture(concB, aniso, false, 2, 1);

  // 4. Wet Red-Mud North Track (Bengaluru Harohalli-Bidadi soil)
  const [mudC, mCtx] = createCanvas(256, 256);
  mCtx.fillStyle = '#4a2920';
  mCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 52 + Math.floor(rng() * 36);
    const g = 28 + Math.floor(rng() * 22);
    const b = 22 + Math.floor(rng() * 18);
    mCtx.fillStyle = `rgb(${r},${g},${b})`;
    mCtx.fillRect(x, y, 3, 2);
  }
  // Subtle wheel ruts
  mCtx.fillStyle = 'rgba(24,14,12,0.35)';
  mCtx.fillRect(46, 0, 34, 256);
  mCtx.fillRect(176, 0, 34, 256);
  const mudTrackMap = finalizeTexture(mudC, aniso, true, 1, 5);

  // 5. Chain-link wire fence alpha texture
  const [clC, clCtx] = createCanvas(128, 128);
  clCtx.clearRect(0, 0, 128, 128);
  clCtx.strokeStyle = 'rgba(148,163,184,0.85)';
  clCtx.lineWidth = 2.5;
  for (let i = -128; i < 256; i += 22) {
    clCtx.beginPath();
    clCtx.moveTo(i, 0);
    clCtx.lineTo(i + 128, 128);
    clCtx.stroke();
    clCtx.beginPath();
    clCtx.moveTo(i + 128, 0);
    clCtx.lineTo(i, 128);
    clCtx.stroke();
  }
  const chainLinkMap = finalizeTexture(clC, aniso, true, 4, 1.5);

  // 6. Soft radial contact shadow disc
  const [csC, csCtx] = createCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.72)');
  csGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csC);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 7. Sector 4 / Node 412 Municipal Stencil Sign
  const [sgC, sgCtx] = createCanvas(512, 160);
  sgCtx.fillStyle = '#0f2547';
  sgCtx.fillRect(0, 0, 512, 160);
  sgCtx.strokeStyle = '#93c5fd';
  sgCtx.lineWidth = 6;
  sgCtx.strokeRect(10, 10, 492, 140);
  sgCtx.fillStyle = '#f8fafc';
  sgCtx.font = 'bold 42px sans-serif';
  sgCtx.fillText('NAVA-SIMA  SECTOR 4', 32, 68);
  sgCtx.fillStyle = '#38bdf8';
  sgCtx.font = '600 26px monospace';
  sgCtx.fillText('SERVICE SPINE 7  ->  PLOT 9-E', 32, 118);
  const signageNode412Map = new THREE.CanvasTexture(sgC);
  signageNode412Map.colorSpace = THREE.SRGBColorSpace;
  signageNode412Map.anisotropy = aniso;

  const all = [
    wetRoadMap,
    wetRoadRoughness,
    wetRoadBump,
    blueTinMap,
    blueTinBump,
    concreteMap,
    concreteBump,
    mudTrackMap,
    chainLinkMap,
    contactShadowMap,
    signageNode412Map,
  ];

  return {
    wetRoadMap,
    wetRoadRoughness,
    wetRoadBump,
    blueTinMap,
    blueTinBump,
    concreteMap,
    concreteBump,
    mudTrackMap,
    chainLinkMap,
    contactShadowMap,
    signageNode412Map,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}

/** Dynamic CanvasTexture for Plot 9-E dual server purge monitors */
export class PurgeMonitorTexture {
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  public readonly texture: THREE.CanvasTexture;
  private lastDraw = -1;

  constructor(anisotropy: number) {
    [this.canvas, this.ctx] = createCanvas(512, 256);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = Math.min(4, anisotropy);
    this.update(44, true, false);
  }

  update(purgePercent: number, powered: boolean, crimsonLocked: boolean): void {
    const key = Math.round(purgePercent * 2) + (powered ? 1000 : 0) + (crimsonLocked ? 2000 : 0);
    if (key === this.lastDraw) return;
    this.lastDraw = key;

    const { ctx } = this;
    ctx.fillStyle = powered ? '#0a0f18' : '#05070a';
    ctx.fillRect(0, 0, 512, 256);

    if (!powered) {
      ctx.fillStyle = crimsonLocked ? '#ef4444' : '#f59e0b';
      ctx.font = 'bold 30px monospace';
      ctx.fillText(crimsonLocked ? 'BLOCK 0xE71C LOCKED' : 'UPS FEED SEVERED', 48, 120);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '20px monospace';
      ctx.fillText(
        crimsonLocked ? 'SAKSHI QUORUM: 22/42 CRIMSON' : 'PURGE HALTED — EXTRACT NVME',
        48,
        162,
      );
      this.texture.needsUpdate = true;
      return;
    }

    const p = Math.min(100, Math.max(0, purgePercent));
    ctx.strokeStyle = p > 80 ? '#ef4444' : '#f59e0b';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 480, 224);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px monospace';
    ctx.fillText('PLOT 9-E // NODE_ZERO_ESCROW', 36, 58);

    ctx.fillStyle = p > 80 ? '#f87171' : '#fbbf24';
    ctx.font = 'bold 54px monospace';
    ctx.fillText(`PURGE ${Math.round(p)}%`, 36, 128);

    // Progress bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(36, 158, 440, 32);
    ctx.fillStyle = p > 80 ? '#ef4444' : '#f59e0b';
    ctx.fillRect(36, 158, (440 * p) / 100, 32);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px monospace';
    ctx.fillText('PULL ORANGE UPS BREAKER TO ABORT', 36, 220);

    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

/** Dynamic CanvasTexture for the distant Vidhana Soudha Sakshi Ledger Wall */
export class LedgerWallTexture {
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  public readonly texture: THREE.CanvasTexture;
  private lastKey = '';

  constructor(anisotropy: number) {
    [this.canvas, this.ctx] = createCanvas(512, 256);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = Math.min(4, anisotropy);
    this.update(18, false);
  }

  update(votes: number, crimsonLocked: boolean): void {
    const key = `${votes}-${crimsonLocked ? 1 : 0}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const { ctx } = this;
    ctx.fillStyle = crimsonLocked ? '#2a070b' : '#05221a';
    ctx.fillRect(0, 0, 512, 256);

    const accent = crimsonLocked ? '#ef4444' : '#10b981';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 488, 232);

    ctx.fillStyle = crimsonLocked ? '#fecaca' : '#a7f3d0';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('SAKSHI 42-NODE CONSENSUS', 38, 56);

    // 42 node grid (7 x 6)
    const cols = 14;
    for (let i = 0; i < 42; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 38 + col * 31;
      const y = 78 + row * 28;
      if (crimsonLocked) {
        ctx.fillStyle = i < votes ? '#ef4444' : '#451218';
      } else {
        ctx.fillStyle = i < votes ? '#f59e0b' : '#10b981';
      }
      ctx.fillRect(x, y, 22, 18);
    }

    ctx.fillStyle = accent;
    ctx.font = 'bold 42px monospace';
    ctx.fillText(
      crimsonLocked ? `${votes}/42 CRIMSON LOCK` : `22/42 CLOUD NOMINAL`,
      38,
      214,
    );

    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
