import Phaser from "phaser";
import { journey } from "./route";
import type { State, Resource } from "./rules";
const urls = import.meta.glob<string>("./art/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
export const url = (key: string | number) => urls["./art/" + key + ".webp"];
export const role = { wood: 0, ore: 1, leather: 2 };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
export class World {
  static preload(scene: Phaser.Scene) {
    for (const k of ["gate", "road", "entry", "wood", "ore", "leather"])
      scene.load.image(k, url(k));
    scene.load.spritesheet("world", url("world"), {
      frameWidth: 192,
      frameHeight: 192,
    });
  }
  pool: Phaser.GameObjects.Image[] = [];
  used = 0;
  constructor(private scene: Phaser.Scene) {}
  hide() {
    while (this.used) this.pool[--this.used].setVisible(false);
  }
  draw(
    g: Phaser.GameObjects.Graphics,
    s: State,
    k: Resource,
    id: number | null | undefined,
  ) {
    this.hide();
    g.clear().setDepth(10);
    const put = (f: number | string, x: number, y: number, size: number) => {
      const i = this.used++,
        bg = typeof f === "string";
      const o = (this.pool[i] ??= this.scene.add.image(0, 0, "world"));
      o.setVisible(true)
        .setTexture(bg ? f : "world", bg ? 0 : f)
        .setPosition(x, y)
        .setOrigin(0.5, bg ? 0.5 : 184 / 192)
        .setDepth(2 + i * 0.01)
        .setAlpha(1)
        .setFlipX(false)
        .setAngle(0);
      return bg
        ? o.setDisplaySize(size, (size * 9) / 16)
        : o.setScale(size / 144);
    };
    const trips = s.expeditions.filter((t) => t.resource === k);
    const trip = trips.find((t) => t.workerId === id) ?? trips[0];
    const p = trip && journey(trip),
      r = role[k],
      t = s.time;
    const d = p ? p.x - 160 : 0,
      cam = Math.max(0, d - 120);
    const layers: [string, number][] = [
      ["gate", 0],
      ["road", 350],
    ];
    if (k === "ore") layers.push(["entry", 885]);
    layers.push([k, k === "ore" ? 1440 : 875]);
    for (let i = 0; i < layers.length; i++) {
      const [key, start] = layers[i];
      if (d < start || d >= (layers[i + 1]?.[1] ?? Infinity) + 140) continue;
      put(key, 391 - (d - start) * 0.21, 180, 820).setAlpha(
        i ? clamp((d - start) / 140) : 1,
      );
    }
    put(27, 96 - cam, 296, 49);
    if (k === "ore") {
      put(25, 1820 - cam + 8 * Math.sin(t), 293, 70);
      put(26, 2200 - cam, 241, 50).setAlpha(0.85 + 0.15 * Math.sin(t * 7));
    }
    if (!p) {
      put(r, 160, 300, 116 + Math.sin(t * 3));
      return;
    }
    const { work: w, carrying } = p,
      x = p.x - cam,
      y = 300;
    const target = 160 + p.end + 137 - cam;
    const a = clamp((w - 0.1) / 0.66),
      beat = (a * 7) % 1,
      fall = clamp((w - 0.76) / 0.08);
    const walk = p.stage !== "gather" || w < 0.1;
    const hit = w >= 0.1 && w < 0.76;
    const load = [22, 24, 28][r];
    const bob = walk ? -Math.abs(Math.sin(t * 11)) * 4 : 0;
    if (!r && target < 800)
      put(21, target + 123, 281, 34).setAngle(Math.sin(t) * 2);
    if (target < 800) {
      if (!r) {
        if (fall > 0) put(21, target, 298, 48);
        if (fall < 1)
          put(20, target, 299, 257)
            .setAngle(
              fall * 87 + (hit && beat > 0.5 ? Math.sin(beat * 12) * 3 : 0),
            )
            .setAlpha(1 - fall ** 4);
      } else if (r === 1 && fall < 1)
        put(23, target, 300, 92 - 44 * a).setAlpha(1 - fall);
      else if (r === 2 && w < 0.85) {
        const flee = clamp((w - 0.62) / 0.23);
        put(
          flee ? 19 : w < 0.35 ? 16 + (Math.floor(t * 4) % 2) : 18,
          target + 85 + Math.sin(t * 2) * 9 + 300 * flee,
          299 - 35 * Math.sin(flee * Math.PI),
          80,
        );
        if (w > 0.6 && w < 0.66)
          g.fillStyle(0xffedb5).fillRect(x + 40 + (w - 0.6) * 1800, 230, 25, 2);
      }
      if (hit && r !== 2 && beat > 0.5)
        for (let j = 0; j < 9; j++) {
          const u = (beat - 0.5) * 2;
          g.fillStyle(
            j % 2 ? 0xffce61 : r ? 0xa9aac1 : 0xc58046,
            1 - u,
          ).fillRect(
            target - 19 + u * (j - 4) * 14,
            277 - 150 * u * (1 - u) - u * j * 4,
            4,
            3,
          );
        }
    }
    const frame = walk
      ? 4 + r * 4 + (Math.floor(t * 7) % 2)
      : hit
        ? 6 + r * 4 + Number(r === 2 ? w > 0.6 : beat > 0.5)
        : r;
    const bend = Math.sin(Math.PI * clamp((w - 0.84) / 0.14));
    g.fillStyle(0x261423, 0.36).fillEllipse(x, y, 85, 11);
    put(
      frame,
      x + (hit && beat > 0.5 && r !== 2 ? 10 : 0),
      y + bob,
      116 + Math.sin(t * 3),
    )
      .setFlipX(carrying)
      .setAngle(13 * bend + (r === 2 && walk && !carrying ? 7 : 0));
    if (w > 0.81) {
      const f = clamp((w - 0.89) / 0.09);
      put(
        load,
        x + 60 - 82 * f - 42 * (1 - clamp(p.travel * 16)),
        y + bob - 40 * f * clamp(p.travel * 16),
        53,
      ).setAlpha(clamp((w - 0.81) / 0.04) * clamp(p.travel * 18));
    }
  }
}
