import test from "node:test";
import assert from "node:assert/strict";
import {
  createState,
  step,
  RESOURCES,
  hireWorker,
  sendAvailableWorkers,
  sendExpedition,
} from "../src/rules.ts";
import {
  linePose,
  heldItem,
  contact,
  shelfPoint,
  forgeVisual,
} from "../src/forge-art-layout.ts";
import {
  landscape,
  visibleParty,
  journey,
  cameraTarget,
} from "../src/route.ts";

test("doorway is reserved FIFO with no two-way traffic or double entry", () => {
  for (const speed of [1, 2, 4]) {
    const s = createState();
    s.speed = speed;
    const exits = new Set<number>();
    let last = 0,
      waiting = 0;
    for (let i = 0; i < 12000; i++) {
      step(s, 1 / 60, () => 0);
      const visible = s.customers.filter((c) => linePose(c).alpha > 0);
      assert(visible.length <= 1);
      waiting += s.customers.filter((c) => !c.aisleTime).length;
      for (const c of visible) {
        assert(c.id >= last);
        last = c.id;
        const v = linePose(c);
        assert(v.x >= 459 && v.x <= 620 && v.y >= 272 && v.y <= 301);
        if (v.leaving) exits.add(c.id);
      }
    }
    assert(waiting > 0 && exits.size > 35);
  }
});
test("grip and release match ingot and shelf anchors", () => {
  const s = createState();
  s.duration = 1;
  s.phase = "carryToAnvil";
  s.elapsed = 1;
  const ingot = heldItem(s);
  assert.equal(ingot.x, contact.x);
  assert.equal(ingot.y, contact.y + 6);
  s.phase = "forge";
  s.elapsed = 0.46;
  const hit = forgeVisual(s);
  assert(hit.impact);
  // Lower hammer face in the registered 192px cell, relative to Bran’s feet.
  assert.equal(hit.frame, 44);
  assert.equal(hit.x + 57, contact.x);
  assert.equal(hit.y - 45, contact.y);
  s.phase = "store";
  s.elapsed = 1;
  const item = heldItem(s);
  assert.deepEqual({ x: item.x, y: item.y }, shelfPoint(0));
});
test("camera layers cover the viewport across all six locations, including distant sites", () => {
  for (const k of RESOURCES)
    for (let cam = 0; cam <= 2650; cam++) {
      let edge = 0;
      for (const l of landscape(cam, k)) {
        assert(l.x - 352 <= edge);
        edge = l.x + 352;
      }
      assert(edge >= 640);
    }
});
test("same-route assignments have stable places and the shared road shows other professions", () => {
  const s = createState();
  s.gold = 4000;
  for (const k of RESOURCES) assert.equal(visibleParty([], k, 0).length, 0);
  for (const k of [...RESOURCES, "wood"] as const) hireWorker(s, k, () => 0);
  sendAvailableWorkers(s);
  sendExpedition(s, "wood");
  assert.equal(visibleParty(s.expeditions, "wood", 0).length, 5);
  const woods = s.expeditions.filter((t) => t.resource === "wood");
  for (const t of s.expeditions) t.remaining = t.duration / 2;
  const cam = cameraTarget(journey(woods[0]).worldX);
  const crew = visibleParty(s.expeditions, "wood", cam);
  assert.equal(crew.length, 3);
  assert.equal(new Set(crew.map((w) => w.worldX)).size, 3);
  assert.deepEqual(visibleParty(woods.slice(1), "wood", cam), crew.slice(1));
  for (const t of s.expeditions) {
    let last = journey(t).worldX;
    for (let j = 1; j <= 5000; j++) {
      t.remaining = t.duration * (0.5 - j / 10000);
      let x = journey(t).worldX;
      assert(Math.abs(x - last) < 2);
      last = x;
    }
  }
});
