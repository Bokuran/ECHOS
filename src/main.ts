import { openLab, LabScene } from "./lab";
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
class ForgeScene extends Phaser.Scene {
  private live!: Phaser.GameObjects.Graphics;
  private world!: World;
  private lastHud = 0;
  private art!: ForgeArt;
  constructor() {
    super("forge");
  }
  preload() {
    ForgeArt.preload(this);
    World.preload(this);
  }
  create() {
    if (
      !ForgeArt.available(this) ||
      !this.textures.exists("motion") ||
      !this.textures.exists("world")
    ) {
      el("status").textContent =
        "Не удалось загрузить графику. Обновите страницу.";
      this.scene.pause();
      return;
    }
    this.world = new World(this);
    this.live = this.add.graphics();
    this.art = new ForgeArt(this);
    el("visual-version").textContent = "ЛЕТОПИСЬ · 0.8.2";
    el("engine").textContent = "Phaser " + Phaser.VERSION;
    renderUI();
  }
  update(time: number, delta: number) {
    step(state, Math.min(delta / 1000, 0.1));
    if (activeTab === "workers") {
      this.art.hide();
      this.world.draw(this.live, state, watchResource, follow, delta / 1000);
    } else {
      this.world.hide();
      if (activeTab === "forge") this.art.draw(state, this.live);
      else {
        this.art.hide();
        this.live.clear();
      }
    }
    if (time - this.lastHud > 200) {
      renderUI();
      this.lastHud = time;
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
          return `<div class="route-agent ${active ? "agent-active" : ""}"><b>${agent.name}</b><small>+${q.reward} ${RESOURCE_NAMES[k].toLowerCase()} · ${q.duration} с · ${q.cost} зл.</small><button data-dispatch="${k}:${id}" ${reason ? "disabled" : ""}>${active ? "В пути…" : "Отправить · " + q.cost + " зл."}</button>${active ? `<small id="eta-${key}"></small><div class="bar"><i id="progress-${key}"></i></div>` : `<div class="route-note">${trip ? "В другой локации" : (reason ?? "Готов к вылазке")}</div>`}</div>`;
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
    `Выручка: ${s.earned} зл. · вылазки: ${s.expeditionSpent} зл. · наём: ${s.hireSpent} зл.. Для найма и улучшения сохраняется резерв ${RESUPPLY_RESERVE} зл. на снабжение.`;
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
  return `<span class="ico common-ico">${forgeItemIcon(i.kind, RECIPES[i.kind].icon)}</span><div class="item-detail"><b>${RECIPES[i.kind].name}</b><small>Обычное · ${itemBonus(i)}</small><span class="price">${i.price} зл.</span></div>`;
}
function renderWorkers() {
  const s = state,
    selected = s.workers.find((w) => w.id === s.selectedWorker);
  el("worker-count").textContent = `${s.workers.length}/${MAX_WORKERS}`;
  document.querySelectorAll<HTMLButtonElement>("[data-hire]").forEach((b) => {
    const k = b.dataset.hire as Resource;
    b.disabled = !canHire(s);
    b.textContent = `${CLASS_NAMES[k]} · ${hireCost(s)} зл.`;
  });
  el("hire-note").textContent =
    s.workers.length >= MAX_WORKERS
      ? "Все места заняты."
      : `Случайные базовые параметры 2–5. Мест: ${s.workers.length}/${MAX_WORKERS}. После найма должно остаться ${RESUPPLY_RESERVE} зл. на снабжение.`;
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
          )}</div><div class="worker-route"><small>${EXPEDITIONS[w.profession].name}</small><b>+${q.reward} · ${q.duration} с · ${q.cost} зл.</b></div><button data-send-worker="${w.id}" ${reason ? "disabled" : ""}>${busy ? "В пути…" : "Отправить · " + q.cost + " зл."}</button><button data-follow="${w.id}" ${busy ? "" : "disabled"}>Наблюдать</button><button data-worker="${w.id}" class="${chosen ? "active" : ""}">${chosen ? "Открыть экипировку" : "Экипировать"}</button></article>`;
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
        (e.innerHTML = '<img alt="" src="' + url("nav-" + tabs[i]) + '">'),
    );
  document.querySelectorAll<HTMLElement>("[data-kind]").forEach((b) => {
    const k = b.dataset.kind as Kind;
    if (RECIPES[k]) b.innerHTML = forgeItemIcon(k, "") + b.textContent!;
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
  el("income").textContent = "Выручка · " + s.earned + " зл.";
  markup(
    "customers",
    s.customers.length
      ? s.customers
          .map(
            (c) =>
              `<div class="person"><div><b>${c.name}</b><small>${!c.aisleTime ? "В очереди" : c.stage === "enter" ? "Входит" : c.stage === "browse" ? "Ищет " + names[c.kind] : c.bought ? "Уходит с покупкой" : "Уходит без покупки"} · ${c.budget} зл.</small></div></div>`,
          )
          .join("")
      : '<div class="empty">Ждём посетителей.</div>',
  );
  markup("log", s.logs.map((l) => `<p>${l}</p>`).join(""));
  el("pause").textContent = s.paused ? "Продолжить" : "Пауза";
  const up = el("upgrade") as HTMLButtonElement;
  up.disabled = !canUpgrade(s);
  up.textContent =
    s.level >= 5 ? "Макс. уровень" : `Улучшить · ${upgradeCost(s)} зл.`;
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
const lab = new URLSearchParams(location.search).get("lab") === "1";
if (lab) openLab();
else {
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
    if (!window.confirm("Начать заново? Текущий прогресс будет потерян."))
      return;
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
}
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: W,
  height: H,
  backgroundColor: "#272728",
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: lab ? [LabScene] : [ForgeScene],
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
