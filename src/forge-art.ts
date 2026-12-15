/// <reference types="vite/client" />
import { atlasKey } from "./clips";
import Phaser from "phaser";
import { type State, type Kind } from "./rules";
import {
  CELL,
  FOOT,
  ITEM_FRAME,
  forgeVisual,
  linePose,
  heldItem,
  shelfPoint,
  contact,
} from "./forge-art-layout";
const files = import.meta.glob<string>("./art/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const roomUrl = files["./art/forge-room.webp"];
const atlasUrl = files["./art/forge-atlas.webp"];
const ROOM = "echos-forge-room",
  ATLAS = "echos-forge-atlas";
const readyFiles = !!roomUrl && !!atlasUrl;
export function forgeItemIcon(kind: Kind, fallback: string) {
  if (!readyFiles) return fallback;
  const f = ITEM_FRAME[kind],
    x = ((f % 5) * CELL + CELL / 2) * 0.625,
    y = (Math.floor(f / 5) * CELL + CELL / 2) * 0.625;
  return `<span class="atlas-icon" aria-hidden="true" style="background-image:url('${atlasUrl}');background-position:${20 - x}px ${20 - y}px"></span>`;
}
export class ForgeArt {
  private all: Phaser.GameObjects.Image[] = [];
  private room: Phaser.GameObjects.Image;
  private step: Phaser.GameObjects.Image;
  private smith: Phaser.GameObjects.Image;
  private fire: Phaser.GameObjects.Image;
  private anvil: Phaser.GameObjects.Image;
  private carried: Phaser.GameObjects.Image;
  private metal: Phaser.GameObjects.Image;
  private shelf: Phaser.GameObjects.Image[];
  private customers: Phaser.GameObjects.Image[];
  constructor(private scene: Phaser.Scene) {
    this.room = scene.add
      .image(0, 0, ROOM)
      .setOrigin(0)
      .setDisplaySize(640, 360)
      .setDepth(0);
    this.step = scene.add
      .image(171, 231, "forge-step")
      .setOrigin(0)
      .setDisplaySize(65, 34)
      .setDepth(0.5);
    this.all.push(this.room, this.step);
    this.fire = this.sprite(17, 1);
    this.shelf = Array.from({ length: 6 }, () => this.sprite(21, 2, true));
    this.smith = this.sprite(0, 4);
    this.anvil = this.sprite(29, 5);
    this.metal = this.sprite(24, 6, true);
    this.carried = this.sprite(24, 6, true);
    this.customers = Array.from({ length: 3 }, () => this.sprite(25, 9));
    this.hide();
  }
  static preload(scene: Phaser.Scene) {
    if (!readyFiles) return;
    scene.load.image(ROOM, roomUrl);
    scene.load.image("forge-step", files["./art/step.webp"]);
    scene.load.spritesheet(ATLAS, atlasUrl, {
      frameWidth: CELL,
      frameHeight: CELL,
    });
  }
  static available(scene: Phaser.Scene) {
    return (
      readyFiles && scene.textures.exists(ROOM) && scene.textures.exists(ATLAS)
    );
  }
  private sprite(frame: number, depth: number, center = false) {
    const o = this.scene.add
      .image(0, 0, ATLAS, frame)
      .setOrigin(0.5, center ? 0.5 : FOOT)
      .setDepth(depth)
      .setVisible(false);
    this.all.push(o);
    return o;
  }
  private pose(
    o: Phaser.GameObjects.Image,
    frame: number,
    x: number,
    y: number,
    scale = 1,
    flip = false,
    alpha = 1,
  ) {
    if (Number(o.frame.name) !== frame) o.setFrame(frame);
    o.setPosition(Math.round(x), Math.round(y))
      .setScale(scale)
      .setFlipX(flip)
      .setAlpha(alpha)
      .setVisible(true);
  }
  hide() {
    for (const o of this.all) o.setVisible(false);
  }
  draw(s: State, g: Phaser.GameObjects.Graphics) {
    this.hide();
    this.room.setVisible(true);
    this.step.setVisible(true);
    g.clear();
    g.setDepth(11);
    const t = s.time,
      p = forgeVisual(s);
    this.pose(
      this.fire,
      17 + (Math.floor(t * 7) % 4),
      114,
      208,
      1.1,
      false,
      0.93 + 0.07 * Math.sin(t * 7),
    );
    // Stock on the three real wooden shelves, not a baked decoration.
    s.shelf.forEach((v, i) => {
      if (i < 6)
        this.pose(
          this.shelf[i],
          ITEM_FRAME[v.kind],
          shelfPoint(i).x,
          shelfPoint(i).y,
          0.48,
        );
    });
    const tex = atlasKey("bran", p.frame);
    if (this.smith.texture.key !== tex)
      this.smith
        .setTexture(tex, p.frame)
        .setOrigin(0.5, tex === ATLAS ? FOOT : 184 / 192);
    this.pose(this.smith, p.frame, p.x, p.y, 1, p.flip);
    if (p.behindAnvil || p.y < 275) this.pose(this.anvil, 29, 265, 280);
    if (p.carried) {
      const h = heldItem(s);
      this.carried.setDepth(
        s.phase === "stock" && p.behindAnvil && h.y > 199 ? 4.5 : 6,
      );
      this.pose(this.carried, ITEM_FRAME[p.carried], h.x, h.y, h.scale);
    }
    if (s.phase === "forge") {
      this.pose(this.metal, 24, contact.x, 196, 0.34);
      // A brief hot burst is synchronized to the actual strike frame.
      if (p.impact) {
        g.fillStyle(0xffcf76, 0.85);
        for (let i = 0; i < 8; i++) {
          const f = (s.elapsed * 9 + i * 0.12) % 1;
          const dx = (i % 2 ? 1 : -1) * f * (10 + i * 2);
          g.fillRect(
            Math.round(contact.x + dx),
            Math.round(contact.y - f * 29 + f * f * 10),
            2,
            2,
          );
        }
      }
    }

    const customers = s.customers
      .map((c) => ({ c, ...linePose(c) }))
      .filter((v) => v.alpha > 0)
      .sort((a, b) => a.y - b.y);
    customers.forEach((v, i) => {
      const actor = this.customers[i].setName("visitor-" + v.c.id);
      const depth = 7 + v.y / 100;
      if (actor.texture.key !== "motion") actor.setTexture("motion", v.frame);
      else if (Number(actor.frame.name) !== v.frame) actor.setFrame(v.frame);
      actor
        .setOrigin(0.5, 184 / 192)
        .setPosition(Math.round(v.x), Math.round(v.y))
        .setScale(0.76)
        .setDepth(depth)
        .setFlipX(v.faceLeft)
        .setAlpha(v.alpha)
        .setVisible(true);
    });
    if (s.saleFlash > 0) {
      g.fillStyle(0xffce75, 0.11 * s.saleFlash);
      g.fillEllipse(485, 235, 112, 41);
    }
  }
}
