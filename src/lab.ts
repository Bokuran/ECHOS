import { grip } from "./forge-art-layout";
import Phaser from "phaser";
import { actions, atlasKey, avatarScale, clips, titles } from "./clips";
import { ForgeArt } from "./forge-art";
import { url } from "./world";

const rooms: Record<string, string> = {
  "echos-forge-room": "Кузница",
  gate: "Ворота",
  road: "Дорога",
  wood: "Лес",
  leather: "Угодья",
  entry: "Вход в шахту",
  ore: "Шахта",
};
const get = (id: string) => document.getElementById(id) as HTMLInputElement;
function options(values: string[], names: Record<string, string>) {
  return values
    .map((v) => '<option value="' + v + '">' + names[v] + "</option>")
    .join("");
}
export function openLab() {
  document.body.innerHTML = `<main id="lab">
 <header><h1>ECHOS <small>Animation Lab</small></h1><a href="./">Вернуться в игру</a></header>
 <section class="panel labbar">
 <label>Персонаж<select id="actor">${options(Object.keys(clips), titles)}</select></label>
 <label>Действие<select id="clip"></select></label>
 <label>Сравнить с<select id="compare"></select></label>
 <label>Окружение<select id="room">${options(Object.keys(rooms), rooms)}</select></label>
 </section>
 <div id="game"></div>
 <section class="panel labbar">
 <button id="prev" aria-label="Предыдущий кадр">◀</button><button id="play">Пауза</button><button id="next" aria-label="Следующий кадр">▶</button>
 <label>FPS<input id="fps" min="1" max="24" type="number" value="7"></label>
 <label><input id="reverse" type="checkbox"> Влево</label>
 <label><input id="anchor" type="checkbox" checked> Опора</label>
 <label><input id="box" type="checkbox" checked> Рамка</label>
 <output id="readout"></output></section>
 <div id="strip"></div></main>`;
}
export class LabScene extends Phaser.Scene {
  private timer = 0;
  private playing = true;
  private index = 0;
  private bg!: Phaser.GameObjects.Image;
  private pair!: Phaser.GameObjects.Image[];
  private goods!: Phaser.GameObjects.Image[];
  private guides!: Phaser.GameObjects.Graphics;
  preload() {
    ForgeArt.preload(this);
    for (const k of Object.keys(rooms).slice(1)) this.load.image(k, url(k));
    for (const k of ["motion", "world"])
      this.load.spritesheet(k, url(k), { frameWidth: 192, frameHeight: 192 });
  }
  create() {
    this.bg = this.add.image(320, 180, "echos-forge-room");
    this.pair = [0, 1].map(() => this.add.image(0, 0, "motion"));
    this.goods = [0, 1].map(() =>
      this.add.image(0, 0, "echos-forge-atlas", 24).setScale(0.48),
    );
    this.guides = this.add.graphics();
    const play = (on: boolean) => {
      this.playing = on;
      get("play").textContent = on ? "Пауза" : "Пуск";
    };
    const seek = (i: number) => {
      play(false);
      this.timer = 0;
      this.index = (i + this.frames.length) % this.frames.length;
      this.paint();
    };
    get("prev").onclick = () => seek(this.index - 1);
    get("next").onclick = () => seek(this.index + 1);
    get("play").onclick = () => play(!this.playing);
    get("strip").onclick = (e) => {
      const el = (e.target as HTMLElement).closest("button");
      if (el) seek(+el.value);
    };
    const reset = () => {
      this.index = this.timer = 0;
      get("strip").innerHTML = this.frames
        .map(
          (f, i) =>
            '<button value="' + i + '">' + (i + 1) + " · " + f + "</button>",
        )
        .join("");
      this.paint();
    };
    const choose = () => {
      const key = get("actor").value;
      const html = options(Object.keys(clips[key]), actions);
      get("clip").innerHTML = html;
      get("compare").innerHTML =
        '<option value="">Один персонаж</option>' + html;
      get("room").value =
        (
          {
            wood: "wood",
            ore: "ore",
            hunt: "leather",
            deer: "leather",
          } as Record<string, string>
        )[key] ?? "echos-forge-room";
      reset();
    };
    get("actor").onchange = choose;
    get("clip").onchange = reset;
    for (const id of ["room", "anchor", "box", "reverse", "compare"])
      get(id).onchange = () => this.paint();
    choose();
  }
  get frames() {
    return clips[get("actor").value][get("clip").value];
  }
  update(_: number, dt: number) {
    if (!this.playing) return;
    this.timer += dt * Math.min(24, Math.max(1, +get("fps").value || 1));
    if (this.timer >= 1000) {
      this.timer %= 1000;
      this.index++;
      this.paint();
    }
  }
  paint() {
    const key = get("actor").value,
      room = get("room").value,
      compare = get("compare").value;
    if (this.bg.texture.key !== room) this.bg.setTexture(room);
    this.bg.setDisplaySize(640, 360);
    const g = this.guides.clear(),
      flip = get("reverse").checked;
    const status: string[] = [];
    this.pair.forEach((o, i) => {
      const action = i ? compare : get("clip").value;
      o.setVisible(!!action);
      this.goods[i].setVisible(false);
      if (!action) return;
      const frames = clips[key][action],
        step = this.index % frames.length,
        f = frames[step],
        tex = atlasKey(key, f);
      const scale = avatarScale(key),
        x = compare ? (i ? 448 : 192) : 320,
        y = room === "entry" || room === "ore" ? 275 : 295;
      const foot = tex === "echos-forge-atlas" ? 172 : 184;
      const left = key === "bran" && f >= 5 && f <= 8;
      o.setTexture(tex, f)
        .setOrigin(0.5, foot / 192)
        .setPosition(x, y)
        .setScale(scale)
        .setFlipX(flip !== left);
      if (key === "bran" && (action === "carry" || action === "place")) {
        const [dx, dy] = grip(f);
        this.goods[i]
          .setFrame(21)
          .setPosition(x + (flip ? -1 : 1) * dx, y + dy)
          .setVisible(true);
      }
      if (get("box").checked)
        g.lineStyle(1, 0xffd675).strokeRect(
          x - 96 * scale,
          y - foot * scale,
          192 * scale,
          192 * scale,
        );
      if (get("anchor").checked)
        g.lineStyle(1, 0x6dffff)
          .lineBetween(x - 84, y, x + 84, y)
          .lineBetween(x, y - 9, x, y + 9);
      status.push(
        actions[action] + " · " + (step + 1) + "/" + frames.length + " · " + f,
      );
    });
    get("readout").textContent = status.join(" / ");
    Array.from(get("strip").children).forEach((el, i) =>
      el.classList.toggle("active", i === this.index % this.frames.length),
    );
  }
}
