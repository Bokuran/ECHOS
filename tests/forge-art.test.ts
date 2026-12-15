import { atlasKey, clips } from "../src/clips.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createState, type Phase } from "../src/rules.ts";
import {
  forgeVisual,
  ART_STATIONS,
  ITEM_FRAME,
  CELL,
  FRAME_COUNT,
  customerVisual,
} from "../src/forge-art-layout.ts";
test("art routes share exact endpoints and return on foot for either destination", () => {
  for (const dest of ["shelf", "bag"] as const) {
    const s = createState();
    s.craftDestination = dest;
    const phases: Phase[] = [
      "idle",
      "walkToFurnace",
      "smelt",
      "carryToAnvil",
      "forge",
      "stock",
      "store",
      "returnToIdle",
      "idle",
    ];
    let prev: { x: number; y: number } | undefined;
    for (const phase of phases) {
      s.phase = phase;
      s.duration = 1;
      s.elapsed = 0;
      const start = forgeVisual(s);
      if (prev) assert.deepEqual({ x: start.x, y: start.y }, prev, phase);
      s.elapsed = 1;
      const end = forgeVisual(s);
      prev = { x: end.x, y: end.y };
      for (const { frame } of [start, end]) {
        if (atlasKey("bran", frame) === "motion")
          assert.ok(
            (phase === "forge"
              ? clips.bran.hammer
              : phase === "idle"
                ? clips.bran.idle
                : phase === "store" || phase === "stock"
                  ? clips.bran.place
                  : []
            ).includes(frame),
          );
        else assert.ok(frame >= 0 && frame < FRAME_COUNT);
      }
    }
    assert.deepEqual(prev, ART_STATIONS.idle);
  }
});
test("four work and carry strips have valid frames and actual carried item", () => {
  const s = createState();
  s.duration = 1;
  s.phase = "smelt";
  for (let i = 0; i < 4; i++) {
    s.elapsed = i * 0.25;
    assert.equal(forgeVisual(s).frame, 5 + i);
  }
  s.phase = "carryToAnvil";
  assert.equal(forgeVisual(s).carried, "ingot");
  s.phase = "stock";
  s.kind = "armor";
  assert.equal(forgeVisual(s).carried, "armor");
  s.phase = "returnToIdle";
  assert.equal(forgeVisual(s).carried, null);
  assert.equal(forgeVisual(s).flip, true);
  assert.equal(CELL, 192);
  assert.deepEqual(ITEM_FRAME, { sword: 21, armor: 22, ring: 23, ingot: 24 });
});
test("customer path follows the new doorway and counter", () => {
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(customerVisual(655, i), { x: 620, y: 272 });
    assert.deepEqual(customerVisual(454 + i * 37, i), {
      x: 459 + i * 39,
      y: 301 + i * 5,
    });
  }
});
