import { World, role, url } from "./world";
import { journey } from "./route";
let follow: number | null | undefined;
let detail: number | undefined;
import Phaser from "phaser";
import {
  createState,
  step,
  upgrade,
  upgradeCost,
  canUpgrade,
  progress,
  smithPose,
  reservedShelfSlots,
  RECIPES,
  RESOURCES,
  RESOURCE_NAMES,
  EXPEDITIONS,
  RESUPPLY_RESERVE,
  recipeCost,
  idleReason,
  expeditionBlockReason,
  sendExpedition,
  hireCost,
  canHire,
  hireWorker,
  CLASS_NAMES,
  activeExpedition,
  sendAvailableWorkers,
  selectWorker,
  workerStats,
  workerBusy,
  expeditionQuote,
  reserveItem,
  listItem,
  equipItem,
  unequipItem,
  ITEM_STAT,
  STAT_NAMES,
  KINDS,
  MAX_WORKERS,
  type Item,
  type Destination,
  type Resource,
  type Kind,
  type State,
} from "./rules";
import { ForgeArt, forgeItemIcon } from "./forge-art";
import "./style.css";
import "./realm.css";
const W = 640,
  H = 360;
let state: State = createState();
type Tab = "forge" | "trips" | "workers" | "bag" | "shop";
let activeTab: Tab = "forge";
let watchResource: Resource = "wood";
let bagFilter: Kind | "all" = "all";
const tabs: Tab[] = ["forge", "trips", "workers", "bag", "shop"];
const el = (id: string) => document.getElementById(id)!;
const hex = (c: number) => c;
const palette = [0x8c9b81, 0xa695bc, 0xc0a270, 0x829caa, 0xb17e73];
const names: Record<Kind, string> = {
  sword: "меч",
  armor: "броню",
  ring: "перстень",
};
const phases = {
  idle: "Ожидание",
  walkToFurnace: "Идёт к печи",
  smelt: "Плавит слиток",
  carryToAnvil: "Несёт слиток к наковальне",
  forge: "Кует предмет",
  stock: "Несёт готовую вещь",
  store: "Укладывает предмет",
  returnToIdle: "Возвращается к наковальне",
};
function fill(
  g: Phaser.GameObjects.Graphics,
  c: number,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 1,
) {
  g.fillStyle(hex(c), alpha);
  g.fillRect(Math.round(x), Math.round(y), w, h);
}
function ellipse(
  g: Phaser.GameObjects.Graphics,
  c: number,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 1,
) {
  g.fillStyle(c, alpha);
  g.fillEllipse(x, y, w, h);
}
function line(
  g: Phaser.GameObjects.Graphics,
  c: number,
  x: number,
  y: number,
  x2: number,
  y2: number,
  width = 1,
) {
  g.lineStyle(width, c, 1);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x2, y2);
  g.strokePath();
}
function item(
  g: Phaser.GameObjects.Graphics,
  k: Kind,
  x: number,
  y: number,
  z = 1,
) {
  const r = (c: number, dx: number, dy: number, w: number, h: number) =>
    fill(g, c, x + dx * z, y + dy * z, w * z, h * z);
  if (k === "sword") {
    r(0x9ca9aa, -2, -19, 4, 26);
    r(0xe3e6cf, -2, -19, 1, 25);
    r(0xc69b56, -8, 6, 16, 3);
    r(0x7d492c, -2, 9, 4, 9);
    r(0xc69b56, -3, 17, 6, 3);
  } else if (k === "armor") {
    r(0x52646b, -11, -13, 22, 25);
    r(0x9aafb1, -16, -11, 32, 8);
    r(0xb5c4c0, -10, -12, 20, 19);
    r(0x677c83, -7, -13, 14, 4);
    r(0x576a75, -9, 4, 18, 3);
    r(0xa98250, -12, 10, 24, 3);
  } else {
    ellipse(g, 0xe6bc69, x, y, 18 * z, 18 * z);
    ellipse(g, 0x4c3827, x, y, 12 * z, 12 * z);
    r(0x78b5bb, -4, -12, 8, 7);
    r(0xbce7df, -3, -12, 3, 3);
  }
}
function person(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  c: number,
  walking: boolean,
  t: number,
  smith = false,
  hammer = false,
  facing: 1 | -1 = 1,
) {
  const bob = walking
    ? Math.round(Math.sin(t * 11) * 2)
    : smith
      ? Math.round(Math.sin(t * 2) * 0.7)
      : 0;
  const foot = walking ? Math.round(Math.sin(t * 9) * 4) : 0;
  const p = (color: number, dx: number, dy: number, w: number, h: number) =>
    fill(g, color, x + (facing === 1 ? dx : -dx - w), y + dy + bob, w, h);
  ellipse(g, 0x151514, x, y, 32, 8, 0.55);
  p(0x292628, -10, -21, 8, 16 + foot);
  p(0x292628, 2, -21, 8, 16 - foot);
  p(0x503d31, -13, -6 + foot, 12, 6);
  p(0x503d31, 2, -6 - foot, 12, 6);
  p(0x302d28, -15, -47, 30, 30);
  p(c, -13, -45, 26, 27);
  p(c, -20, -42, 7, 18);
  p(c, 13, -42, 7, 18);
  p(0xc69a75, -19, -25, 7, 7);
  p(0xc69a75, 13, -25, 7, 7);
  p(0x6a4731, -10, -66, 20, 21);
  p(0xd0a47c, -9, -63, 18, 17);
  p(0xf0c298, -7, -62, 5, 7);
  p(0x43332a, -10, -66, 20, 5);
  p(0x3c3028, 4, -55, 2, 2);
  if (smith) {
    p(0x71492f, -9, -44, 18, 27);
    p(0xa47549, -6, -43, 12, 23);
    p(0x503726, -9, -19, 18, 3);
    p(0x815b3a, -9, -50, 18, 6);
    if (hammer) {
      const a = Math.sin(t * 10) * 1.0;
      const hx = x + 18 + Math.cos(a) * 21,
        hy = y - 37 + Math.sin(a) * 24;
      line(g, 0xa67c4e, x + 17, y - 30, hx, hy, 4);
      fill(g, 0xaeb4b1, hx - 6, hy - 8, 14, 9);
      fill(g, 0xd1d2c7, hx - 6, hy - 8, 14, 2);
    }
  } else {
    p(0x464035, -14, -65, 28, 5);
    p(c, -10, -70, 20, 6);
    p(0x9f865f, -10, -20, 20, 3);
  }
}
// The same Phaser renderer observes a route; no second simulation or canvas.
class ForgeScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Graphics;
  private live!: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.Text[] = [];
  private world!: World;
  private lastHud = 0;
  private art?: ForgeArt;
  constructor() {
    super("forge");
  }
  preload() {
    ForgeArt.preload(this);
    World.preload(this);
  }
  create() {
    this.world = new World(this);
    this.background = this.add.graphics();
    this.live = this.add.graphics().setDepth(1);
    if (ForgeArt.available(this)) {
      this.art = new ForgeArt(this);
      this.background.setVisible(false);
      el("visual-version").textContent = "ЛЕТОПИСЬ · 0.8.1";
    } else this.drawRoom();
    const text = (x: number, y: number, s: string, size = 10) =>
      this.add
        .text(x, y, s, {
          fontFamily: "monospace",
          fontSize: `${size}px`,
          color: "#e4c594",
          stroke: "#211c18",
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(2);
    if (!this.art) {
      text(90, 67, "ПЕЧЬ");
      text(254, 67, "НАКОВАЛЬНЯ");
      text(458, 67, "ВИТРИНА");
      text(595, 67, "ВХОД");
      text(350, 216, "СУНДУК", 8);
    }
    for (let i = 0; i < 3; i++) this.labels.push(text(0, 0, "", 9));
    el("engine").textContent = "Phaser " + Phaser.VERSION;
    renderUI();
  }
  drawRoom() {
    const g = this.background;
    fill(g, 0x272728, 0, 0, W, H);
    fill(g, 0x363332, 0, 0, W, 250);
    for (let y = 26; y < 242; y += 22) {
      for (let x = -30; x < W; x += 46) {
        const xx = x + (Math.floor(y / 22) % 2) * 23;
        fill(g, (x + y) % 3 === 0 ? 0x403b36 : 0x393631, xx, y, 44, 20);
        fill(g, 0x2d2c29, xx, y + 20, 44, 2);
      }
    }
    fill(g, 0x42322b, 0, 0, W, 29);
    fill(g, 0x6d5038, 0, 23, W, 6);
    for (const x of [8, 183, 371, 550, 628]) {
      fill(g, 0x352820, x, 29, 12, 225);
      fill(g, 0x6d4b31, x + 2, 29, 4, 225);
    }
    fill(g, 0x514132, 0, 248, W, 112);
    for (let y = 248; y < H; y += 18) {
      fill(g, 0x342b24, 0, y, W, 2);
      for (let x = y % 36 === 0 ? 0 : -35; x < W; x += 72) {
        fill(g, 0x6a533b, x + 1, y + 2, 70, 15);
        fill(g, 0x785e42, x + 4, y + 3, 42, 1);
        fill(g, 0x49392d, x, y, 2, 18);
      }
    }
    // Furnace and soot-stained chimney.
    fill(g, 0x222423, 58, 29, 63, 85);
    for (let y = 36; y < 110; y += 14) fill(g, 0x4e4b42, 61, y, 57, 11);
    fill(g, 0x363a36, 30, 112, 123, 127);
    fill(g, 0x666456, 40, 120, 103, 109);
    fill(g, 0x4d4e46, 48, 127, 87, 94);
    for (let y = 128; y < 226; y += 18) {
      fill(g, 0x777368, 43, y, 16, 14);
      fill(g, 0x777368, 126, y, 14, 14);
    }
    fill(g, 0x161b1c, 62, 151, 59, 61);
    fill(g, 0x22201d, 68, 143, 47, 10);
    fill(g, 0x111618, 70, 163, 43, 48);
    fill(g, 0x95836b, 30, 229, 123, 9);
    // Tool rack and anvil.
    fill(g, 0x514031, 206, 92, 128, 63);
    fill(g, 0x795b3e, 208, 92, 124, 5);
    for (let x = 220; x < 324; x += 24) {
      line(g, 0x9a825d, x, 103, x, 141, 3);
      fill(g, 0x919b97, x - 7, 102, 14, 8);
    }
    fill(g, 0x5d402c, 239, 221, 35, 39);
    fill(g, 0x8e6945, 242, 222, 7, 36);
    fill(g, 0x353c3d, 228, 206, 60, 15);
    fill(g, 0x9caba8, 221, 199, 76, 8);
    fill(g, 0x667474, 230, 207, 54, 10);
    fill(g, 0x353d40, 250, 214, 21, 10);
    // Counter and merchandise rack.
    fill(g, 0x231e19, 398, 82, 129, 130);
    fill(g, 0x64472f, 402, 83, 121, 7);
    fill(g, 0x61452f, 401, 87, 7, 124);
    fill(g, 0x61452f, 517, 87, 7, 124);
    for (const y of [145, 198]) {
      fill(g, 0x8c6947, 405, y, 115, 7);
      fill(g, 0x493322, 405, y + 7, 115, 5);
    }
    fill(g, 0x37291e, 396, 216, 135, 49);
    fill(g, 0x906744, 391, 211, 145, 9);
    for (let x = 405; x < 525; x += 25) {
      fill(g, 0x765034, x, 222, 19, 38);
      fill(g, 0x503a29, x, 224, 2, 32);
    }
    // Open doorway and street.
    fill(g, 0x1d282c, 560, 94, 67, 155);
    fill(g, 0x46584e, 568, 143, 51, 106);
    fill(g, 0x293d39, 568, 161, 51, 88);
    fill(g, 0x82775c, 568, 233, 51, 16);
    fill(g, 0x6b4c34, 554, 87, 8, 164);
    fill(g, 0x6b4c34, 624, 87, 8, 164);
    fill(g, 0x79553b, 554, 87, 78, 9);
    // Personal inventory chest, separate from the sale display.
    fill(g, 0x342c21, 327, 232, 46, 19);
    fill(g, 0x75583b, 330, 225, 40, 9);
    fill(g, 0x947047, 330, 234, 40, 15);
    fill(g, 0xc3a36a, 330, 234, 40, 2);
    fill(g, 0x59432e, 334, 227, 4, 22);
    fill(g, 0x59432e, 362, 227, 4, 22);
    fill(g, 0xd1ad6f, 347, 234, 6, 6);
    // Lanterns.
    for (const x of [166, 351, 538]) {
      line(g, 0x9e7950, x, 36, x, 71, 2);
      ellipse(g, 0xf2a64e, x, 81, 35, 48, 0.09);
      fill(g, 0x4e3825, x - 8, 71, 16, 20);
      fill(g, 0xe9a64c, x - 5, 75, 10, 13);
      fill(g, 0xffd98a, x - 3, 77, 5, 8);
    }
  }
  update(_time: number, delta: number) {
    step(state, Math.min(delta / 1000, 0.1));
    if (activeTab === "workers") {
      this.art?.hide();
      this.background.setVisible(false);
      this.labels.forEach((l) => l.setVisible(false));
      this.world.draw(this.live, state, watchResource, follow, delta / 1000);
      if (_time - this.lastHud > 200) {
        renderUI();
        this.lastHud = _time;
      }
      return;
    }
    this.world.hide();
    if (activeTab !== "forge") {
      this.art?.hide();
      if (_time - this.lastHud > 200) {
        renderUI();
        this.lastHud = _time;
      }
      return;
    }
    if (this.art) {
      this.background.setVisible(false);
      this.labels.forEach((l) => l.setVisible(false));
      this.art.draw(state, this.live);
      if (_time - this.lastHud > 200) {
        renderUI();
        this.lastHud = _time;
      }
      return;
    }
    this.background.setVisible(true);
    const s = state,
      g = this.live,
      t = s.time;
    g.clear();
    // Warm flickering embers and glowing ingot.
    const flicker = (Math.sin(t * 9) + 1) / 2;
    ellipse(g, 0xf19740, 91, 182, 115, 106, 0.08 + flicker * 0.05);
    fill(g, 0xb84724, 71, 196, 42, 12);
    for (let i = 0; i < 7; i++) {
      const h = 10 + Math.round((Math.sin(t * 7 + i * 2) + 1) * 7);
      fill(g, i % 2 ? 0xf9ac4b : 0xe67834, 73 + i * 5, 199 - h, 5, h);
      fill(g, 0xffd88a, 73 + i * 5, 200 - h / 2, 3, h / 2);
    }
    if (s.phase === "smelt") {
      fill(g, 0xf7a654, 82, 186, 18, 7);
      fill(g, 0xffdd95, 82, 186, 18, 2);
    }
    if (s.phase === "forge") {
      fill(g, 0xeb9c51, 246, 193, 23, 5);
      fill(g, 0xffd692, 246, 192, 23, 2);
      for (let i = 0; i < 13; i++) {
        const f = (t * 2 + i * 0.13) % 1;
        const dx = (i % 2 ? 1 : -1) * f * (12 + i * 2);
        fill(
          g,
          i % 3 ? 0xffbe5b : 0xffe6a3,
          258 + dx,
          192 - f * 34 + f * f * 20,
          2,
          2,
          1 - f,
        );
      }
    }
    const pose = smithPose(s),
      sx = pose.x;
    person(
      g,
      sx,
      268,
      0x617b85,
      pose.walking,
      t,
      true,
      s.phase === "forge",
      pose.facing,
    );
    if (pose.carrying === "ingot") {
      const ix = sx + pose.facing * 19;
      ellipse(g, 0xee8d45, ix, 239, 24, 15, 0.2);
      fill(g, 0xc77943, ix - 7, 235, 14, 7);
      fill(g, 0xffcf82, ix - 7, 235, 14, 2);
    }
    if (pose.carrying === "item")
      item(g, s.kind, sx + pose.facing * 19, 233, 0.65);
    s.shelf.forEach((v, i) =>
      item(g, v.kind, 424 + (i % 3) * 38, 126 + Math.floor(i / 3) * 53, 0.8),
    );
    const customers = [...s.customers].sort((a, b) => a.slot - b.slot);
    customers.forEach((c, i) => {
      const y = 300 + c.slot * 11;
      person(
        g,
        c.x,
        y,
        palette[c.id % palette.length],
        c.stage !== "browse",
        t + c.id,
        false,
        false,
        c.stage === "enter" ? -1 : 1,
      );
      if (c.bought && c.stage === "leave")
        item(g, c.kind, c.x + 20, y - 25, 0.5);
      const l = this.labels[i];
      l.setPosition(c.x, y - 81)
        .setText(
          c.stage === "browse"
            ? "Ищет " + names[c.kind]
            : c.bought
              ? "+ Покупка"
              : "",
        )
        .setVisible(true);
    });
    this.labels.slice(customers.length).forEach((l) => l.setVisible(false));
    s.expeditions.forEach((trip, i) => {
      const q = 1 - trip.remaining / trip.duration;
      if (q < 0.18 || q > 0.82) {
        const returning = q > 0.82;
        const travel = returning ? (q - 0.82) / 0.18 : q / 0.18;
        const ex = returning ? 655 - travel * 100 : 555 + travel * 100;
        const w = s.workers.find((w) => w.id === trip.workerId),
          y = 345 - (i % 5) * 11,
          x = ex - (i % 3) * 15;
        const colors: Record<Resource, number> = {
          wood: 0x819d68,
          ore: 0x97a8c0,
          leather: 0xb38a5f,
        };
        person(g, x, y, w ? colors[w.profession] : 0x897e56, true, t + 0.3 + i);
        if (w) {
          if (w.gear.sword) item(g, "sword", x + 18, y - 28, 0.55);
          if (w.gear.armor) fill(g, 0x9aafb1, x - 8, y - 42, 16, 19);
          if (w.gear.ring) ellipse(g, 0xe6bc69, x - 17, y - 26, 5, 5);
        } else person(g, x - 22, y - 3, 0x637b58, true, t + 0.9);
        if (returning) {
          fill(g, 0x92704a, x - 5, y - 32, 14, 13);
          fill(g, 0xc0a575, x - 4, y - 31, 12, 4);
        }
      }
    });
    if (s.saleFlash > 0)
      ellipse(g, 0xffd181, 461, 232, 140, 51, 0.13 * s.saleFlash);
    if (_time - this.lastHud > 200) {
      renderUI();
      this.lastHud = _time;
    }
  }
}
const resourceIcons = { wood: 22, leather: 28, ore: 24 };
function initExpeditionUI() {
  el("materials").innerHTML = RESOURCES.map(
    (k) =>
      `<div class="material" id="material-${k}"><small><img class="mini" src="${url(resourceIcons[k])}"> ${RESOURCE_NAMES[k]}</small><b id="amount-${k}">0</b></div>`,
  ).join("");
  el("routes").innerHTML = RESOURCES.map(
    (k) =>
      `<article class="route-card" id="route-${k}"><b><img class="vista" src="${url(k)}">${EXPEDITIONS[k].name}</b><small>${CLASS_NAMES[k]} · ${RESOURCE_NAMES[k]}</small><div class="route-agents" id="agents-${k}"></div></article>`,
  ).join("");
  el("routes").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-dispatch]",
    );
    if (!b || b.disabled) return;
    const [k, id] = b.dataset.dispatch!.split(":");
    sendExpedition(state, k as Resource, id === "base" ? null : Number(id));
    renderUI();
  };
  el("dispatch-all").onclick = () => {
    sendAvailableWorkers(state);
    renderUI();
  };
}
function renderSupply() {
  const s = state;
  for (const k of RESOURCES) {
    el("amount-" + k).textContent = String(s.materials[k]);
    el("material-" + k).classList.toggle("empty-stock", s.materials[k] === 0);
    const agents = [
      { id: null as number | null, name: "Базовый отряд" },
      ...s.workers
        .filter((w) => w.profession === k)
        .map((w) => ({ id: w.id, name: w.name })),
    ];
    el("route-" + k).classList.toggle(
      "active-route",
      s.expeditions.some((t) => t.resource === k),
    );
    markup(
      "agents-" + k,
      agents
        .map((agent) => {
          const id = agent.id === null ? "base" : String(agent.id),
            key = k + "-" + id,
            trip = activeExpedition(s, agent.id),
            active = trip?.resource === k;
          const q = active ? trip! : expeditionQuote(s, k, agent.id),
            reason = expeditionBlockReason(s, k, agent.id);
          return `<div class="route-agent ${active ? "agent-active" : ""}"><b>${agent.name}</b><small>+${q.reward} ${RESOURCE_NAMES[k].toLowerCase()} · ${q.duration} с · ${q.cost} ◈</small><button data-dispatch="${k}:${id}" ${reason ? "disabled" : ""}>${active ? "В пути…" : "Отправить · " + q.cost + " ◈"}</button>${active ? `<small id="eta-${key}"></small><div class="bar"><i id="progress-${key}"></i></div>` : `<div class="route-note">${trip ? "В другой локации" : (reason ?? "Готов к вылазке")}</div>`}</div>`;
        })
        .join(""),
    );
  }
  for (const trip of s.expeditions) {
    const key =
      trip.resource + "-" + (trip.workerId === null ? "base" : trip.workerId);
    el("eta-" + key).textContent =
      `${journey(trip).label} · ${Math.max(1, Math.ceil(trip.remaining))} с`;
    el("progress-" + key).style.width =
      `${100 * (1 - trip.remaining / trip.duration)}%`;
  }
  el("trip-count").textContent = `Завершено: ${s.completedTrips}`;
  el("trip-status").textContent =
    `В пути: ${s.expeditions.length} из ${s.workers.length + 1} отрядов · свободно: ${s.workers.length + 1 - s.expeditions.length}`;
  (el("dispatch-all") as HTMLButtonElement).disabled = !s.workers.some(
    (w) => !expeditionBlockReason(s, w.profession, w.id),
  );
  el("recipe-cost").textContent =
    s.selection === "auto"
      ? "Авто: случайный предмет из доступных рецептов."
      : recipeCost(s.selection);
  el("reserve").textContent =
    `Выручка: ${s.earned} ◈ · вылазки: ${s.expeditionSpent} ◈ · наём: ${s.hireSpent} ◈. Для найма и улучшения сохраняется резерв ${RESUPPLY_RESERVE} ◈ на снабжение.`;
  document.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach((b) => {
    if (b.dataset.kind !== "auto") b.title = recipeCost(b.dataset.kind as Kind);
  });
}
const markupCache = new Map<string, string>();
function markup(id: string, html: string) {
  if (markupCache.get(id) !== html) {
    el(id).innerHTML = html;
    markupCache.set(id, html);
  }
}
const slots: Record<Kind, string> = {
  sword: "Оружие",
  armor: "Броня",
  ring: "Аксессуар",
};
function itemBonus(i: Item) {
  return `+${i.bonus} ${STAT_NAMES[ITEM_STAT[i.kind]].toLowerCase()}`;
}
function itemLine(i: Item) {
  return `<span class="ico common-ico">${forgeItemIcon(i.kind, RECIPES[i.kind].icon)}</span><div class="item-detail"><b>${RECIPES[i.kind].name}</b><small>Обычное · ${itemBonus(i)}</small><span class="price">${i.price} ◈</span></div>`;
}
function renderWorkers() {
  const s = state,
    selected = s.workers.find((w) => w.id === s.selectedWorker);
  el("worker-count").textContent = `${s.workers.length}/${MAX_WORKERS}`;
  document.querySelectorAll<HTMLButtonElement>("[data-hire]").forEach((b) => {
    const k = b.dataset.hire as Resource;
    b.disabled = !canHire(s);
    b.textContent = `${CLASS_NAMES[k]} · ${hireCost(s)} ◈`;
  });
  el("hire-note").textContent =
    s.workers.length >= MAX_WORKERS
      ? "Все места заняты."
      : `Случайные базовые параметры 2–5. Мест: ${s.workers.length}/${MAX_WORKERS}. После найма должно остаться ${RESUPPLY_RESERVE} ◈ на снабжение.`;
  markup(
    "workers",
    `<article class="worker-card ${selected ? "" : "chosen"}"><div class="worker-title"><span class="worker-portrait"><img src="${url(27)}"></span><div><b>Базовые рабочие</b><small>Без найма и экипировки</small></div></div><div class="worker-stats"><span>Обычная добыча</span><span>Обычная скорость</span></div><button data-worker="base" class="${selected ? "" : "active"}">${selected ? "Снять выбор" : "Без выбора"}</button></article>` +
      s.workers
        .map((w) => {
          const v = workerStats(w),
            busy = workerBusy(s, w.id),
            chosen = s.selectedWorker === w.id,
            q = expeditionQuote(s, w.profession, w.id),
            reason = expeditionBlockReason(s, w.profession, w.id);
          return `<article class="worker-card ${chosen ? "chosen" : ""}"><div class="worker-title"><span class="worker-portrait"><img src="${url(role[w.profession])}"></span><div><b>${CLASS_NAMES[w.profession]} ${w.name}</b><small>Обычное · ${busy ? "На вылазке" : "Свободен"}</small></div></div><div class="worker-stats">${(["strength", "endurance", "agility"] as const).map((k) => `<span>${STAT_NAMES[k]} <b>${v[k]}</b>${v[k] > w.base[k] ? ` <small>(+${v[k] - w.base[k]})</small>` : ""}</span>`).join("")}</div><div class="gear-slots">${KINDS.map(
            (k) => {
              const i = w.gear[k];
              return `<div class="gear-slot"><small>${slots[k]}</small><b>${i ? RECIPES[k].name : "Пусто"}</b>${i ? `<small>${itemBonus(i)}</small><button data-unequip="${w.id}:${k}" ${busy ? "disabled" : ""}>Снять</button>` : ""}</div>`;
            },
          ).join(
            "",
          )}</div><div class="worker-route"><small>${EXPEDITIONS[w.profession].name}</small><b>+${q.reward} · ${q.duration} с · ${q.cost} ◈</b></div><button data-send-worker="${w.id}" ${reason ? "disabled" : ""}>${busy ? "В пути…" : "Отправить · " + q.cost + " ◈"}</button><button data-follow="${w.id}" ${busy?"":"disabled"}>Наблюдать</button><button data-worker="${w.id}" class="${chosen ? "active" : ""}">${chosen ? "Открыть экипировку" : "Экипировать"}</button></article>`;
        })
        .join(""),
  );
  el("bag-count").textContent = String(s.bag.length);
  const canEquip = !!selected && !workerBusy(s, selected.id),
    canList = s.shelf.length + reservedShelfSlots(s) < 6;
  markup(
    "gear-target",
    '<option value="base">Выбрать помощника</option>' +
      s.workers
        .map(
          (w) =>
            `<option value="${w.id}">${CLASS_NAMES[w.profession]} ${w.name}${workerBusy(s, w.id) ? " · в пути" : ""}</option>`,
        )
        .join(""),
  );
  const target = el("gear-target") as HTMLSelectElement;
  const targetValue = selected ? String(selected.id) : "base";
  if (target.value !== targetValue) target.value = targetValue;
  const visible = s.bag.filter(
    (i) => bagFilter === "all" || i.kind === bagFilter,
  );
  document.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((b) => {
    b.classList.toggle("active", b.dataset.filter === bagFilter);
    b.setAttribute("aria-pressed", String(b.dataset.filter === bagFilter));
  });
  markup(
    "bag",
    visible.length
      ? visible
          .map((i) => {
            const old = selected?.gear[i.kind];
            const diff = i.bonus - (old?.bonus ?? 0);
            const comparison = selected
              ? `<span class="item-compare ${diff < 0 ? "weaker" : ""}">${old ? "Надето: +" + old.bonus + " · " : ""}${diff > 0 ? "+" : ""}${diff} к текущему бонусу</span>`
              : "";
            return detail !== i.id
              ? `<button class="tile" data-detail="${i.id}">${forgeItemIcon(i.kind, "")}<b>+${i.bonus}</b></button>`
              : `<article class="item inventory-item"><button data-detail="0">×</button>${itemLine(i)}${comparison}<div class="item-actions"><button data-equip="${i.id}" ${canEquip ? "" : "disabled"}>${selected?.gear[i.kind] ? "Заменить" : "Надеть"}</button><button data-list="${i.id}" ${canList ? "" : "disabled"}>На продажу</button></div></article>`;
          })
          .join("")
      : s.bag.length
        ? '<div class="empty">Нет вещей этого типа.</div>'
        : '<div class="empty">Инвентарь пуст. Выбери «В инвентарь» перед ковкой или отложи товар с витрины.</div>',
  );
  document
    .querySelectorAll<HTMLButtonElement>("[data-destination]")
    .forEach((b) =>
      b.classList.toggle("active", b.dataset.destination === s.destination),
    );
}
function initWorkers() {
  el("hire-classes").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-hire]",
    );
    if (!b || b.disabled) return;
    hireWorker(state, b.dataset.hire as Resource);
    renderUI();
  };
  el("workers").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (!b || b.disabled) return;
    if (b.dataset.follow) {
      const w = state.workers.find((w) => w.id === Number(b.dataset.follow))!;
      party(false);
      follow = w.id;
      watchResource = w.profession;
      el("field-mount").scrollIntoView({ block: "center" });
    }
    if (b.dataset.sendWorker) {
      const w = state.workers.find(
        (w) => w.id === Number(b.dataset.sendWorker),
      );
      if (w && sendExpedition(state, w.profession, w.id)) {
        watchResource = w.profession;
        follow = w.id;
        party(false);
        window.scrollTo(0, 0);
      }
    }
    if (b.dataset.worker !== undefined) {
      selectWorker(
        state,
        b.dataset.worker === "base" ? null : Number(b.dataset.worker),
      );
      if (b.dataset.worker !== "base") showTab("bag");
    }
    if (b.dataset.unequip) {
      const [id, k] = b.dataset.unequip.split(":");
      unequipItem(state, Number(id), k as Kind);
    }
    renderUI();
  };
  (el("gear-target") as HTMLSelectElement).onchange = (e) => {
    const v = (e.target as HTMLSelectElement).value;
    selectWorker(state, v === "base" ? null : Number(v));
    renderUI();
  };
  el("bag-filters").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-filter]",
    );
    if (!b) return;
    bagFilter = b.dataset.filter as Kind | "all";
    renderUI();
  };
  el("bag").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (!b || b.disabled) return;
    if (b.dataset.detail) detail = Number(b.dataset.detail) || undefined;
    if (b.dataset.equip && state.selectedWorker !== null)
      equipItem(state, state.selectedWorker, Number(b.dataset.equip));
    if (b.dataset.list) listItem(state, Number(b.dataset.list));
    renderUI();
  };
  el("shelf").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-reserve]",
    );
    if (!b) return;
    reserveItem(state, Number(b.dataset.reserve));
    renderUI();
  };
  document.querySelectorAll<HTMLButtonElement>("[data-destination]").forEach(
    (b) =>
      (b.onclick = () => {
        state.destination = b.dataset.destination as Destination;
        renderUI();
      }),
  );
}
function navCount(id: string, n: number) {
  const e = el(id);
  e.textContent = String(n);
  e.hidden = n === 0;
}
function showTab(tab: Tab) {
  if (!tabs.includes(tab)) return;
  activeTab = tab;
  for (const name of tabs) {
    const panel = el("screen-" + name),
      button = el("tab-" + name);
    panel.hidden = name !== tab;
    panel.inert = name !== tab;
    if (name === tab) {
      button.setAttribute("aria-current", "page");
    } else button.removeAttribute("aria-current");
  }
  const mount = el(tab === "workers" ? "field-mount" : "forge-mount");
  if (
    (tab === "workers" || tab === "forge") &&
    el("game").parentElement !== mount
  ) {
    mount.appendChild(el("game"));
    game.scale.refresh();
  }
  window.scrollTo(0, 0);
  renderUI();
}
function party(team: boolean) {
  el("screen-workers").classList.toggle("team", team);
  el("team").classList.toggle("active", team);
  el("live").classList.toggle("active", !team);
}
function initNavigation() {
  el("live").onclick = () => party(false);
  el("team").onclick = () => party(true);
  el("motion").onchange = (e) =>
    document.body.classList.toggle(
      "still",
      (e.target as HTMLInputElement).checked,
    );
  document.querySelectorAll<HTMLButtonElement>("[data-path]").forEach(
    (b) =>
      (b.onclick = () => {
        el("routes").dataset.place = b.dataset.path;
        for (const x of el("paths").children)
          x.classList.toggle("active", x === b);
      }),
  );

  el("watch-status").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-track]",
    );
    if (b) {
      follow = Number(b.dataset.track) || null;
      renderUI();
    }
  };
  el("settings").onclick = () => (el("prefs") as HTMLDialogElement).showModal();
  document
    .querySelectorAll(".nav-icon")
    .forEach(
      (e, i) =>
        (e.innerHTML = '<img src="' + url([26, 22, 0, 27, 24][i]) + '">'),
    );
  document.querySelectorAll<HTMLElement>("[data-kind]").forEach((b) => {
    const k = b.dataset.kind as Kind;
    if (RECIPES[k])
      b.innerHTML = forgeItemIcon(k, "") + b.textContent!.slice(2);
  });

  document.querySelectorAll<HTMLButtonElement>("[data-watch]").forEach(
    (b) =>
      (b.onclick = () => {
        follow = undefined;
        watchResource = b.dataset.watch as Resource;
        renderUI();
      }),
  );
  el("watch-pause").onclick = () => {
    state.paused = !state.paused;
    renderUI();
  };
  document
    .querySelectorAll<HTMLButtonElement>("[data-tab]")
    .forEach((b) => (b.onclick = () => showTab(b.dataset.tab as Tab)));
  document
    .querySelectorAll<HTMLButtonElement>("[data-jump]")
    .forEach((b) => (b.onclick = () => showTab(b.dataset.jump as Tab)));
}
function renderUI() {
  renderSupply();
  renderWorkers();
  const s = state;
  const watching = s.expeditions.filter((t) => t.resource === watchResource);
  const current = watching.find((t) => t.workerId === follow) ?? watching[0];
  const position = current ? journey(current).worldX - 160 : 0;
  el("location").textContent =
    position < 420
      ? "Городские ворота"
      : position < 960
        ? "Загородная дорога"
        : watchResource === "ore" && position < 1520
          ? "Вход в шахту"
          : EXPEDITIONS[watchResource].name;
  el("watch-speed").textContent = "×" + s.speed;
  el("watch-pause").textContent = s.paused ? "Продолжить" : "Пауза";
  document.querySelectorAll<HTMLButtonElement>("[data-watch]").forEach((b) => {
    b.classList.toggle("active", b.dataset.watch === watchResource);
    b.setAttribute("aria-pressed", String(b.dataset.watch === watchResource));
  });
  markup(
    "watch-status",
    s.expeditions
      .filter((t) => t.resource === watchResource)
      .map((t) => {
        return `<div class="watch-agent"><button data-track="${t.workerId ?? 0}" class="${current === t ? "active" : ""}">${t.workerName}</button><span>${journey(t).label} · ${Math.ceil(t.remaining)} с</span><small>Добыча: ${t.reward}</small></div>`;
      })
      .join("") ||
      '<div class="empty">На этом маршруте пока никого нет. Отправь помощника.</div>',
  );
  markup(
    "wallet",
    [
      ["Золото", s.gold],
      ["Продано", s.sold],
      ["Репутация", s.reputation],
      ["Ур. кузницы", s.level],
    ]
      .map(([k, v]) => `<div class="stat"><small>${k}</small><b>${v}</b></div>`)
      .join(""),
  );
  markup(
    "quick-resources",
    RESOURCES.map(
      (k) =>
        `<span><img class="mini" src="${url(resourceIcons[k])}"> ${RESOURCE_NAMES[k]} <b>${s.materials[k]}</b></span>`,
    ).join(""),
  );
  navCount("nav-trips", s.expeditions.length);
  navCount("nav-bag", s.bag.length);
  navCount("nav-shop", s.shelf.length);
  el("supply-shortcut").hidden =
    s.phase !== "idle" || !idleReason(s).startsWith("Не хватает");
  el("status").textContent =
    (s.paused ? "Пауза · " : "") +
    (s.phase === "idle"
      ? idleReason(s)
      : (s.phase === "stock"
          ? "Несёт " + (s.craftDestination === "bag" ? "в сундук" : "к витрине")
          : phases[s.phase]) +
        " · " +
        RECIPES[s.kind].name +
        " · " +
        Math.floor(progress(s) * 100) +
        "%");
  el("progress").style.width = `${progress(s) * 100}%`;
  el("count").textContent = `${s.shelf.length}/6`;
  markup(
    "shelf",
    s.shelf.length
      ? s.shelf
          .map(
            (i) =>
              `<div class="item shelf-item">${itemLine(i)}<button data-reserve="${i.id}">Отложить</button></div>`,
          )
          .join("")
      : '<div class="empty">Витрина пуста. Кузнец готовит новый товар.</div>',
  );
  el("income").textContent = "Выручка · " + s.earned + " ◈";
  markup(
    "customers",
    s.customers.length
      ? s.customers
          .map(
            (c) =>
              `<div class="person"><div><b>${c.name}</b><small>${!c.aisleTime ? "В очереди" : c.stage === "enter" ? "Входит" : c.stage === "browse" ? "Ищет " + names[c.kind] : c.bought ? "Уходит с покупкой" : "Уходит без покупки"} · ${c.budget} ◈</small></div></div>`,
          )
          .join("")
      : '<div class="empty">Ждём посетителей.</div>',
  );
  markup("log", s.logs.map((l) => `<p>${l}</p>`).join(""));
  el("pause").textContent = s.paused ? "Продолжить" : "Пауза";
  const up = el("upgrade") as HTMLButtonElement;
  up.disabled = !canUpgrade(s);
  up.textContent =
    s.level >= 5 ? "Макс. уровень" : `Улучшить · ${upgradeCost(s)} ◈`;
  el("debug").textContent =
    `Создано: ${s.crafted} · Первая продажа: ${s.firstSale === null ? "—" : s.firstSale.toFixed(1) + " с"}`;
  document
    .querySelectorAll<HTMLButtonElement>("[data-speed]")
    .forEach((b) =>
      b.classList.toggle("active", Number(b.dataset.speed) === s.speed),
    );
  document
    .querySelectorAll<HTMLButtonElement>("[data-kind]")
    .forEach((b) =>
      b.classList.toggle("active", b.dataset.kind === s.selection),
    );
}
document.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach(
  (b) =>
    (b.onclick = () => {
      state.speed = Number(b.dataset.speed);
      renderUI();
    }),
);
document.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach(
  (b) =>
    (b.onclick = () => {
      state.selection = b.dataset.kind as Kind | "auto";
      renderUI();
    }),
);
el("pause").onclick = () => {
  state.paused = !state.paused;
  renderUI();
};
el("upgrade").onclick = () => {
  upgrade(state);
  renderUI();
};
el("reset").onclick = () => {
  if (!window.confirm("Начать заново? Текущий прогресс будет потерян.")) return;
  (el("prefs") as HTMLDialogElement).close();
  follow = detail = undefined;
  watchResource = "wood";
  party(false);
  state = createState();
  bagFilter = "all";
  showTab("forge");
};
initExpeditionUI();
initWorkers();
initNavigation();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: W,
  height: H,
  backgroundColor: "#272728",
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [ForgeScene],
});
Object.assign(window, {
  game,
  echos: {
    getState: () => state,
    smithPose: () => smithPose(state),
    showTab,
    advance: (seconds: number) => {
      for (let i = 0; i < seconds; i += 0.1) step(state, 0.1);
      renderUI();
    },
    sendExpedition: (resource: Resource, workerId: number | null = null) => {
      const sent = sendExpedition(state, resource, workerId);
      renderUI();
      return sent;
    },
  },
});
