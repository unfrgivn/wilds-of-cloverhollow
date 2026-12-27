import assert from 'node:assert/strict';
import {test} from 'vitest';
import {PLAZA_CENTER, PLAZA_SCALE, arrowAngle, mapPoint, moveInput, unmapPoint} from '../../../src/scene/campaign-math.js';

test('real plaza pixels and 3D world units round trip around the fountain', () => {
  assert.deepEqual(mapPoint(PLAZA_CENTER.x, PLAZA_CENTER.y), {x: 0, z: 0});
  assert.deepEqual(mapPoint(885 + PLAZA_SCALE * 2, 627 - PLAZA_SCALE * 3), {x: 2, z: -3});
  assert.deepEqual(unmapPoint(-1, 4), {x: 885 - PLAZA_SCALE, y: 627 + PLAZA_SCALE * 4});
});

test('camera orbit rotates input while preserving its magnitude', () => {
  assert.deepEqual(moveInput(1, 0, 0), {x: 1, y: 0});
  const side = moveInput(1, 0, Math.PI / 2);
  assert.ok(Math.abs(side.x) < 1e-9 && Math.abs(side.y + 1) < 1e-9);
  const diagonal = moveInput(1, 1, 0.73);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-9);
  assert.deepEqual(moveInput(0, 0, 2.1), {x: 0, y: 0});
});

test('waypoint arrow matches screen directions with and without orbit', () => {
  const near = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  assert.ok(near(arrowAngle(0, -1, 0)) < 1e-9, 'north points up');
  assert.ok(Math.abs(arrowAngle(1, 0, 0) - Math.PI / 2) < 1e-9, 'east points right');
  assert.ok(Math.abs(Math.abs(arrowAngle(0, 1, 0)) - Math.PI) < 1e-9, 'south points down');
  assert.ok(Math.abs(arrowAngle(0, -1, Math.PI / 2) - Math.PI / 2) < 1e-9, 'east-facing camera turns north right');
  assert.ok(Math.abs(arrowAngle(1, 0, Math.PI / 2) - Math.PI) < 1e-9, 'east target lies behind an east-facing camera');
});
