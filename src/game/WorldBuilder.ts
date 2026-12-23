import * as THREE from 'three';
import { AABB2D } from './collision';
import { StreetLamp } from './StreetLamp';
import { LedgerWallTexture, ProceduralTextures } from './textures';

export interface BuiltWorld {
  groundHeight: (x: number, z: number) => number;
  lamps: StreetLamp[];
  colliders: AABB2D[];
  tallCover: AABB2D[];
  coverBoxes: AABB2D[]; // Occluders that break SUV headlight line-of-sight
  traceConduitMat: THREE.MeshBasicMaterial;
  traceConduits: THREE.Mesh[];
  ledgerWallTex: LedgerWallTexture;
  ledgerWallLight: THREE.PointLight;
  dispose: () => void;
}

export function buildNavaSimaWorld(
  scene: THREE.Scene,
  textures: ProceduralTextures,
  anisotropy: number,
): BuiltWorld {
  const colliders: AABB2D[] = [];
  const tallCover: AABB2D[] = [];
  const coverBoxes: AABB2D[] = [];

  const registerBox = (minX: number, maxX: number, minZ: number, maxZ: number, isCover = false, low = false) => {
    const b: AABB2D = { minX, maxX, minZ, maxZ };
    colliders.push(b);
    if (isCover && !low) tallCover.push(b);
    if (isCover) coverBoxes.push(b);
  };

  // 1. Wet Granite Boulevard Ground (extended beyond playable bounds to merge seamlessly with fog)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.wetRoadMap,
    roughnessMap: textures.wetRoadRoughness,
    bumpMap: textures.wetRoadBump,
    bumpScale: 0.035,
    roughness: 0.72,
    metalness: 0.12,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 2. Subtle painted boulevard dashed lane markings (offset +0.025 Y to prevent Z-fighting)
  const laneGeo = new THREE.PlaneGeometry(2.6, 0.16);
  const laneMat = new THREE.MeshBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (let lx = -22; lx <= 26; lx += 5.4) {
    const dash = new THREE.Mesh(laneGeo, laneMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(lx, 0.025, 4.2);
    scene.add(dash);
  }

  // 3. Raised Granite Sidewalk along the North edge of the boulevard
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x344050,
    roughness: 0.72,
    metalness: 0.12,
  });
  const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(56, 0.14, 3.6), sidewalkMat);
  sidewalk.position.set(2, 0.07, -0.5);
  scene.add(sidewalk);

  // 4. Red-mud Harohalli-Bidadi north service track (Service Spine 7 leading to Plot 9-E)
  const mudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.mudTrackMap,
    roughness: 0.78,
    metalness: 0.08,
  });
  const mudTrack = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 36), mudMat);
  mudTrack.rotation.x = -Math.PI / 2;
  mudTrack.position.set(18.5, 0.02, -20.5);
  scene.add(mudTrack);

  // 5. Corrugated Blue Municipal Tin Hoarding (stealth cover near Node 412 + boulevard segments)
  const tinMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.blueTinMap,
    bumpMap: textures.blueTinBump,
    bumpScale: 0.08,
    roughness: 0.46,
    metalness: 0.58,
  });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x263242, metalness: 0.75, roughness: 0.35 });

  const addTinSegment = (cx: number, cz: number, length: number, rotY = 0) => {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    grp.rotation.y = rotY;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(length, 2.55, 0.16), tinMat);
    panel.position.y = 1.275;
    grp.add(panel);
    const numPosts = Math.max(2, Math.floor(length / 3.2) + 1);
    for (let i = 0; i < numPosts; i++) {
      const px = -length / 2 + (length / (numPosts - 1)) * i;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.85, 0.24), postMat);
      post.position.set(px, 1.425, 0);
      grp.add(post);
    }
    scene.add(grp);

    if (Math.abs(rotY) < 0.1) {
      registerBox(cx - length / 2, cx + length / 2, cz - 0.2, cz + 0.2, true);
    } else {
      registerBox(cx - 0.2, cx + 0.2, cz - length / 2, cz + length / 2, true);
    }
  };

  // Main blue tin hoarding running behind Node 412 with a clear gap east to Service Spine 7
  addTinSegment(-1, -2.5, 11.0);
  addTinSegment(10.5, -2.5, 8.2);
  // Cover hoarding flanking the west edge of the north track
  addTinSegment(13.5, -16.0, 9.0, Math.PI / 2);

  // Municipal signage mounted cleanly between support posts on the corridor hoarding
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 1.12),
    new THREE.MeshBasicMaterial({ map: textures.signageNode412Map }),
  );
  sign.position.set(9.2, 1.88, -2.35);
  scene.add(sign);

  // 6. Low concrete jersey barriers & stacked drainage pipes for crouch cover
  const concMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0.06,
  });

  const addBarrier = (x: number, z: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.55), concMat);
    b.position.set(x, 0.475, z);
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.12, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 }),
    );
    cap.position.set(x, 0.96, z);
    scene.add(b, cap);
    registerBox(x - 1.32, x + 1.32, z - 0.3, z + 0.3, true, true);
  };
  addBarrier(5.5, 7.6);
  addBarrier(14.5, 7.6);
  addBarrier(21.5, 1.4);

  // Stacked concrete drainage pipes beside Service Spine 7
  const pipePositions: [number, number, number][] = [
    [22.6, 0.55, -14.5],
    [22.6, 0.55, -16.0],
    [22.6, 1.42, -15.25],
  ];
  for (const [px, py, pz] of pipePositions) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.8, 16), concMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(px, py, pz);
    scene.add(pipe);
  }
  registerBox(21.1, 24.1, -16.7, -13.8, true);

  // 7. Plot 9-E Concrete Pump House Bunker (walls with solid doorway jambs + chain-link fence)
  const bx = 18.5;
  const bz = -34.5;
  const wallH = 3.8;
  const bw = 9.0;
  const bd = 7.2;

  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, 0.14, bd + 0.6), concMat);
  floorSlab.position.set(bx, 0.07, bz);
  scene.add(floorSlab);

  // Back (North) wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(bw, wallH, 0.4), concMat);
  backWall.position.set(bx, wallH / 2, bz - bd / 2);
  scene.add(backWall);
  registerBox(bx - bw / 2, bx + bw / 2, bz - bd / 2 - 0.25, bz - bd / 2 + 0.25, true);

  // West wall
  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallH, bd), concMat);
  westWall.position.set(bx - bw / 2, wallH / 2, bz);
  scene.add(westWall);
  registerBox(bx - bw / 2 - 0.25, bx - bw / 2 + 0.25, bz - bd / 2, bz + bd / 2, true);

  // East wall
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallH, bd), concMat);
  eastWall.position.set(bx + bw / 2, wallH / 2, bz);
  scene.add(eastWall);
  registerBox(bx + bw / 2 - 0.25, bx + bw / 2 + 0.25, bz - bd / 2, bz + bd / 2, true);

  // Front (South) wall with wide 3.4m doorway framed by solid jambs
  const wingW = (bw - 3.4) / 2;
  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(wingW, wallH, 0.4), concMat);
  leftWing.position.set(bx - bw / 2 + wingW / 2, wallH / 2, bz + bd / 2);
  scene.add(leftWing);
  registerBox(bx - bw / 2, bx - 1.7, bz + bd / 2 - 0.25, bz + bd / 2 + 0.25, true);

  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(wingW, wallH, 0.4), concMat);
  rightWing.position.set(bx + bw / 2 - wingW / 2, wallH / 2, bz + bd / 2);
  scene.add(rightWing);
  registerBox(bx + 1.7, bx + bw / 2, bz + bd / 2 - 0.25, bz + bd / 2 + 0.25, true);

  // Lintel beam above doorway
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 0.5), concMat);
  lintel.position.set(bx, wallH - 0.45, bz + bd / 2);
  scene.add(lintel);
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 0.84),
    new THREE.MeshBasicMaterial({ map: textures.pumpSign }),
  );
  plaque.position.set(bx, lintel.position.y, lintel.position.z + 0.26);
  scene.add(plaque);

  // Roof overhang steel girder (kept high & partial so camera stays unobstructed inside)
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(bw + 0.8, 0.22, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 }),
  );
  beam.position.set(bx, wallH + 0.1, bz - bd / 2 + 0.7);
  scene.add(beam);

  // Chain-link fence wings beside bunker
  const fenceMat = new THREE.MeshBasicMaterial({
    map: textures.chainLinkMap,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fLeft = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.3), fenceMat);
  fLeft.position.set(bx - bw / 2 - 2.75, 1.15, bz + bd / 2);
  const fRight = fLeft.clone();
  fRight.position.x = bx + bw / 2 + 2.75;
  scene.add(fLeft, fRight);

  // 8. Distant Monumental Vidhana Soudha Landmark + Live Sakshi 42-Node Wall
  const ledgerWallTex = new LedgerWallTexture(anisotropy);
  const landmarkGroup = new THREE.Group();
  landmarkGroup.position.set(18.5, 0, -56);

  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x1c2533, roughness: 0.82, metalness: 0.18 });
  const monolith = new THREE.Mesh(new THREE.BoxGeometry(24, 15, 6), plinthMat);
  monolith.position.y = 7.5;
  landmarkGroup.add(monolith);

  // Iconic central dome silhouette inspired by Bengaluru's Vidhana Soudha
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 3.8, 16), plinthMat);
  drum.position.y = 16.9;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2a3548, roughness: 0.55, metalness: 0.35 }),
  );
  dome.position.y = 18.8;
  landmarkGroup.add(drum, dome);

  // Flank pilasters
  for (let px = -9.5; px <= 9.5; px += 3.8) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 13.5, 0.8), plinthMat);
    col.position.set(px, 6.75, 3.15);
    landmarkGroup.add(col);
  }

  // Massive Sakshi 42-node consensus monitor wall facing South toward the player
  const wallScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshBasicMaterial({ map: ledgerWallTex.texture }),
  );
  wallScreen.position.set(0, 9.2, 3.25);
  landmarkGroup.add(wallScreen);

  const ledgerWallLight = new THREE.PointLight(0x10b981, 40, 48);
  ledgerWallLight.position.set(0, 9.2, 7.5);
  landmarkGroup.add(ledgerWallLight);

  scene.add(landmarkGroup);

  // 9. Distant skyline blocks on the far left/right for rich Nava-Sima horizon depth
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x0f1622, roughness: 0.78, metalness: 0.25 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
  const skylineCoords: [number, number, number, number, number][] = [
    [-26, -24, 9, 22, 10],
    [-22, -44, 12, 30, 10],
    [-4, -46, 10, 18, 9],
    [42, -38, 12, 26, 11],
    [40, -14, 10, 19, 10],
    [-30, 22, 11, 16, 11],
    [36, 16, 9, 14, 10],
  ];
  for (const [tx, tz, tw, th, td] of skylineCoords) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), towerMat);
    t.position.set(tx, th / 2, tz);
    scene.add(t);
    // Subtle lit window bands
    for (let wy = 4; wy < th - 2; wy += 4.2) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.65, 0.3, td + 0.08), winMat);
      strip.position.set(tx, wy, tz);
      scene.add(strip);
    }
  }

  // 10. Instanced multi-tier Bengaluru Rain-Tree Groves framing the outdoor perimeter
  const treeCount = 26;
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 4.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1c1613, roughness: 0.94 });
  const canopyGeo = new THREE.DodecahedronGeometry(2.5, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x152720, roughness: 0.9 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
  const canopiesTop = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();

  const treeSpots: [number, number][] = [
    [-16, -8], [-12, -14], [-8, -20], [-2, -26], [4, -22], [8, -14],
    [6, -32], [8, -38], [28, -22], [30, -28], [30, -36], [28, -6],
    [29, 0], [-14, 16], [-6, 17], [4, 17], [14, 17], [24, 16],
    [32, 10], [-19, 10], [-17, -2], [32, -16], [10, -43], [27, -43],
    [2, -12], [27, -30],
  ];
  for (let i = 0; i < treeCount; i++) {
    const [tx, tz] = treeSpots[i];
    const s = 0.82 + ((i * 37) % 10) * 0.04;
    dummy.position.set(tx, 2.1 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.y = i * 1.1;
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 4.4 * s, tz);
    dummy.scale.set(s * 1.32, s * 0.56, s * 1.25);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx + (i % 2 === 0 ? 0.45 : -0.45), 5.35 * s, tz + 0.25);
    dummy.scale.set(s * 0.92, s * 0.48, s * 0.88);
    dummy.rotation.y = i * 2.1;
    dummy.updateMatrix();
    canopiesTop.setMatrixAt(i, dummy.matrix);

    cColor.setHSL(0.42, 0.25, 0.1 + ((i * 19) % 5) * 0.015);
    canopies.setColorAt(i, cColor);
    canopiesTop.setColorAt(i, cColor);
  }
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  canopiesTop.computeBoundingSphere();
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  if (canopiesTop.instanceColor) canopiesTop.instanceColor.needsUpdate = true;
  scene.add(trunks, canopies, canopiesTop);

  // 11. Reactive Streetlamps along Corridor + Service Spine 7 trace
  const lamps: StreetLamp[] = [
    new StreetLamp(scene, -4, -1.8, false, 0, 1),
    new StreetLamp(scene, 5, -1.8, false, 0, 1),
    new StreetLamp(scene, 14.5, -1.8, false, 0, 1),
    new StreetLamp(scene, 16.0, -9.5, true, 1, 0),
    new StreetLamp(scene, 16.0, -18.5, true, 1, 0),
    new StreetLamp(scene, 16.0, -27.5, true, 1, 0),
  ];

  // 12. Audit Vision BESCOM 110W Power-Draw Underground Conduit Trail
  const traceConduitMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const traceConduits: THREE.Mesh[] = [];
  const addConduit = (x: number, z: number, w: number, d: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), traceConduitMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.045, z);
    m.visible = false;
    scene.add(m);
    traceConduits.push(m);
  };
  // East corridor cable from spawn toward Node 412
  addConduit(7.5, -0.7, 17, 0.24);
  // Service Spine 7 north feeder trail straight to Plot 9-E server rack
  addConduit(18.5, -17.5, 0.34, 32.5);
  // Cross tie from Node 412 into Service Spine 7
  addConduit(17.2, -1.2, 2.8, 0.26);

  return {
    lamps,
    colliders,
    groundHeight(x, z) {
      if (Math.abs(z - sidewalk.position.z) <= 1.8) return 0.14;
      if (Math.abs(x - bx) <= bw / 2 + 0.3 && Math.abs(z - bz) <= bd / 2 + 0.3) return 0.14;
      if (Math.abs(x - mudTrack.position.x) <= 3.25 && Math.abs(z - mudTrack.position.z) <= 18) return mudTrack.position.y;
      return 0;
    },
    tallCover,
    coverBoxes,
    traceConduitMat,
    traceConduits,
    ledgerWallTex,
    ledgerWallLight,
    dispose: () => {
      ledgerWallTex.dispose();
    },
  };
}
