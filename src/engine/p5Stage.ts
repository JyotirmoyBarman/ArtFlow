// The live studio canvas. p5.js owns the on-screen canvas, pixel density,
// the requestAnimationFrame draw loop, resizing and mouse tracking; the
// ArtRenderer produces the pixels. Static renders are scheduled off the
// input event so the UI can paint a loading state first.

import p5 from 'p5';
import type { ArtworkSettings } from '@/types';
import { ArtRenderer } from './renderer';

(p5 as unknown as { disableFriendlyErrors: boolean }).disableFriendlyErrors = true;

export interface StageQuality {
  density: number;
  pixelScale: number;
  animDensity: number;
  animPixelScale: number;
  animParticleCap: number;
}

export interface StageCallbacks {
  onRenderStart?: () => void;
  onRenderEnd?: (ms: number) => void;
  onFps?: (fps: number) => void;
}

export class P5Stage {
  private p: p5;
  private ready = false;
  private destroyed = false;
  private w = 1;
  private h = 1;
  private settings: ArtworkSettings;
  private quality: StageQuality;
  private renderer: ArtRenderer | null = null;
  private animRenderer: ArtRenderer | null = null;
  private anim = { enabled: false, playing: false, speed: 1 };
  private t = 0;
  private raf: number | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private draft = false;
  private lastWasDraft = false;
  private fpsAcc = 0;
  private fpsFrames = 0;
  mouseEnabled = true;

  constructor(host: HTMLElement, settings: ArtworkSettings, quality: StageQuality, w: number, h: number, private cb: StageCallbacks = {}) {
    this.settings = settings;
    this.quality = quality;
    this.w = Math.max(1, Math.round(w));
    this.h = Math.max(1, Math.round(h));
    this.p = new p5((p: p5) => {
      p.setup = () => {
        const c = p.createCanvas(this.w, this.h);
        p.pixelDensity(this.quality.density);
        const el = c.elt as HTMLCanvasElement;
        el.style.display = 'block';
        el.setAttribute('aria-label', 'Generated artwork');
        el.setAttribute('role', 'img');
        p.noLoop();
        this.ready = true;
        this.refresh();
      };
      p.draw = () => this.tick();
    }, host);
  }

  private get canvas(): HTMLCanvasElement {
    return (this.p.drawingContext as CanvasRenderingContext2D).canvas;
  }

  private get animating(): boolean {
    return this.anim.enabled;
  }

  /** p5 draw loop — only runs continuously while animation is playing. */
  private tick(): void {
    if (!this.ready || this.destroyed) return;
    if (!this.animating || !this.anim.playing || !this.animRenderer) return;
    const dt = Math.min(0.1, this.p.deltaTime / 1000 || 1 / 60);
    this.t += dt * this.anim.speed;
    const m = this.animRenderer.mouse;
    const mx = this.p.mouseX;
    const my = this.p.mouseY;
    m.active = this.mouseEnabled && mx >= 0 && my >= 0 && mx <= this.w && my <= this.h;
    m.x = mx;
    m.y = my;
    this.animRenderer.frame(this.t, dt * this.anim.speed);
    this.present(this.animRenderer);
    this.fpsAcc += dt;
    this.fpsFrames++;
    if (this.fpsAcc > 1) {
      this.cb.onFps?.(Math.round(this.fpsFrames / this.fpsAcc));
      this.fpsAcc = 0;
      this.fpsFrames = 0;
    }
  }

  private present(r: ArtRenderer): void {
    const ctx = this.p.drawingContext as CanvasRenderingContext2D;
    r.compositeTo(ctx, this.canvas.width, this.canvas.height);
  }

  private cancelPending(): void {
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    if (this.timer !== null) clearTimeout(this.timer);
    this.raf = null;
    this.timer = null;
  }

  /** Re-render whatever mode we're in (static or animated). */
  private refresh(): void {
    if (!this.ready || this.destroyed) return;
    if (this.animating) {
      this.buildAnim();
      return;
    }
    this.scheduleStatic();
  }

