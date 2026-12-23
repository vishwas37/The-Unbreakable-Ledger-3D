import * as THREE from 'three';
import { AABB2D, isPointInConeXZ, segmentIntersectsAABBXZ } from './collision';
import { PurgeMonitorTexture } from './textures';

/**
 * Composite 10-part procedural silhouette for Kavya (policy auditor):
 * kurta coat, flared hem, trousers/legs, boots, head, hair bun, satchel backpack,
 * right arm holding a metallic flashlight with emissive lens + SpotLight, grounded contact shadow.
 */
export class KavyaRig {
  public readonly group = new THREE.Group();
  public readonly bodyPivot = new THREE.Group();
  public readonly leftLeg: THREE.Mesh;
  public readonly rightLeg: THREE.Mesh;
  public readonly rightArm: THREE.Group;
  public readonly flashlight: THREE.SpotLight;
  private readonly flashLensMat: THREE.MeshBasicMaterial;
  private readonly headMat: THREE.MeshStandardMaterial;
  public yaw = -Math.PI / 2; // Spawn facing east down the corridor toward Node 412
  private walkCycle = 0;

  constructor(scene: THREE.Scene, contactShadowMap: THREE.CanvasTexture) {
    this.group.position.set(0, 0, 10);

    // Contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.52, 20),
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.02;
    this.group.add(shadowDisc);

    const coatMat = new THREE.MeshStandardMaterial({ color: 0x1e2c3f, roughness: 0.84, metalness: 0.06 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x2f5e78, roughness: 0.72, metalness: 0.1 });
    const pantMat = new THREE.MeshStandardMaterial({ color: 0x111722, roughness: 0.88 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x8f6148, roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x131115, roughness: 0.9 });
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x2d241e, roughness: 0.78, metalness: 0.12 });
    this.headMat = skinMat;

    // Legs (pivoted at hip height)
    const legGeo = new THREE.CapsuleGeometry(0.085, 0.56, 5, 8);
    legGeo.translate(0, -0.36, 0);
    this.leftLeg = new THREE.Mesh(legGeo, pantMat);
    this.leftLeg.position.set(-0.12, 0.78, 0);
    this.group.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, pantMat);
    this.rightLeg.position.set(0.12, 0.78, 0);
    this.group.add(this.rightLeg);

    const shoe = new THREE.BoxGeometry(0.18, 0.12, 0.3);
    for (const leg of [this.leftLeg, this.rightLeg]) {
      const boot = new THREE.Mesh(shoe, hairMat);
      boot.position.set(0, -0.72, -0.045);
      leg.add(boot);
    }

    // Torso pivot for smooth crouch compression & stride bob
    this.bodyPivot.position.y = 0;
    this.group.add(this.bodyPivot);

    // Flared kurta coat hem
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.29, 0.42, 10), coatMat);
    hem.position.y = 0.84;
    hem.scale.set(1.05, 1, 0.78);
    this.bodyPivot.add(hem);

    // Upper torso / jacket
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.5, 10), coatMat);
    torso.position.y = 1.24;
    torso.scale.set(1.12, 1, 0.74);
    this.bodyPivot.add(torso);

    // Teal scarf / shawl collar accent
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 6, 14), trimMat);
    scarf.rotation.x = Math.PI / 2 - 0.18;
    scarf.position.set(0, 1.48, -0.02);
    this.bodyPivot.add(scarf);

    // Leather audit satchel / backpack
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.17), bagMat);
    bag.position.set(0, 1.22, 0.23);
    this.bodyPivot.add(bag);
    const bagFlap = new THREE.Mesh(
      new THREE.BoxGeometry(0.33, 0.08, 0.19),
      new THREE.MeshStandardMaterial({ color: 0x45352b, roughness: 0.55 }),
    );
    bagFlap.position.set(0, 1.38, 0.23);
    this.bodyPivot.add(bagFlap);

    // Head + hair bun
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), this.headMat);
    head.position.set(0, 1.66, 0);
    this.bodyPivot.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.162, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    hair.position.set(0, 1.68, 0.02);
    hair.rotation.x = -0.25;
    this.bodyPivot.add(hair);

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), hairMat);
    bun.position.set(0, 1.63, 0.17);
    this.bodyPivot.add(bun);

    // Left arm with shoulder cap
    const shoulderGeo = new THREE.SphereGeometry(0.075, 8, 8);
    const lShoulder = new THREE.Mesh(shoulderGeo, coatMat);
    lShoulder.position.set(-0.23, 1.42, 0);
    const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.42, 4, 8), coatMat);
    leftArm.position.set(-0.24, 1.2, 0.01);
    leftArm.rotation.z = 0.06;
    this.bodyPivot.add(lShoulder, leftArm);

    // Right arm holding flashlight
    const rShoulder = new THREE.Mesh(shoulderGeo, coatMat);
    rShoulder.position.set(0.23, 1.42, 0);
    this.bodyPivot.add(rShoulder);
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.24, 1.42, 0);
    const rArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.38, 4, 8), coatMat);
    rArmMesh.rotation.x = Math.PI / 2 - 0.15;
    rArmMesh.position.set(0, -0.05, -0.2);
    this.rightArm.add(rArmMesh);

    const torchBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.038, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 }),
    );
    torchBody.rotation.x = Math.PI / 2;
    torchBody.position.set(0, -0.08, -0.45);
    this.rightArm.add(torchBody);

    this.flashLensMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 8), this.flashLensMat);
    lens.position.set(0, -0.08, -0.57);
    lens.rotation.y = Math.PI;
    this.rightArm.add(lens);

    this.bodyPivot.add(this.rightArm);

    // Flashlight SpotLight (aimed forward from Kavya's hand)
    this.flashlight = new THREE.SpotLight(0xdbeafe, 32, 24, Math.PI / 5.2, 0.52, 1.15);
    this.flashlight.position.set(0.28, 1.32, -0.55);
    this.flashlight.target.position.set(0.28, 0.9, -9);
    this.group.add(this.flashlight, this.flashlight.target);

    this.group.rotation.y = this.yaw;
    scene.add(this.group);
  }

  public getPosition(): THREE.Vector3 {
    return this.group.position;
  }

  public reset(): void {
    this.group.position.set(0, 0, 10);
    this.yaw = -Math.PI / 2;
    this.group.rotation.y = this.yaw;
    this.bodyPivot.position.y = 0;
    this.walkCycle = 0;
    this.bodyPivot.scale.y = 1;
    this.leftLeg.rotation.x = 0;
    this.rightLeg.rotation.x = 0;
  }

  public updateVisual(
    speed: number,
    crouching: boolean,
    flashlightOn: boolean,
    aimPitch: number,
    dt: number,
  ): boolean {
    this.flashlight.visible = flashlightOn;
    this.flashLensMat.color.setHex(flashlightOn ? 0xe0f2fe : 0x1e293b);
    this.flashlight.target.position.set(0.28, 1.1 - aimPitch * 3.5, -9);
    this.rightArm.rotation.x = THREE.MathUtils.clamp(-aimPitch * 0.45, -0.4, 0.3);

    const k = 1 - Math.exp(-10 * dt);
    const gait = Math.min(1, speed / 2);
    const stride = crouching ? 0.95 : 1 + speed * 0.12;
    const previous = this.walkCycle;
    this.walkCycle += speed * dt * Math.PI / stride;
    const swing = Math.sin(this.walkCycle) * gait * (crouching ? 0.28 : 0.38 + speed * 0.04);
    this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, swing, 28, dt);
    this.rightLeg.rotation.x = -this.leftLeg.rotation.x;
    const compression = THREE.MathUtils.lerp(this.leftLeg.scale.y, crouching ? 0.66 : 1, k);
    for (const leg of [this.leftLeg, this.rightLeg]) {
      leg.scale.y = compression;
      leg.position.y = 0.78 * compression;
    }
    // Bob around a fixed target so the torso height never accumulates with FPS.
    const bob = Math.abs(Math.cos(this.walkCycle)) * gait * 0.045;
    this.bodyPivot.scale.y = THREE.MathUtils.lerp(this.bodyPivot.scale.y, crouching ? 0.83 : 1, k);
    this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, (crouching ? -0.14 : 0) + bob, k);
    this.group.rotation.y = this.yaw;
    return Math.floor(previous / Math.PI) !== Math.floor(this.walkCycle / Math.PI);
  }
}

