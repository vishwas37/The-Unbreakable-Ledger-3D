import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampToWorldBounds,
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
