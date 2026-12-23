/**
 * Fundo em movimento da seção do urso: linhas horizontais finas atravessando
 * a seção, deslocadas por um value noise 2D suave que anda devagar no tempo
 * (como vento passando em pelo ou grama). Onde a onda sobe, a linha clareia
 * um pouco (alfa de 0,05 a 0,12). Perto do cursor as linhas se afastam de
 * leve (raio de 180 px, até 8 px).
 * Não tem laço próprio: quem chama (BearLinesCanvas) usa o mesmo
 * requestAnimationFrame do urso e chama `frame(dt)`.
 * Níveis: high 70 linhas animadas; medium 45 linhas a ~30 fps; low um
 * quadro estático (como em prefers-reduced-motion).
 */

export type TextureLevel = "high" | "medium" | "low";

const LINES: Record<TextureLevel, number> = { high: 70, medium: 45, low: 45 };
const POINTS = 160;
/** Amplitude do deslocamento, em espaços entre linhas. */
const AMP = 0.6;
const ALPHA_MIN = 0.05;
const ALPHA_MAX = 0.12;
/** Grupos de opacidade (um traço por grupo). */
const BUCKETS = 8;
const POINTER_R = 180;
const POINTER_PUSH = 8;

/** Ruído de rede (inteiro → [-1, 1]), estável. */
function lattice(x: number, y: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h & 0xffff) / 0xffff) * 2 - 1;
}
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Value noise 2D com interpolação suave, em [-1, 1]. */
function noise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const tx = smooth(x - xi);
  const ty = smooth(y - yi);
  const a = lattice(xi, yi);
  const b = lattice(xi + 1, yi);
  const c = lattice(xi, yi + 1);
  const d = lattice(xi + 1, yi + 1);
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

export function createBearTexture(canvas: HTMLCanvasElement, section: HTMLElement, level: TextureLevel, reduced: boolean) {
  const ctx = canvas.getContext("2d");
  const animated = level !== "low" && !reduced;
  const lines = LINES[level];
  /** Medium: desenha a ~30 fps (o laço segue o do urso). */
  const minStep = level === "medium" ? 1 / 30 - 0.002 : 0;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let t = 0;
  let acc = 0;
  const pointer = { x: 0, y: 0, on: false, s: 0 };

  const draw = () => {
    if (!ctx || !W || !H) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const gap = H / lines;
    const amp = gap * AMP;
    const paths = Array.from({ length: BUCKETS }, () => new Path2D());
    const R2 = POINTER_R * POINTER_R;
    const push = pointer.s;
    for (let i = 0; i < lines; i++) {
      const base = (i + 0.5) * gap;
      let bucket = -1;
      let px = 0;
      let py = 0;
      let pn = 0;
      for (let j = 0; j < POINTS; j++) {
        const u = j / (POINTS - 1);
        // duas oitavas: ondas largas que correm para a esquerda + detalhe fino
        const n = 0.7 * noise(u * 3 - t * 0.06, i * 0.09 + t * 0.025) + 0.3 * noise(u * 7.5 - t * 0.11, i * 0.21 + 3.7);
        let x = u * W;
        let y = base - n * amp;
        if (push > 0.001) {
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > 0.0001) {
            const d = Math.sqrt(d2);
            const k = 1 - d / POINTER_R;
            const off = (k * k * POINTER_PUSH * push) / d;
            x += dx * off;
            y += dy * off;
          }
        }
        if (j > 0) {
          const lift = Math.min(1, Math.max(0, ((pn + n) * 0.5 + 1) / 2));
          const k = Math.min(BUCKETS - 1, Math.round(lift * (BUCKETS - 1)));
          if (k !== bucket) {
            paths[k].moveTo(px, py);
            bucket = k;
          }
          paths[k].lineTo(x, y);
        }
        px = x;
        py = y;
        pn = n;
      }
    }
    ctx.lineWidth = 1;
    for (let k = 0; k < BUCKETS; k++) {
      const a = ALPHA_MIN + ((ALPHA_MAX - ALPHA_MIN) * k) / (BUCKETS - 1);
      ctx.strokeStyle = `rgba(236,238,242,${a.toFixed(3)})`;
      ctx.stroke(paths[k]);
    }
  };

  const resize = () => {
    const r = section.getBoundingClientRect();
    W = r.width;
    H = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    draw();
  };

  /** Um passo do laço compartilhado (dt em segundos). */
  const frame = (dt: number) => {
    if (!animated) return;
    t += dt;
    acc += dt;
    pointer.s += ((pointer.on ? 1 : 0) - pointer.s) * Math.min(1, dt * 6);
    if (acc < minStep) return;
    acc = 0;
    draw();
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const r = section.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.on = true;
  };
  const onLeave = () => (pointer.on = false);
  if (animated) {
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
  }
  const dispose = () => {
    section.removeEventListener("pointermove", onMove);
    section.removeEventListener("pointerleave", onLeave);
  };

  return { animated, resize, frame, dispose };
}