/**
 * Composite 9-part Node 412 Optical Biometric Kiosk with status ring,
 * panic bar, shatterable quartz thumb scanner, smear decal, and pulsing beacon.
 */
export class KioskNode412 {
  public readonly group = new THREE.Group();
  public readonly pos: THREE.Vector3;
  public alarmActive = false;
  public smashed = false;
  public smearInspected = false;
  private readonly ringMat: THREE.MeshStandardMaterial;
  private readonly padMat: THREE.MeshStandardMaterial;
  private readonly smearMesh: THREE.Mesh;
  private readonly alarmLight: THREE.PointLight;
  private readonly padMesh: THREE.Mesh;
  private readonly beaconMesh: THREE.Mesh;
  private readonly beaconMat: THREE.MeshBasicMaterial;
  private hitFlash = 0;

  constructor(scene: THREE.Scene, x: number, z: number, contactShadowMap: THREE.CanvasTexture) {
    this.pos = new THREE.Vector3(x, 0, z);
    this.group.position.set(x, 0, z);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 20),
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.group.add(shadow);

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.9, metalness: 0.08 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x526072, metalness: 0.78, roughness: 0.3 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.5, roughness: 0.4 });

    // 1. Concrete mounting plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.24, 0.86), concreteMat);
    plinth.position.y = 0.12;
    this.group.add(plinth);

    // 2. Main steel kiosk chassis
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.88, 0.56), steelMat);
    body.position.y = 1.18;
    this.group.add(body);

    // 3. Rain hood overhang
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 0.84), darkMat);
    hood.position.set(0, 2.15, 0.12);
    hood.rotation.x = 0.08;
    this.group.add(hood);

    // 4. Side BESCOM power conduit pipe
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.1, 8), darkMat);
    pipe.position.set(0.54, 1.05, -0.05);
    this.group.add(pipe);

    // 5. Status visor backing
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.05), darkMat);
    visor.position.set(0, 1.62, 0.28);
    this.group.add(visor);

    // 6. Emissive status ring
    this.ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.036, 10, 28), this.ringMat);
    ring.position.set(0, 1.62, 0.31);
    this.group.add(ring);

    // 7. Optical quartz thumb-scanner pad (shatterable!)
    this.padMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x0284c7,
      emissiveIntensity: 1.0,
      metalness: 0.2,
      roughness: 0.12,
    });
    this.padMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.06), this.padMat);
    this.padMesh.position.set(0, 1.62, 0.315);
    this.group.add(this.padMesh);

    // Dragged thumb smear decal (subtle amber-crimson trace)
    this.smearMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.22),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    this.smearMesh.position.set(0.03, 1.6, 0.352);
    this.smearMesh.rotation.z = -0.3;
    this.group.add(this.smearMesh);

    // 8. Red Panic Bar assembly
    const barMount = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.08), darkMat);
    barMount.position.set(0, 1.08, 0.29);
    this.group.add(barMount);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.11, 0.14),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.85,
        roughness: 0.35,
      }),
    );
    bar.position.set(0, 1.08, 0.34);
    this.group.add(bar);

    // 9. Tall mast beacon (so player spots Node 412 immediately from spawn vista)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.5, 6), steelMat);
    mast.position.set(-0.36, 2.85, 0);
    this.group.add(mast);

    this.beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    this.beaconMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), this.beaconMat);
    this.beaconMesh.position.set(-0.36, 3.65, 0);
    this.group.add(this.beaconMesh);

    this.alarmLight = new THREE.PointLight(0x38bdf8, 10, 13);
    this.alarmLight.position.set(0, 1.65, 0.9);
    this.group.add(this.alarmLight);

    scene.add(this.group);
  }

  public getCollider(): AABB2D {
    return {
      minX: this.pos.x - 0.65,
      maxX: this.pos.x + 0.65,
      minZ: this.pos.z - 0.45,
      maxZ: this.pos.z + 0.45,
    };
  }

  public triggerCrimson(): void {
    this.alarmActive = true;
    this.smearInspected = true;
    this.ringMat.color.setHex(0xef4444);
    this.ringMat.emissive.setHex(0xef4444);
    this.beaconMat.color.setHex(0xef4444);
    this.alarmLight.color.setHex(0xef4444);
    this.alarmLight.intensity = 28;
  }

  public smashScanner(): void {
    this.smashed = true;
    this.hitFlash = 0.22;
    this.padMesh.visible = false;
    this.smearMesh.visible = false;
    this.ringMat.emissiveIntensity = 0.6;
  }

  public reset(): void {
    this.alarmActive = false;
    this.smashed = false;
    this.smearInspected = false;
    this.hitFlash = 0;
    this.padMesh.visible = true;
    this.smearMesh.visible = true;
    this.ringMat.color.setHex(0x38bdf8);
    this.ringMat.emissive.setHex(0x38bdf8);
    this.ringMat.emissiveIntensity = 2.2;
    this.beaconMat.color.setHex(0x38bdf8);
    this.alarmLight.color.setHex(0x38bdf8);
    this.alarmLight.intensity = 10;
  }

  public update(dt: number, time: number, flashlightOn: boolean, auditVision: boolean): void {
    this.beaconMesh.rotation.y = time * 1.8;
    this.smearMesh.visible = !this.smashed && (flashlightOn || auditVision || this.smearInspected);

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      this.alarmLight.color.setHex(0xffffff);
      this.alarmLight.intensity = 45;
      return;
    }

    if (this.alarmActive) {
      const pulse = this.smashed
        ? 10 + Math.sin(time * 4.5) * 4
        : 18 + Math.sin(time * 12) * 14;
      this.alarmLight.color.setHex(0xef4444);
      this.alarmLight.intensity = pulse;
      this.ringMat.emissiveIntensity = (this.smashed ? 0.9 : 2.1) + Math.sin(time * 12) * 0.7;
    }
  }
}

