import assert from 'node:assert/strict';
import { WALL, TARGET_R, TARGET_COUNT, spawn, hitIndex, score } from './aim.js';

// Six spawns stay on the wall and keep clear of each other.
const targets = [];
for (let n = 0; n < TARGET_COUNT; n++) targets.push(spawn(targets));
for (const t of targets) {
    assert.ok(t.x >= WALL.x + TARGET_R && t.x <= WALL.x + WALL.w - TARGET_R);
    assert.ok(t.y >= WALL.y + TARGET_R && t.y <= WALL.y + WALL.h - TARGET_R);
}
for (const a of targets) for (const b of targets) {
    if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > TARGET_R * 3);
}

// A shot on the edge of a target hits, a shot just outside misses.
const two = [{ x: 500, y: 300 }, { x: 600, y: 300 }];
assert.equal(hitIndex(two, 600 + TARGET_R, 300), 1);
assert.equal(hitIndex(two, 500, 300 + TARGET_R + 1), -1);

assert.deepEqual(score(3, 4, [400, 500, 600]), { hits: 3, accuracy: 75, ttk: 500 });
assert.deepEqual(score(0, 0, []), { hits: 0, accuracy: 0, ttk: 0 });
console.log('aim ok');
