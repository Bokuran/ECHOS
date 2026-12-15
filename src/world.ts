import { activity, footfall, clips } from "./clips";
import Phaser from "phaser";
import {
  journey,
  visibleParty,
  landscape,
  role,
  smooth,
  cameraTarget,
} from "./route";
import type { State, Resource } from "./rules";
const urls = import.meta.glob<string>("./art/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
export const url = (key: string | number) => urls["./art/" + key + ".webp"];
export { role };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
export class World {
  static preload(scene: Phaser.Scene) {
    for (const k of ["gate", "road", "entry", "wood", "ore", "leather"])
      scene.load.image(k === "gate" ? k : "raw-" + k, url(k));
    scene.load.spritesheet("motion", url("motion"), {
      frameWidth: 192,
      frameHeight: 192,
    });
    scene.load.spritesheet("world", url("world"), {
      frameWidth: 192,
      frameHeight: 192,
    });
  }
  pool: Phaser.GameObjects.Image[] = [];
  used = 0;
  private cam = 0;
  private last = -1;
  private subject?: object;
  private switching = false;
  constructor(private scene: Phaser.Scene) {
    // Bake the seam mask once, including for the Canvas renderer.
    for (const k of ["road", "entry", "wood", "ore", "leather"]) {
      if (scene.textures.exists(k)) continue;
      const tile = scene.textures.createCanvas(k, 704, 396)!;
      const ctx = tile.context;
      const fade = ctx.createLinearGradient(0, 0, 144, 0);
      fade.addColorStop(0, "transparent");
      fade.addColorStop(1, "black");
      ctx.drawImage(
        scene.textures.get("raw-" + k).getSourceImage() as HTMLImageElement,
        0,
        0,
        704,
        396,
      );
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, 704, 396);
      tile.refresh();
      scene.textures.remove("raw-" + k);
    }
  }
  hide() {
    while (this.used) this.pool[--this.used].setVisible(false);
  }
  draw(
    g: Phaser.GameObjects.Graphics,
    s: State,
    k: Resource,
    id: number | null | undefined,
    realDt = 0,
  ) {
    this.hide();
    g.clear().setDepth(10);
    const put = (
      f: number | string,
      x: number,
      y: number,
      size: number,
      atlas = "world",
    ) => {
      const i = this.used++,
        bg = typeof f === "string";
      const o = (this.pool[i] ??= this.scene.add.image(0, 0, "world"));
      const key = bg ? f : atlas;
      if (o.texture.key !== key) o.setTexture(key, bg ? 0 : f);
      else if (!bg && Number(o.frame.name) !== f) o.setFrame(f);
      o.setCrop()
        .setName("")
        .setVisible(true)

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
    const target = trip ? cameraTarget(journey(trip).worldX) : 0;
    const dt = s.time - this.last;
    if (this.last < 0 || dt < 0 || dt > 1) {
      this.cam = target;
      this.switching = false;
    } else if (this.subject !== trip) this.switching = true;
    if (this.switching) {
      this.cam +=
        (target - this.cam) * (1 - Math.exp(-Math.max(0, realDt) * 10));
      if (Math.abs(this.cam - target) < 2) {
        this.cam = target;
        this.switching = false;
      } else if (dt > 0 && Math.abs(this.cam - target) < 45)
        this.switching = false;
    } else if (dt > 0)
      this.cam += (target - this.cam) * (1 - Math.exp(-dt * 13));
    this.last = s.time;
    this.subject = trip;
    const cam = this.cam;
    for (const layer of landscape(cam, k))
      put(layer.key, layer.x, layer.y, 704);
    if (cam < 200) put(27, 96 - cam, 296, 49);
    if (k === "ore") {
      put(25, 1820 - cam + 8 * Math.sin(s.time), 293, 70);
      put(26, 2200 - cam, 241, 50).setAlpha(0.85 + 0.15 * Math.sin(s.time * 7));
    }
    const party = visibleParty(s.expeditions, k, cam);
    for (const p of party) {
      const r = role[p.trip.resource],
        w = p.work;
      const x = p.worldX - cam,
        y = p.y,
        site = p.siteX - cam;
      const t = p.trip.duration - p.trip.remaining;
      const motion = activity(r, w, p.worldX, p.carrying, p.travel, t),
        fall = smooth((w - 0.76) / 0.08);
      const beat = (clamp((w - 0.1) / 0.66) * 8) % 1;
      const strike = motion.impact;
      const cargo = [22, 24, 28][r];
      const spot = site + (r === 1 ? 73 : 62);
      if (p.trip.resource === k && spot < 790 && spot > -360) {
        if (!r) {
          if (fall > 0) put(21, spot, y, 44);
          if (fall < 1) {
            const trunk = put(20, spot, y, 238);
            // Hinge at the cut. Only the crown rotates, the stump stays rooted.
            if (fall > 0)
              trunk
                .setCrop(0, 0, 192, 159)
                .setOrigin(0.5, 159 / 192)
                .setY(y - (25 * 238) / 144);
            trunk
              .setAngle(
                fall * 65 + (strike ? Math.sin((beat - 0.53) * 24) * 3 : 0),
              )
              .setAlpha(1 - fall ** 4);
          }
        } else if (r === 1 && fall < 1)
          put(
            23,
            spot,
            y,
            76 - (35 * Math.floor(8 * clamp((w - 0.1) / 0.66))) / 8,
          ).setAlpha(1 - fall);
        else if (r === 2 && w < 0.83) {
          const flee = clamp((w - 0.62) / 0.21);
          const grazing = w > 0.31 && !flee;
          const deerX = spot + 12 + Math.min(1, w / 0.31) * 92 + flee * 330;
          const deer = flee
            ? 19
            : grazing
              ? 137
              : w === 0
                ? 3
                : clips.deer.walk[footfall(deerX, 9)];
          put(
            deer,
            deerX,
            y - 4 - 25 * Math.abs(Math.sin(flee * 10)),
            76,
            deer >= 64 ? "motion" : "world",
          ).setAlpha(1 - smooth((w - 0.79) / 0.04));
          if (motion.arrow)
            put(116, x + 37 + (w - 0.6) * 3150, y - 80, 112, "motion").setDepth(
              9,
            );
        }
        if (strike && r !== 2)
          for (let j = 0; j < 9; j++) {
            const u = (beat - 0.53) / 0.24;
            g.fillStyle(
              j % 2 ? 0xffce61 : r ? 0xa9aac1 : 0xc58046,
              1 - u,
            ).fillRect(
              spot - 17 + u * (j - 4) * 14,
              y - 14 - 144 * u * (1 - u) - u * j * 4,
              4,
              3,
            );
          }
      }
      if (x < -100 || x > 740) continue;
      const depth = 5 + y / 100;
      const opacity =
        (p.trip.resource === k ? 1 : 1 - smooth((p.worldX - 1020) / 130)) *
        smooth(t / 0.3) *
        smooth(p.trip.remaining / 0.3);
      const frame = motion.frame;
      g.fillStyle(0x261423, 0.36 * opacity).fillEllipse(x, y, 74, 9);
      put(frame, x, y, 112, "motion")
        .setDepth(depth)
        .setFlipX(p.carrying)
        .setAlpha(opacity)
        .setName("worker-" + (p.trip.workerId ?? "base"));
      if (w > 0.79 && w < 0.83 && !p.carrying)
        put(cargo, x + 39, y, 45)
          .setDepth(depth - 0.001)
          .setAlpha(smooth((w - 0.79) / 0.04) * opacity);
    }
  }
}