/**
 * Prashanth Nair's white Directorate Patrol SUV:
 * Composite 10-part vehicle with cabin, tinted glass, roof lightbar, wheels,
 * bumpers, volumetric headlight cones, and sweeping RF jammer ring.
 */
export class PatrolSUV {
  public readonly group = new THREE.Group();
  public readonly pos: THREE.Vector3;
  private readonly wheels: THREE.Mesh[] = [];
  private readonly lightbarLeft: THREE.MeshBasicMaterial;
  private readonly lightbarRight: THREE.MeshBasicMaterial;
  private readonly jammerRing: THREE.Mesh;
  private readonly headlightL: THREE.SpotLight;
  private readonly forward = new THREE.Vector3(1, 0, 0);
  private readonly waypoints: THREE.Vector3[];
  private waypointIdx = 0;
  public activeChase = false;
  public readonly range = 18;
  public readonly cosHalfAngle = Math.cos(Math.PI / 6.2);

  constructor(scene: THREE.Scene, contactShadowMap: THREE.CanvasTexture) {
    // Starts far east along the north lane so the opening 10s feel tense without unfair spawn exposure
    this.waypoints = [
      new THREE.Vector3(24, 0, -9.5),
      new THREE.Vector3(12, 0, -9.5),
      new THREE.Vector3(24, 0, -9.5),
      new THREE.Vector3(24, 0, 4.2),
      new THREE.Vector3(9, 0, 4.2),
      new THREE.Vector3(24, 0, 4.2),
    ];

    this.pos = this.group.position;
    this.pos.copy(this.waypoints[0]);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 2.6),
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    this.group.add(shadow);

