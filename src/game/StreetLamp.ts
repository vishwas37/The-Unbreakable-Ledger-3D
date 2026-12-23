import * as THREE from 'three';
import { computeLampTargetWattage } from './rules';

const _amberColor = new THREE.Color(0xffb14a);
const _surgicalWhite = new THREE.Color(0xeef6ff);
const _crimsonColor = new THREE.Color(0xef4444);

export class StreetLamp {
  public readonly group = new THREE.Group();
  public readonly pos: THREE.Vector3;
  public wattage = 40;
  public readonly isTraceNode: boolean;
  private readonly headMat: THREE.MeshStandardMaterial;
  private readonly light: THREE.SpotLight;
  private readonly coneMesh: THREE.Mesh;
  private readonly coneMat: THREE.MeshBasicMaterial;
  private readonly auditRing: THREE.Mesh;
  private readonly auditRingMat: THREE.MeshBasicMaterial;
  private readonly sensorDotMat: THREE.MeshBasicMaterial;
  private readonly currentColor = new THREE.Color(0xffb14a);

  constructor(
    scene: THREE.Scene,
    x: number,
    z: number,
    isTraceNode = false,
    armDirX = 0,
    armDirZ = 1,
  ) {
    this.pos = new THREE.Vector3(x, 0, z);
    this.isTraceNode = isTraceNode;
    this.group.position.set(x, 0, z);

    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.78,
      roughness: 0.34,
    });
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.2,
      roughness: 0.82,
    });

    // 1. Concrete plinth base (grounded flush at y=0)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.42, 8), baseMat);
    plinth.position.y = 0.21;
    this.group.add(plinth);

    // 2. Junction control box with BESCOM sensor dot
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.24), poleMat);
    box.position.set(0.14, 1.35, 0);
    this.group.add(box);

    this.sensorDotMat = new THREE.MeshBasicMaterial({ color: isTraceNode ? 0xf59e0b : 0x10b981 });
    const sensorDot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), this.sensorDotMat);
    sensorDot.position.set(0.14, 1.48, 0.13);
    this.group.add(sensorDot);

    // 3. Tapered steel pole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 6.7, 10), poleMat);
    pole.position.y = 3.55;
    this.group.add(pole);

    // 4. Cantilever arm reaching out over the corridor
    const len = Math.hypot(armDirX, armDirZ) || 1;
    const dx = (armDirX / len) * 1.15;
    const dz = (armDirZ / len) * 1.15;
    const armAngle = Math.atan2(dx, dz);

    const armGroup = new THREE.Group();
    armGroup.position.set(0, 6.75, 0);
    armGroup.rotation.y = armAngle;

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.25), poleMat);
    arm.position.set(0, 0.12, 0.55);
    arm.rotation.x = -0.18;
    armGroup.add(arm);

    // 5. Luminaire housing
    const shroud = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.92),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.28 }),
    );
    shroud.position.set(0, 0.24, 1.15);
    armGroup.add(shroud);

    // 6. Emissive LED lens diffuser
    this.headMat = new THREE.MeshStandardMaterial({
      color: 0xffb14a,
      emissive: 0xffb14a,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.76), this.headMat);
    lens.position.set(0, 0.15, 1.15);
    armGroup.add(lens);

    this.group.add(armGroup);
    scene.add(this.group);

    // Reactive SpotLight positioned under the luminaire head
    const headWorldX = x + dx;
    const headWorldZ = z + dz;
    this.light = new THREE.SpotLight(0xff9d2e, 46, 26, Math.PI / 3.0, 0.72, 1.3);
    this.light.position.set(headWorldX, 6.8, headWorldZ);
    this.light.target.position.set(headWorldX, 0, headWorldZ);
    scene.add(this.light, this.light.target);

    // Subtle volumetric haze cone with soft gradient fade (zero harsh polygonal edge)
    const coneCanvas = document.createElement('canvas');
    coneCanvas.width = 4;
    coneCanvas.height = 64;
    const cCtx = coneCanvas.getContext('2d')!;
    const cg = cCtx.createLinearGradient(0, 0, 0, 64);
    cg.addColorStop(0, 'rgba(255,255,255,0.65)');
    cg.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    cCtx.fillStyle = cg;
    cCtx.fillRect(0, 0, 4, 64);
    const coneTex = new THREE.CanvasTexture(coneCanvas);

    this.coneMat = new THREE.MeshBasicMaterial({
      color: 0xffa640,
      alphaMap: coneTex,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.coneMesh = new THREE.Mesh(new THREE.ConeGeometry(4.1, 6.8, 24, 1, true), this.coneMat);
    this.coneMesh.position.set(headWorldX, 3.4, headWorldZ);
    scene.add(this.coneMesh);

    // Audit Vision BESCOM power draw ring on ground
    this.auditRingMat = new THREE.MeshBasicMaterial({
      color: isTraceNode ? 0xf59e0b : 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.auditRing = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.24, 32), this.auditRingMat);
    this.auditRing.rotation.x = -Math.PI / 2;
    this.auditRing.position.set(headWorldX, 0.04, headWorldZ);
    this.auditRing.visible = false;
    scene.add(this.auditRing);
  }

  public update(
    playerPos: THREE.Vector3,
    auditVision: boolean,
    lockdownActive: boolean,
    time: number,
    dt: number,
  ): { detected: boolean; wattage: number } {
    const dist = Math.hypot(playerPos.x - this.light.position.x, playerPos.z - this.light.position.z);
    const { detected, targetWatt } = computeLampTargetWattage(dist);
    const targetIntensity = detected ? 98 : 42;

    const k = 1 - Math.exp(-6.5 * dt);
    const desiredColor = lockdownActive && this.isTraceNode && Math.sin(time * 9) > 0
      ? _crimsonColor
      : detected
        ? _surgicalWhite
        : _amberColor;

    this.currentColor.lerp(desiredColor, k);
    this.light.color.copy(this.currentColor);
    this.headMat.color.copy(this.currentColor);
    this.headMat.emissive.copy(this.currentColor);
    this.coneMat.color.copy(this.currentColor);

    this.light.intensity = THREE.MathUtils.lerp(this.light.intensity, targetIntensity, k);
    this.coneMat.opacity = THREE.MathUtils.lerp(this.coneMat.opacity, detected ? 0.14 : 0.075, k);
    this.wattage = THREE.MathUtils.lerp(this.wattage, targetWatt, 1 - Math.exp(-5.0 * dt));

    this.sensorDotMat.color.setHex(detected ? 0xf8fafc : this.isTraceNode ? 0xf59e0b : 0x10b981);

    this.auditRing.visible = auditVision;
    if (auditVision) {
      const pulse = 1 + Math.sin(time * 5 + this.pos.x * 0.4) * 0.08;
      this.auditRing.scale.set(pulse, pulse, 1);
      this.auditRingMat.color.setHex(detected || this.isTraceNode ? 0xf59e0b : 0x10b981);
    }

    return { detected, wattage: Math.round(this.wattage) };
  }
}
