import test from "node:test";
import assert from "node:assert/strict";
import { journey } from "../src/route.ts";
import {
  createState,
  hireWorker,
  sendAvailableWorkers,
  step,
  RESOURCES,
  START_MATERIALS,
  sendExpedition,
} from "../src/rules.ts";
test("continuous round trips including collection and drop off", () => {
  for (const resource of RESOURCES) {
    const s = createState();
    s.gold = 500;
    sendExpedition(s, resource);
    const trip = s.expeditions[0],
      stages = new Set<string>();
    let x = 160;
    for (let i = 0; i <= 10000; i++) {
      trip.remaining = trip.duration * (1 - i / 10000);
      const p = journey(trip);
      assert.ok(Math.abs(p.x - x) < 2);
      x = p.x;
      stages.add(p.label);
    }
    assert.equal(x, 160);
    for (const name of ["Подходит", "Собирает добычу", "В город", "Сдаёт груз"])
      assert(stages.has(name));
  }
});
test("independent journeys, speed and exact single delivery", () => {
  for (const speed of [1, 2, 4]) {
    const s = createState();
    s.gold = 500;
    s.speed = speed;
    for (const n of [0, 0.99]) hireWorker(s, "wood", () => n);
    assert.equal(sendAvailableWorkers(s), 2);
    const expected = s.expeditions.reduce((n, t) => n + t.reward, 0);
    const spent = s.expeditionSpent;
    s.paused = true;
    const snapshot = structuredClone(s);
    step(s, 2);
    assert.deepEqual(s, snapshot);
    s.paused = false;
    step(s, 1);
    assert.ok(Math.abs(s.time - speed) < 1e-6);
    for (let i = 0; i < 80; i++) step(s, 1);
    assert.equal(s.completedTrips, 2);
    assert.equal(s.gathered.wood, expected);
    assert.equal(s.expeditionSpent, spent);
  }
});
test("24 game hours reconcile inventory and gold", () => {
  const s = createState();
  s.gold = 500;
  s.speed = 4;
  let seed = 5;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const k of RESOURCES) hireWorker(s, k, rng);
  for (let i = 0; i < 10800; i++) {
    for (const w of s.workers)
      if (s.materials[w.profession] < 12) sendExpedition(s, w.profession, w.id);
    step(s, 2, rng);
    assert.equal(s.gold, 500 + s.earned - s.hireSpent - s.expeditionSpent);
    for (const k of RESOURCES)
      assert.equal(
        s.materials[k],
        START_MATERIALS[k] + s.gathered[k] - s.consumed[k],
      );
  }
  assert.ok(s.completedTrips > 100);
});
