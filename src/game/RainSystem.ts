import * as THREE from 'three';

/**
 * Diagonal monsoon rain streaks centered around the player position.
 * Uses LineSegments for crisp rain streak silhouettes without allocations per frame.
 */
export class RainSystem {
  private readonly count: number;
  private readonly lines: THREE.LineSegments;
  private readonly positions: Float32Array;
  private readonly speeds: Float32Array;

  constructor(scene: THREE.Scene, count = 900) {
    this.count = count;
    this.positions = new Float32Array(count * 6);
    this.speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 64;
      const y = Math.random() * 24;
      const z = (Math.random() - 0.5) * 64;
      const spd = 19 + Math.random() * 9;
      this.speeds[i] = spd;
      const idx = i * 6;
      this.positions[idx] = x;
      this.positions[idx + 1] = y;
      this.positions[idx + 2] = z;
      this.positions[idx + 3] = x + 0.06;
      this.positions[idx + 4] = y - 0.65;
      this.positions[idx + 5] = z + 0.04;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xa5c0de,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.lines = new THREE.LineSegments(geo, mat);
    this.lines.frustumCulled = false;
    scene.add(this.lines);
  }

  public update(playerPos: THREE.Vector3, dt: number): void {
    const pos = this.positions;
    for (let i = 0; i < this.count; i++) {
      const idx = i * 6;
      let y = pos[idx + 1] - this.speeds[i] * dt;
      if (y < 0.2) {
        y = 22 + Math.random() * 4;
      }
      const x = pos[idx];
      const z = pos[idx + 2];
      pos[idx + 1] = y;
      pos[idx + 3] = x + 0.07;
      pos[idx + 4] = y - 0.72;
      pos[idx + 5] = z + 0.04;
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.lines.position.set(playerPos.x, 0, playerPos.z);
  }
}

interface ShardItem {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  px: number;
  py: number;
  pz: number;
  scale: number;
}

const _dummy = new THREE.Object3D();

/**
 * Zero-GC pooled particle burst for quartz glass shards and electrical UPS sparks.
 */
export class ParticlePool {
  private readonly mesh: THREE.InstancedMesh;
  private readonly items: ShardItem[] = [];
  private cursor = 0;
  private readonly capacity: number;
  private readonly mat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene, capacity = 64) {
    this.capacity = capacity;
    const geo = new THREE.OctahedronGeometry(0.06, 0);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < capacity; i++) {
      this.items.push({
        active: false,
        life: 0,
        maxLife: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        px: 0,
        py: -100,
        pz: 0,
        scale: 0,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, new THREE.Color(0xe0f2fe));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    scene.add(this.mesh);
  }

  public burst(origin: THREE.Vector3, count: number, colorHex: number, speed = 4.2): void {
    const color = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const it = this.items[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;
      it.active = true;
      it.life = 0;
      it.maxLife = 0.55 + Math.random() * 0.55;
      it.px = origin.x;
      it.py = origin.y;
      it.pz = origin.z;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.85);
      it.vx = Math.cos(angle) * spd;
      it.vy = 1.8 + Math.random() * 3.8;
      it.vz = Math.sin(angle) * spd;
      it.rx = Math.random() * 6;
      it.ry = Math.random() * 6;
      it.rz = Math.random() * 6;
      it.scale = 0.65 + Math.random() * 1.1;
      this.mesh.setColorAt(this.cursor === 0 ? this.capacity - 1 : this.cursor - 1, color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.capacity; i++) {
      const it = this.items[i];
      if (!it.active) continue;
      dirty = true;
      it.life += dt;
      if (it.life >= it.maxLife) {
        it.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      it.vy -= 11.5 * dt;
      it.px += it.vx * dt;
      it.py += it.vy * dt;
      it.pz += it.vz * dt;
      if (it.py < 0.04) {
        it.py = 0.04;
        it.vy *= -0.35;
        it.vx *= 0.65;
        it.vz *= 0.65;
      }
      it.rx += 7 * dt;
      it.ry += 5 * dt;
      const fade = 1 - it.life / it.maxLife;
      _dummy.position.set(it.px, it.py, it.pz);
      _dummy.rotation.set(it.rx, it.ry, it.rz);
      _dummy.scale.setScalar(it.scale * Math.max(0.1, fade));
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