  private scheduleStatic(): void {
    this.cancelPending();
    this.cb.onRenderStart?.();
    // Let the browser paint the loading state, then render.
    this.raf = requestAnimationFrame(() => {
      this.raf = null;
      this.timer = setTimeout(() => {
        this.timer = null;
        this.renderStaticNow();
      }, 0);
    });
  }

  private renderStaticNow(): void {
    if (this.destroyed) return;
    const t0 = performance.now();
    const draft = this.draft;
    this.lastWasDraft = draft;
    const density = draft ? 1 : this.quality.density;
    if (this.p.pixelDensity() !== density) this.p.pixelDensity(density);
    this.renderer?.dispose();
    this.renderer = new ArtRenderer(this.settings, {
      width: this.w,
      height: this.h,
      density,
      pixelScale: draft ? Math.min(0.6, this.quality.pixelScale) : this.quality.pixelScale,
    });
    try {
      this.renderer.renderStatic();
      this.present(this.renderer);
    } catch (e) {
      console.error('ArtFlow render failed', e);
    }
    this.cb.onRenderEnd?.(performance.now() - t0);
  }

  private buildAnim(): void {
    this.cancelPending();
    this.renderer?.dispose();
    this.renderer = null;
    this.animRenderer?.dispose();
    const paused = !this.anim.playing;
    const density = paused ? this.quality.density : this.quality.animDensity;
    if (this.p.pixelDensity() !== density) this.p.pixelDensity(density);
    this.animRenderer = new ArtRenderer(this.settings, {
      width: this.w,
      height: this.h,
      density,
      pixelScale: paused ? this.quality.pixelScale : this.quality.animPixelScale,
      animating: true,
      animParticleCap: this.quality.animParticleCap,
    });
    this.cb.onRenderEnd?.(0);
    if (this.anim.playing) {
      this.p.loop();
    } else {
      // paused: draw a single frame at the current time
      this.animRenderer.frame(this.t, 1 / 60);
      this.present(this.animRenderer);
      this.p.noLoop();
    }
  }

  setSettings(settings: ArtworkSettings): void {
    if (settings === this.settings) return;
    this.settings = settings;
    this.refresh();
  }

  setDraft(draft: boolean): void {
    if (this.draft === draft) return;
    this.draft = draft;
    if (!draft && this.lastWasDraft && !this.animating) this.refresh();
  }

  setQuality(q: StageQuality): void {
    const same = JSON.stringify(q) === JSON.stringify(this.quality);
    this.quality = q;
    if (!same) this.refresh();
  }

  resize(w: number, h: number): void {
    const nw = Math.max(1, Math.round(w));
    const nh = Math.max(1, Math.round(h));
    if (nw === this.w && nh === this.h) return;
    this.w = nw;
    this.h = nh;
    if (!this.ready) return;
    this.p.resizeCanvas(nw, nh, true);
    this.refresh();
  }

  setAnimation(enabled: boolean, playing: boolean, speed: number): void {
    const prev = this.anim;
    this.anim = { enabled, playing, speed };
    if (!this.ready) return;
    if (enabled !== prev.enabled) {
      if (!enabled) {
        this.p.noLoop();
        this.animRenderer?.dispose();
        this.animRenderer = null;
        this.t = 0;
      }
      this.refresh();
      return;
    }
    if (enabled && playing !== prev.playing) {
      if (playing) {
        if (this.animRenderer && this.animRenderer.opts.density !== this.quality.animDensity) this.buildAnim();
        else this.p.loop();
      } else this.p.noLoop();
    }
  }

  forceRender(): void {
    this.refresh();
  }

  destroy(): void {
    this.destroyed = true;
    this.cancelPending();
    this.renderer?.dispose();
    this.animRenderer?.dispose();
    this.p.remove();
  }
}