    const whiteBody = new THREE.MeshStandardMaterial({
      color: 0xdbe3ec,
      roughness: 0.24,
      metalness: 0.35,
    });
    const trimDark = new THREE.MeshStandardMaterial({
      color: 0x161c26,
      roughness: 0.72,
      metalness: 0.2,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0b1622,
      roughness: 0.1,
      metalness: 0.85,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });

    // Local forward is +X
    // 1. Lower chassis hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.78, 1.92), whiteBody);
    hull.position.y = 0.78;
    this.group.add(hull);

    // 2. Sculpted upper cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.74, 1.72), whiteBody);
    cabin.position.set(-0.32, 1.5, 0);
    this.group.add(cabin);

    // 3. Tinted windshield + side glass band
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, 1.76), glassMat);
    glass.position.set(-0.32, 1.48, 0);
    this.group.add(glass);

    // 4. Front & rear bumpers
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 2.02), trimDark);
    fBumper.position.set(2.2, 0.55, 0);
    this.group.add(fBumper);
    const rBumper = fBumper.clone();
    rBumper.position.x = -2.2;
    this.group.add(rBumper);

    // 5. Roof lightbar (Directorate amber/crimson flasher)
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.05), trimDark);
    barBase.position.set(0.2, 1.91, 0);
    this.group.add(barBase);
    this.lightbarLeft = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    this.lightbarRight = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const lbL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.42), this.lightbarLeft);
    lbL.position.set(0.2, 1.96, -0.26);
    const lbR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.42), this.lightbarRight);
    lbR.position.set(0.2, 1.96, 0.26);
    this.group.add(lbL, lbR);

    // 6. Four wheels + alloy rims
    const wheelOffsets: [number, number][] = [
      [1.36, 0.92],
      [1.36, -0.92],
      [-1.36, 0.92],
      [-1.36, -0.92],
    ];
    for (const [wx, wz] of wheelOffsets) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 14), tireMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.4, wz);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 8), rimMat);
      wheel.add(rim);
      this.group.add(wheel);
      this.wheels.push(wheel);
    }

    // 7. Headlight lenses + soft gradient volumetric twin cones + single SpotLight
    const beamCanvas = document.createElement('canvas');
    beamCanvas.width = 4;
    beamCanvas.height = 64;
    const bCtx = beamCanvas.getContext('2d')!;
    const bg = bCtx.createLinearGradient(0, 0, 0, 64);
    bg.addColorStop(0, 'rgba(255,255,255,0.65)');
    bg.addColorStop(0.55, 'rgba(255,255,255,0.16)');
    bg.addColorStop(1, 'rgba(255,255,255,0)');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, 0, 4, 64);
    const beamTex = new THREE.CanvasTexture(beamCanvas);

    const lensMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      alphaMap: beamTex,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    for (const side of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.34), lensMat);
      hl.position.set(2.2, 0.88, side);
      this.group.add(hl);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.3, 13, 20, 1, true), coneMat);
      cone.rotation.z = Math.PI / 2;
      cone.position.set(8.7, 0.85, side);
      this.group.add(cone);

      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.16, 0.3),
        new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
      );
      tl.position.set(-2.2, 0.9, side);
      this.group.add(tl);
    }

    this.headlightL = new THREE.SpotLight(0xfef3c7, 45, 24, Math.PI / 5.2, 0.5, 1.1);
    this.headlightL.position.set(2.2, 1.0, 0);
    this.headlightL.target.position.set(16, 0.2, 0);
    this.group.add(this.headlightL, this.headlightL.target);

    // 8. Audit Vision RF Jammer radius ring
    this.jammerRing = new THREE.Mesh(
      new THREE.RingGeometry(13.6, 14.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    );
    this.jammerRing.rotation.x = -Math.PI / 2;
    this.jammerRing.position.y = 0.05;
    this.jammerRing.visible = false;
    this.group.add(this.jammerRing);

    scene.add(this.group);
  }

  public reset(): void {
    this.pos.copy(this.waypoints[0]);
    this.waypointIdx = 1;
    this.activeChase = false;
    this.group.rotation.y = 0;
  }

  public update(dt: number, time: number, auditVision: boolean): void {
    const target = this.waypoints[this.waypointIdx];
    const dx = target.x - this.pos.x;
    const dz = target.z - this.pos.z;
    const dist = Math.hypot(dx, dz);

    const speed = this.activeChase ? 6.4 : 4.2;
    if (dist < 0.8) {
      this.waypointIdx = (this.waypointIdx + 1) % this.waypoints.length;
    } else {
      const step = Math.min(dist, speed * dt);
      const nx = dx / dist;
      const nz = dz / dist;
      this.pos.x += nx * step;
      this.pos.z += nz * step;
      const targetYaw = Math.atan2(-nz, nx);
      // Smoothly turn SUV toward heading
      let deltaYaw = targetYaw - this.group.rotation.y;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      this.group.rotation.y += deltaYaw * (1 - Math.exp(-5.0 * dt));
      this.forward.set(Math.cos(this.group.rotation.y), 0, -Math.sin(this.group.rotation.y));

      for (const w of this.wheels) {
        w.rotation.y -= step * 2.4;
      }
    }

    // Alternating lightbar flash
    const flash = Math.sin(time * 10) > 0;
    this.lightbarLeft.color.setHex(flash ? 0xef4444 : 0x3b0a0a);
    this.lightbarRight.color.setHex(flash ? 0x0c243a : 0x38bdf8);

    this.jammerRing.visible = auditVision;
  }

  public isPlayerSpotted(playerPos: THREE.Vector3, crouching: boolean, coverBoxes: AABB2D[]): boolean {
    const effectiveRange = crouching ? this.range * 0.72 : this.range;
    const inCone = isPointInConeXZ(
      this.pos.x,
      this.pos.z,
      this.forward.x,
      this.forward.z,
      playerPos.x,
      playerPos.z,
      effectiveRange,
      this.cosHalfAngle,
    );
    if (!inCone) return false;
    for (let i = 0; i < coverBoxes.length; i++) {
      if (segmentIntersectsAABBXZ(this.pos.x, this.pos.z, playerPos.x, playerPos.z, coverBoxes[i])) {
        return false;
      }
    }
    return true;
  }
}

