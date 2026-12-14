import { expeditionPose, type Expedition } from "./rules.ts";
export function journey(trip: Expedition) {
  const p = expeditionPose(trip),
    mine = trip.resource === "ore";
  const end = mine ? 1840 : 1330;
  const distance = p.travel * end;
  const work = p.stage === "gather" ? p.local : p.carrying ? 1 : 0;
  const x =
    p.progress === 1
      ? 160
      : 160 +
        distance +
        Math.min(1, work / 0.1) * Math.min(1, p.travel * 8) * 75;
  const label =
    p.stage === "outbound"
      ? distance < 320
        ? "У ворот"
        : mine && distance > 900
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
  return { ...p, x, work, label, end };
}
