import { expeditionPose, type Expedition, type Resource } from "./rules.ts";
export const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
export const role = { wood: 0, ore: 1, leather: 2 };
export function journey(trip: Expedition) {
  const p = expeditionPose(trip),
    mine = trip.resource === "ore",
    lane = trip.lane ?? 0;
  const end = (mine ? 1840 : 1330) + (trip.site ?? 0) * 185;
  const work = p.stage === "gather" ? clamp(p.local) : p.carrying ? 1 : 0;
  // End the walk before setting down the bundle. Keep the simulation ETA unchanged.
  const travel = p.carrying ? clamp((p.travel - 0.105) / 0.895) : p.travel;
  const distance = travel * end;
  const advance = 75 * smooth(work / 0.1);
  const x =
    p.progress === 1 ? 160 : 160 + distance + advance * smooth(travel * 5);
  const spread = lane * 88 * (1 - smooth((distance - 630) / 650));
  const worldX = x + spread;
  const y = 287 + lane * 8;
  const label =
    p.stage === "outbound"
      ? worldX < 580
        ? "У ворот"
        : mine && worldX > 1105
          ? "Вход в шахту"
          : "В дороге"
      : p.carrying
        ? distance < 120
          ? "Сдаёт груз"
          : "В город"
        : work < 0.1
          ? "Подходит"
          : work > 0.83
            ? "Собирает добычу"
            : {
                wood: "Рубит дерево",
                ore: "Добывает руду",
                leather: "Охотится",
              }[trip.resource];
  return { ...p, x, worldX, y, work, label, end, siteX: 160 + end + 75 };
}
export const cameraTarget = (x: number) => Math.max(0, x - 272);
// Each strip is 704px wide with a 144px feather at the junction.
export function landscape(cam: number, k: Resource) {
  const tiles = ["gate", "road", ...(k === "ore" ? ["entry"] : []), k, k, k, k];
  return tiles
    .map((key, i) => ({
      key,
      x: 352 + i * 560 - cam,
      y: key === "entry" || key === "ore" ? 190 : 168,
    }))
    .filter((t) => t.x > -352 && t.x < 992);
}
export function visibleParty(trips: Expedition[], k: Resource, cam: number) {
  const party = trips
    .map((trip) => ({ trip, ...journey(trip) }))
    .filter(
      (p) =>
        (p.trip.resource === k || (p.worldX < 1150 && cam < 1150)) &&
        p.worldX > cam - 400 &&
        p.worldX < cam + 800,
    )
    .sort((a, b) => a.y - b.y);
  // Two depth lanes meet on the common road. Move aside before passing,
  // keep the same lane priority and never displace a worker at a tool contact.
  const offsets = party.map(() => 0);
  for (let i = 0; i < party.length; i++)
    for (let j = i + 1; j < party.length; j++) {
      const a = party[i],
        b = party[j];
      const near = 1 - smooth((Math.abs(a.worldX - b.worldX) - 30) / 100);
      const weight = (p: typeof a) =>
        p.trip.resource === k ? 1 : 1 - smooth((p.worldX - 1020) / 130);
      const separation =
        Math.max(0, 53 - (b.y - a.y)) * near * weight(a) * weight(b);
      if (a.stage !== "gather")
        offsets[i] -= separation * (b.stage === "gather" ? 1 : 0.5);
      if (b.stage !== "gather")
        offsets[j] += separation * (a.stage === "gather" ? 1 : 0.5);
    }
  party.forEach((p, i) => {
    p.y = Math.max(263, Math.min(337, p.y + offsets[i]));
  });
  return party.sort((a, b) => a.y - b.y);
}
