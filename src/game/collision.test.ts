import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampToWorldBounds,
  advancePlayer,
  segmentEntry,
  isPointInConeXZ,
  resolveCircleBoxesXZ,
  segmentIntersectsAABBXZ,
} from './collision';

test('resolveCircleBoxesXZ pushes overlapping player circle outside box', () => {
  const pos = { x: 0.2, z: 0 };
  const boxes = [{ minX: -1, maxX: 0, minZ: -2, maxZ: 2 }];
  const hit = resolveCircleBoxesXZ(pos, 0.5, boxes);
  assert.equal(hit, true);
  assert.ok(pos.x >= 0.499, `expected pos.x >= 0.5, got ${pos.x}`);
});

test('resolveCircleBoxesXZ pushes out when center is deeply inside box', () => {
  const pos = { x: 0.9, z: 0 };
  const boxes = [{ minX: -1, maxX: 1, minZ: -2, maxZ: 2 }];
  const hit = resolveCircleBoxesXZ(pos, 0.4, boxes);
  assert.equal(hit, true);
  assert.ok(Math.abs(pos.x - 1.4) < 0.001, `expected pos.x near 1.4, got ${pos.x}`);
});

test('clampToWorldBounds respects perimeter limits', () => {
  const pos = { x: 99, z: -120 };
  clampToWorldBounds(pos, -20, 32, -46, 24);
  assert.equal(pos.x, 32);
  assert.equal(pos.z, -46);
});

test('isPointInConeXZ detects points inside SUV headlight cone and rejects behind', () => {
  const cosHalf = Math.cos(Math.PI / 6); // 30 deg half angle
  assert.equal(isPointInConeXZ(0, 0, 1, 0, 10, 0, 18, cosHalf), true);
  assert.equal(isPointInConeXZ(0, 0, 1, 0, 10, 12, 18, cosHalf), false);
  assert.equal(isPointInConeXZ(0, 0, 1, 0, -5, 0, 18, cosHalf), false);
  assert.equal(isPointInConeXZ(0, 0, 1, 0, 25, 0, 18, cosHalf), false);
});

test('segmentIntersectsAABBXZ correctly detects blue tin cover occlusion', () => {
  const tinWall = { minX: 7, maxX: 21, minZ: -2.8, maxZ: -2.2 };
  // Line crossing the tin wall
  assert.equal(segmentIntersectsAABBXZ(12, 4, 12, -8, tinWall), true);
  // Line parallel on same side of tin wall
  assert.equal(segmentIntersectsAABBXZ(12, 4, 18, 4, tinWall), false);
});

test('accelerating, turning and braking cover the same distance at different frame rates', () => {
  const run = (fps: number) => {
    const p = { x: 0, z: 0 };
    const v = { x: 0, z: 0 };
    for (const target of [{ x: 7.6, z: 0 }, { x: 0, z: -4.4 }, { x: 0, z: 0 }]) {
      for (let i = 0; i < fps / 2; i++) advancePlayer(p, v, target, 1 / fps, []);
    }
    assert.ok(p.x > 3.7 && p.z < -1.9 && Math.hypot(v.x, v.z) < 0.001);
    return p;
  };
  const slow = run(30), fast = run(144);
  assert.ok(Math.hypot(slow.x - fast.x, slow.z - fast.z) < 1e-6);
});

test('sprints slide on thin walls and pushing straight into one produces no footsteps', () => {
  const wall = [{ minX: 1, maxX: 1.1, minZ: -8, maxZ: 8 }];
  const p = { x: 0, z: 0 };
  const v = { x: 0, z: 0 };
  advancePlayer(p, v, { x: 5, z: -5 }, 0.5, wall);
  assert.ok(Math.abs(p.x - 0.58) < 1e-6 && p.z < -2 && Math.abs(v.x) < 1e-6);
  const speed = advancePlayer(p, v, { x: 7, z: 0 }, 0.05, wall);
  assert.ok(speed > 0);
  v.z = 0;
  assert.ok(advancePlayer(p, v, { x: 7, z: 0 }, 0.05, wall) < 1e-6);
});

test('camera segment finds near face in both directions and misses open space', () => {
  const wall = { minX: 1, maxX: 2, minZ: -1, maxZ: 1 };
  assert.equal(segmentEntry(0, 0, 4, 0, wall), 0.25);
  assert.equal(segmentEntry(4, 0, 0, 0, wall), 0.5);
  assert.equal(segmentEntry(0, 2, 4, 2, wall), Infinity);
});