/**
 * Plot 9-E Bunker Server Rack with live dual purge monitors,
 * blinking server blades, pullable orange UPS master power cable,
 * and glowing collectible NVMe escrow sled.
 */
export class ServerRack {
  public readonly group = new THREE.Group();
  public readonly pos: THREE.Vector3;
  public readonly cableAnchor = new THREE.Vector3();
  public powered = true;
  public nvmeCollected = false;
  public readonly monitorTex: PurgeMonitorTexture;
  private readonly cableGroup = new THREE.Group();
  private readonly cableMat: THREE.MeshStandardMaterial;
  private readonly nvmeSled: THREE.Mesh;
  private readonly nvmeMat: THREE.MeshStandardMaterial;
  private readonly bladeLedMats: THREE.MeshBasicMaterial[] = [];
  private readonly rackLight: THREE.PointLight;

  constructor(scene: THREE.Scene, x: number, z: number, anisotropy: number) {
    this.pos = new THREE.Vector3(x, 0, z);
    this.group.position.set(x, 0, z);
    this.monitorTex = new PurgeMonitorTexture(anisotropy);

    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.72, roughness: 0.34 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });

    // 1. Main rack cabinet
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.6, 1.15), chassisMat);
    cabinet.position.y = 1.3;
    this.group.add(cabinet);

    // 2. Side structural rails
    for (const sx of [-0.88, 0.88]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.65, 1.22), railMat);
      rail.position.set(sx, 1.32, 0);
      this.group.add(rail);
    }

    // 3. Dual live purge monitors
    const screenMat = new THREE.MeshBasicMaterial({ map: this.monitorTex.texture });
    const monitorLeft = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.68), screenMat);
    monitorLeft.position.set(0, 1.92, 0.59);
    this.group.add(monitorLeft);

    const monitorTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.78, 0.06), railMat);
    monitorTop.position.set(0, 1.92, 0.55);
    this.group.add(monitorTop);

    // 4. Server blade bays with blinking LEDs
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 0.04), railMat);
      blade.position.set(0, 0.45 + i * 0.26, 0.58);
      this.group.add(blade);
      const ledMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf59e0b : 0x10b981 });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.05), ledMat);
      led.position.set(-0.55, 0.45 + i * 0.26, 0.59);
      this.group.add(led);
      this.bladeLedMats.push(ledMat);
    }

    // 5. Pullable Orange UPS master power cable (on right flank)
    this.cableGroup.position.set(1.06, 1.05, 0.1);
    this.cableMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.2,
      roughness: 0.35,
    });
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 0.25, 0),
      new THREE.Vector3(0.28, 0.08, 0.15),
      new THREE.Vector3(0.22, -0.55, 0.12),
      new THREE.Vector3(0.05, -0.95, 0),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.055, 8, false), this.cableMat);
    this.cableGroup.add(tube);

    const plugHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xffedd5, emissive: 0xf97316, emissiveIntensity: 0.9 }),
    );
    plugHandle.position.set(0.28, 0.08, 0.15);
    this.cableGroup.add(plugHandle);
    this.group.add(this.cableGroup);
    this.cableAnchor.set(x + 1.25, 1.05, z + 0.2);

    // 6. Collectible NVMe escrow sled (revealed glowing once power is yanked)
    this.nvmeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.5,
      metalness: 0.7,
      roughness: 0.2,
    });
    this.nvmeSled = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.24), this.nvmeMat);
    this.nvmeSled.position.set(0, 1.38, 0.68);
    this.group.add(this.nvmeSled);

    // 7. Overhead bunker point light
    this.rackLight = new THREE.PointLight(0xf59e0b, 20, 14);
    this.rackLight.position.set(0, 2.2, 1.6);
    this.group.add(this.rackLight);

    scene.add(this.group);
  }

  public getCollider(): AABB2D {
    return {
      minX: this.pos.x - 1.0,
      maxX: this.pos.x + 1.0,
      minZ: this.pos.z - 0.7,
      maxZ: this.pos.z + 0.7,
    };
  }

  public yankCable(): void {
    this.powered = false;
    this.cableGroup.rotation.z = -Math.PI / 2.6;
    this.cableGroup.position.set(1.18, 0.42, 0.25);
    this.cableMat.emissiveIntensity = 0.1;
    this.nvmeMat.color.setHex(0xef4444);
    this.nvmeMat.emissive.setHex(0xef4444);
    this.nvmeMat.emissiveIntensity = 2.6;
    this.rackLight.color.setHex(0xef4444);
    this.rackLight.intensity = 16;
  }

  public collectNvme(): void {
    this.nvmeCollected = true;
    this.nvmeSled.visible = false;
  }

  public reset(): void {
    this.powered = true;
    this.nvmeCollected = false;
    this.cableGroup.rotation.set(0, 0, 0);
    this.cableGroup.position.set(1.06, 1.05, 0.1);
    this.cableMat.emissiveIntensity = 1.2;
    this.nvmeSled.visible = true;
    this.nvmeMat.color.setHex(0x38bdf8);
    this.nvmeMat.emissive.setHex(0x0ea5e9);
    this.nvmeMat.emissiveIntensity = 0.5;
    this.rackLight.color.setHex(0xf59e0b);
    this.rackLight.intensity = 20;
    this.monitorTex.update(44, true, false);
  }

  public update(purgePercent: number, crimsonLocked: boolean, time: number): void {
    this.monitorTex.update(purgePercent, this.powered, crimsonLocked);

    for (let i = 0; i < this.bladeLedMats.length; i++) {
      if (!this.powered) {
        this.bladeLedMats[i].color.setHex(crimsonLocked ? 0xef4444 : 0x1e293b);
      } else {
        const blink = Math.sin(time * (5 + i * 2) + i) > 0.2;
        this.bladeLedMats[i].color.setHex(blink ? 0xf59e0b : 0x78350f);
      }
    }

    if (!this.powered && !this.nvmeCollected) {
      this.nvmeSled.position.z = 0.72 + Math.sin(time * 5) * 0.04;
      this.nvmeMat.emissiveIntensity = 1.8 + Math.sin(time * 7) * 0.9;
    }
  }

  public dispose(): void {
    this.monitorTex.dispose();
  }
}
