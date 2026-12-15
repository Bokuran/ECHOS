import { blink, footfall, clips, visitors, sample } from "./clips.ts";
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
  anvil: point(218, 235),
  shelf: point(385, 278),
  bag: point(349, 295),
} as const;
export function forgeVisual(s: State) {
  const a = ART_STATIONS,
    d = a[s.craftDestination],
    p = Math.max(0, Math.min(1, progress(s)));
  let from = a.idle,
    to = a.idle,
    flip = false,
    frame = blink("bran", s.time),
    carried: Kind | "ingot" | null = null;
  const bran = clips.bran;
  const travel =
    s.phase === "stock" && s.craftDestination === "shelf"
      ? Math.min(1, p / 0.88)
      : p;
  const walk = () =>
    footfall(Math.hypot(to.x - from.x, to.y - from.y) * travel, 19);
  switch (s.phase) {
    case "walkToFurnace":
      from = a.idle;
      to = a.furnace;
      flip = true;
      frame = bran.walk[walk()];
      break;
    case "smelt":
      from = to = a.furnace;
      frame = 5 + Math.min(3, Math.floor(p * 4));
      break;
    case "carryToAnvil":
      from = a.furnace;
      to = a.anvil;
      frame = bran.carry[walk()];
      carried = "ingot";
      break;
    case "forge": {
      from = to = a.anvil;
      const beat = (s.elapsed * 1.35) % 1;
      frame =
        bran.hammer[beat < 0.25 ? 0 : beat < 0.56 ? 1 : beat < 0.74 ? 2 : 3];
      break;
    }
    case "stock":
      from = a.anvil;
      to = d;
      frame =
        s.craftDestination === "shelf" && p >= 0.88
          ? sample(bran.place, (p - 0.88) / 0.24)
          : bran.carry[walk()];
      carried = s.kind;
      break;
    case "store":
      from = to = d;
      frame =
        s.craftDestination === "bag" ? 16 : sample(bran.place, 0.5 + p * 0.74);
      carried = s.kind;
      break;
    case "returnToIdle":
      from = d;
      to = a.idle;
      flip = true;
      frame = bran.walk[walk()];
      break;
  }
  const x = from.x + (to.x - from.x) * travel,
    y =
      s.phase === "stock"
        ? from.y + (to.y - from.y) * ease(travel / 0.39)
        : s.phase === "carryToAnvil"
          ? from.y + (to.y - from.y) * ease(travel / 0.86)
          : from.y + (to.y - from.y) * travel;
  return {
    x,
    y,
    frame,
    flip,
    carried,
    behindAnvil: y < 281 && x > 211 && x < 321,
    impact:
      s.phase === "forge" && frame === 44 && (s.elapsed * 1.35) % 1 < 0.73,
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
export const contact = { x: 275, y: 190 };
export const shelfPoint = (i: number) =>
  point(417 + (i % 2) * 45, 170 - Math.floor(i / 2) * 31);
export const grip = (n: number) =>
  n >= 117
    ? [
        [18, -60],
        [22, -75],
        [28, -95],
        [32, -109],
      ][n - 117]
    : [
        [14, -57],
        [13, -57],
        [16, -57],
        [15, -57],
      ][n - 13];
export function heldItem(s: State) {
  const p = forgeVisual(s),
    q = progress(s);
  const [dx, dy] = grip(p.frame);
  const hand = point(p.x + dx, p.y + dy);
  const mix = (a: typeof hand, b: typeof hand, t: number) =>
    point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
  const metal = point(contact.x, 196);
  const to =
    s.craftDestination === "bag" ? point(357, 216) : shelfPoint(s.shelf.length);
  if (s.phase === "carryToAnvil") {
    const pos = mix(hand, metal, ease((q - 0.7) / 0.3));
    return { ...pos, scale: 0.43 - 0.09 * ease((q - 0.7) / 0.3) };
  }
  if (s.phase === "stock")
    return { ...mix(metal, hand, ease(q * 12)), scale: 0.55 };
  return {
    ...mix(hand, to, ease(p.frame === 16 ? q : (q - 0.68) / 0.32)),
    scale: 0.55 - 0.07 * ease(q),
  };
}
export function linePose(c: State["customers"][number]) {
  const age = c.aisleTime ?? 0,
    leaving = c.stage === "leave";
  const departure = (c.x - (454 + c.slot * 37)) / 78;
  const purchase = leaving && c.bought && departure < 0.28;
  const exit = c.bought ? Math.max(0, (departure - 0.28) / 0.72) : departure;
  const u = leaving ? 1 - exit : Math.min(1, age / 1.26);
  const walking = !purchase && (leaving || u < 1);
  const v = customerVisual(655 - 201 * ease(u), 0);
  const index = c.id % 4;
  const inspecting =
    !walking && c.stage === "browse" && c.timer < 1.6 && c.timer > 0.26;
  const action = purchase
    ? "purchase"
    : walking
      ? leaving && c.bought
        ? "parcel"
        : "walk"
      : inspecting
        ? "inspect"
        : "idle";
  const frames = clips[visitors[index]][action];
  const frame =
    action === "idle"
      ? blink(visitors[index], age)
      : walking
        ? frames[footfall(leaving ? v.x - 459 : 620 - v.x, 17)]
        : sample(
            frames,
            purchase
              ? departure / 0.28
              : inspecting
                ? (1.6 - c.timer) / 1.34
                : 0,
          );
  return {
    ...v,
    index,
    frame,
    leaving,
    walking,
    inspecting,
    action,
    faceLeft: !leaving || purchase,
    alpha: ease(u * 5),
  };
}
