export const visitors = ["merchant", "knight", "archer", "maid"] as const;
export const jobs = ["wood", "ore", "hunt"] as const;
export const titles: Record<string, string> = {
  bran: "Бран",
  merchant: "Торговец",
  knight: "Рыцарь",
  archer: "Лучница",
  maid: "Горожанка",
  wood: "Лесник",
  ore: "Шахтёр",
  hunt: "Охотница",
  deer: "Оленёнок",
  flame: "Горн",
};
export const actions: Record<string, string> = {
  idle: "Ожидание",
  walk: "Ходьба",
  inspect: "Осмотр",
  purchase: "Покупка",
  parcel: "С покупкой",
  smelt: "Плавка",
  tongs: "Клещи",
  hammer: "Ковка",
  carry: "Переноска",
  place: "Укладка",
  prepare: "Замах",
  work: "Удар",
  gather: "Сбор",
  unload: "Разгрузка",
  sneak: "Подкрадывание",
  aim: "Прицеливание",
  shoot: "Выстрел",
  graze: "Пасётся",
  flee: "Прыжок",
  burn: "Пламя",
};
export type Sequence = Record<string, number[]>;
const four = (n: number) => [n, n + 1, n + 2, n + 3];
export const clips: Record<string, Sequence> = {
  bran: {
    idle: four(154),
    walk: four(1),
    smelt: [5, 6],
    tongs: [6, 7, 8],
    hammer: [9, 42, 44, 45],
    carry: four(13),
    place: four(117),
  },
  flame: { burn: four(17) },
};
visitors.forEach((key, i) => {
  const rest = 138 + 4 * i,
    look = 27 + i * 4;
  clips[key] = {
    idle: four(138 + i * 4),
    walk: four(64 + 4 * i),
    inspect: [rest, look, look, rest],
    purchase: four(121 + i * 4),
    parcel: four(80 + 4 * i),
  };
});
jobs.forEach((key, i) => {
  const rest = 8 * i + 4,
    up = rest + 1,
    hit = rest + 2;
  const gather = four(96 + 4 * i);
  clips[key] = {
    idle: four([158, 162, 60][i]),
    walk: four(i * 8),
    ...(i === 2
      ? { sneak: four(108), aim: [rest, up], shoot: [up, hit, rest] }
      : { prepare: [rest, up], work: [up, hit, rest] }),
    gather,
    carry: four(48 + 4 * i),
    unload: [...gather].reverse(),
  };
});
clips.deer = {
  idle: [3],
  walk: four(112),
  graze: [3, 137, 137, 3],
  flee: [19],
};
export const avatarScale = (id: string) =>
  id === "bran"
    ? 1
    : id === "flame"
      ? 1.1
      : id === "deer"
        ? 76 / 144
        : visitors.some((v) => v === id)
          ? 0.76
          : 112 / 144;
export const atlasKey = (id: string, n: number) =>
  (id === "bran" && n < 30) || id === "flame"
    ? "echos-forge-atlas"
    : id === "deer" && n < 64
      ? "world"
      : "motion";
export const sample = (frames: number[], phase: number) =>
  frames[Math.floor(Math.max(0, Math.min(0.999999, phase)) * frames.length)];
export function footfall(distance: number, step = 18) {
  return Math.floor(Math.abs(distance) / step) % 4;
}
export function blink(key: string, clock: number) {
  const t = (clock + 3.1) % 3.1;
  return clips[key].idle[t < 1.6 ? 0 : t < 1.68 ? 1 : t < 1.78 ? 2 : 3];
}
export function activity(
  role: number,
  work: number,
  distance: number,
  returning: boolean,
  travel: number,
  clock = 0,
) {
  const key = jobs[role],
    actions = clips[key];
  const stride = footfall(distance);
  let action = "idle",
    frame = blink(key, clock),
    phase = 0;
  if (returning) {
    if (travel < 0.105) {
      action = "unload";
      phase = 1 - travel / 0.105;
      frame = sample(actions.unload, phase);
    } else {
      action = "carry";
      frame = actions.carry[3 - stride];
    }
  } else if (work < 0.1) {
    action = role === 2 && work > 0 ? "sneak" : "walk";
    frame = actions[action][stride];
  } else if (work >= 0.83) {
    action = "gather";
    phase = (work - 0.83) / 0.17;
    frame = sample(actions.gather, phase);
  } else if (work < 0.76) {
    phase = (((work - 0.1) / 0.66) * 8) % 1;
    if (role === 2) {
      if (work > 0.33 && work < 0.7) {
        action = work < 0.6 ? "aim" : "shoot";
        frame = work < 0.6 ? actions.aim[1] : actions.shoot[1];
      }
    } else if (phase > 0.16 && phase < 0.86) {
      action = phase < 0.53 ? "prepare" : "work";
      frame = phase < 0.53 ? actions.prepare[1] : actions.work[1];
    }
  }
  return {
    action,
    frame,
    phase,
    impact: action === "work" && phase < 0.77,
    arrow: action === "shoot" && work < 0.64,
  };
}
