import test from "node:test";
import assert from "node:assert/strict";
import {
  activity,
  atlasKey,
  avatarScale,
  clips,
  footfall,
  jobs,
  visitors,
} from "../src/clips.ts";
import { linePose, forgeVisual, grip } from "../src/forge-art-layout.ts";
import { createState, step } from "../src/rules.ts";

test("locomotion uses four separate poses and stays out of inspect and transaction sequences", () => {
  for (const id of ["bran", ...visitors, ...jobs, "deer"]) {
    const c = clips[id];
    for (const name of ["walk", "parcel", "carry", "sneak"]) {
      if (!c[name]) continue;
      assert.equal(new Set(c[name]).size, 4, id + name);
      for (const action of ["inspect", "purchase", "work", "aim", "idle"])
        assert(!c[name].some((f) => c[action]?.includes(f)));
      assert.deepEqual(
        [0, 18, 36, 54, 72].map((n) => footfall(n)),
        [0, 1, 2, 3, 0],
      );
    }
  }
});
test("customer sequence separates checkout, hands-free walk and wrapped goods", () => {
  visitors.forEach((v, id) => {
    const c = {
      id,
      aisleTime: 0.6,
      stage: "enter" as const,
      kind: "armor" as const,
      name: v,
      budget: 90,
      x: 454,
      slot: 0,
      timer: 1,
      bought: false,
    };
    assert.equal(linePose(c).action, "walk");
    const at = { ...c, stage: "browse" as const, aisleTime: 5 };
    assert.equal(linePose(at).action, "inspect");
    const exit = { ...at, stage: "leave" as const };
    assert.equal(linePose(exit).action, "walk");
    assert.equal(linePose({ ...exit, bought: true }).action, "purchase");
    const p = linePose({ ...exit, x: 490, bought: true });
    assert.equal(p.action, "parcel");
    assert(!p.faceLeft);
    assert.equal(avatarScale(v), 0.76);
    for (const seq of Object.values(clips[v]))
      for (const f of seq) assert.equal(atlasKey(v, f), "motion");
  });
});
test("role-specific contacts, resource pickup, return and release", () => {
  jobs.forEach((job, r) => {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const w = Math.min(1, i / 1000);
      const a = activity(r, w, i, i >= 1000, Math.min(1, (2000 - i) / 1000));
      seen.add(a.action);
      assert(clips[job][a.action].includes(a.frame));
      if (a.impact) assert(r !== 2 && a.frame === r * 8 + 6);
      if (a.arrow) assert(r === 2 && a.frame === 22 && w >= 0.6 && w < 0.64);
    }
    assert.deepEqual(seen, new Set(Object.keys(clips[job])));
  });
});
test("Bran attaches goods at valid hand sockets and pause preserves the pose", () => {
  const s = createState();
  const seen = new Set<string>();
  for (let i = 0; i < 1100; i++) {
    step(s, 1 / 60, () => 0);
    const p = forgeVisual(s);
    seen.add(s.phase);
    if (p.carried) assert(grip(p.frame).every(Number.isFinite));
    s.paused = true;
    step(s, 1, () => 0);
    assert.deepEqual(forgeVisual(s), p);
    s.paused = false;
  }
  assert(seen.has("store") && seen.has("forge"));
});
