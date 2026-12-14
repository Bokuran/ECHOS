// Artwork layout only. The economy and its phase durations are unchanged.
import { progress, type State, type Kind } from "./rules.ts";
export const CELL = 192;
export const FOOT = 172 / CELL;
export const FRAME_COUNT = 30;
export const ITEM_FRAME: Record<Kind | "ingot", number> = {
  sword: 21,
  armor: 22,
  ring: 23,
  ingot: 24,
};
const point = (x: number, y: number) => ({ x, y });
export const ART_STATIONS = {
  idle: point(205, 296),
  furnace: point(171, 278),
  anvil: point(221, 257),
  shelf: point(368, 285),
  bag: point(349, 295),
} as const;
export function forgeVisual(s: State) {
  const a = ART_STATIONS,
    d = a[s.craftDestination],
    p = Math.max(0, Math.min(1, progress(s)));
  let from = a.idle,
    to = a.idle,
    flip = false,
    frame = 0,
    carried: Kind | "ingot" | null = null;
  const walk = Math.floor(s.time * 8) % 4;
  switch (s.phase) {
    case "walkToFurnace":
      from = a.idle;
      to = a.furnace;
      flip = true;
      frame = 1 + walk;
      break;
    case "smelt":
      from = to = a.furnace;
      frame = 5 + Math.min(3, Math.floor(p * 4));
      break;
    case "carryToAnvil":
      from = a.furnace;
      to = a.anvil;
      frame = 13 + walk;
      carried = "ingot";
      break;
    case "forge": {
      from = to = a.anvil;
      const beat = (s.elapsed * 1.35) % 1;
      frame = beat < 0.25 ? 9 : beat < 0.56 ? 10 : 12;
      break;
    }
    case "stock":
      from = a.anvil;
      to = d;
      frame = 13 + walk;
      carried = s.kind;
      break;
    case "store":
      from = to = d;
      frame = 16;
      carried = s.kind;
      break;
    case "returnToIdle":
      from = d;
      to = a.idle;
      flip = true;
      frame = 1 + walk;
      break;
  }
  const x = from.x + (to.x - from.x) * p,
    y = from.y + (to.y - from.y) * p;
  return {
    x,
    y,
    frame,
    flip,
    carried,
    behindAnvil: y < 281 && x > 211 && x < 321,
    impact:
      s.phase === "forge" && frame === 12 && (s.elapsed * 1.35) % 1 < 0.73,
  };
}
export function customerVisual(x: number, slot: number) {
  const oldTarget = 454 + slot * 37,
    target = 459 + slot * 39;
  const q = (655 - x) / (655 - oldTarget);
  return {
    x: 620 + (target - 620) * q,
    y: 272 + (29 + slot * 5) * Math.max(0, Math.min(1, q)),
  };
}

export const ease = (x: number) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};
export const contact = { x: 263, y: 190 };
export const shelfPoint = (i: number) =>
  point(417 + (i % 2) * 50, 109 + Math.floor(i / 2) * 32);
export function heldItem(s: State) {
  const p = forgeVisual(s),
    q = progress(s);
  const hand = point(p.x + [14, 13, 16, 15][p.frame - 13], p.y - 57);
  const mix = (a: typeof hand, b: typeof hand, t: number) =>
    point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
  const metal = point(contact.x, 196);
  const to =
    s.craftDestination === "bag" ? point(357, 216) : shelfPoint(s.shelf.length);
  if (s.phase === "carryToAnvil") {
    const pos = mix(
      mix(point(135, 209), hand, ease(q * 3)),
      metal,
      ease((q - 0.7) / 0.3),
    );
    return { ...pos, scale: 0.43 - 0.09 * ease((q - 0.7) / 0.3) };
  }
  if (s.phase === "stock")
    return { ...mix(metal, hand, ease(q * 7)), scale: 0.55 };
  return { ...mix(hand, to, ease(q)), scale: 0.55 - 0.07 * ease(q) };
}
export function linePose(c: State["customers"][number]) {
  const age = c.aisleTime ?? 0,
    leaving = c.stage === "leave";
  const departure = (c.x - (454 + c.slot * 37)) / 78;
  const u = leaving ? 1 - departure : Math.min(1, age / 1.26);
  const walking = leaving || u < 1;
  const v = customerVisual(655 - 201 * ease(u), 0);
  const index = c.id % 4;
  const stride = [
    [1, 0, 2, 0],
    [0, 1, 2, 1],
    [1, 0, 2, 0],
    [0, 1, 2, 1],
  ][index];
  const inspecting = c.stage === "browse" && c.timer < 1.6 && c.timer > 0.26;
  const frame = walking
    ? 24 + index * 4 + stride[Math.floor(age * 8) % 4]
    : inspecting
      ? 27 + index * 4
      : [24, 40, 32, 41][index];
  return {
    ...v,
    index,
    frame,
    leaving,
    walking,
    inspecting,
    alpha: ease(u * 5),
  };
}
