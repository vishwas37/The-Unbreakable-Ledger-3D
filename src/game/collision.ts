export interface AABB2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Vec2XZ {
  x: number;
  z: number;
}

/**
 * Pure circle-vs-AABB resolution on the XZ ground plane.
 * Mutates `pos` in place and returns whether a collision occurred.
 */
export function resolveCircleBoxesXZ(pos: Vec2XZ, radius: number, boxes: AABB2D[]): boolean {
  let collided = false;
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        // Center is inside box; push out via shortest axis
        const penLeft = Math.abs(pos.x - box.minX);
        const penRight = Math.abs(box.maxX - pos.x);
        const penTop = Math.abs(pos.z - box.minZ);
        const penBottom = Math.abs(box.maxZ - pos.z);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) pos.x = box.minX - radius;
        else if (minPen === penRight) pos.x = box.maxX + radius;
        else if (minPen === penTop) pos.z = box.minZ - radius;
        else pos.z = box.maxZ + radius;
      }
    }
  }
  return collided;
}

/**
 * Clamp position smoothly within outdoor playable perimeter bounds.
 */
export function clampToWorldBounds(pos: Vec2XZ, minX: number, maxX: number, minZ: number, maxZ: number): void {
  pos.x = Math.max(minX, Math.min(maxX, pos.x));
  pos.z = Math.max(minZ, Math.min(maxZ, pos.z));
}

/**
 * Checks whether `point` lies inside a horizontal cone originating at `origin`
 * pointing along unit direction (`dirX`, `dirZ`).
 */
export function isPointInConeXZ(
  originX: number,
  originZ: number,
  dirX: number,
  dirZ: number,
  pointX: number,
  pointZ: number,
  range: number,
  cosHalfAngle: number,
): boolean {
  const vx = pointX - originX;
  const vz = pointZ - originZ;
  const distSq = vx * vx + vz * vz;
  if (distSq > range * range) return false;
  if (distSq < 1e-6) return true;
  const dist = Math.sqrt(distSq);
  const dot = (vx * dirX + vz * dirZ) / dist;
  return dot >= cosHalfAngle;
}

/**
 * Checks if segment A->B intersects a 2D AABB (slab test) for headlight occlusion.
 */
export function segmentIntersectsAABBXZ(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: AABB2D,
): boolean {
  return segmentEntry(ax, az, bx, bz, box) <= 1;
}

// Fraction along the segment at first contact, or Infinity for a miss.
export function segmentEntry(ax: number, az: number, bx: number, bz: number, box: AABB2D): number {
  const dx = bx - ax;
  const dz = bz - az;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (ax < box.minX || ax > box.maxX) return Infinity;
  } else {
    const invD = 1 / dx;
    let t1 = (box.minX - ax) * invD;
    let t2 = (box.maxX - ax) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return Infinity;
  }

  if (Math.abs(dz) < 1e-8) {
    if (az < box.minZ || az > box.maxZ) return Infinity;
  } else {
    const invD = 1 / dz;
    let t1 = (box.minZ - az) * invD;
    let t2 = (box.maxZ - az) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return Infinity;
  }

  return tMin;
}

// Integrate exponential acceleration exactly between contacts. Short steps keep
// even a sprint from crossing a thin obstacle in a slow frame.
export function advancePlayer(
  p: Vec2XZ, velocity: Vec2XZ, target: Vec2XZ, dt: number, boxes: AABB2D[],
): number {
  const steps = Math.ceil(dt * 120);
  if (!steps) return 0;
  const h = dt / steps;
  const response = target.x || target.z ? 12 : 22;
  const blend = -Math.expm1(-response * h);
  let travel = 0;
  for (let i = 0; i < steps; i++) {
    const x = p.x, z = p.z;
    const dvX = (target.x - velocity.x) * blend;
    const dvZ = (target.z - velocity.z) * blend;
    p.x += target.x * h - dvX / response;
    p.z += target.z * h - dvZ / response;
    velocity.x += dvX;
    velocity.z += dvZ;
    const wantedX = p.x, wantedZ = p.z;
    resolveCircleBoxesXZ(p, 0.42, boxes);
    clampToWorldBounds(p, -16, 26, -39.5, 14.5);
    // Remove inward momentum only, preserving sliding along the surface.
    const nx = p.x - wantedX, nz = p.z - wantedZ;
    const dot = velocity.x * nx + velocity.z * nz;
    if (dot < 0) {
      const projection = dot / (nx * nx + nz * nz);
      velocity.x -= nx * projection;
      velocity.z -= nz * projection;
    }
    travel += Math.hypot(p.x - x, p.z - z);
  }
  return travel / dt;
}
