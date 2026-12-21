const CELL = 36; // separación de la malla, en px
const RADIUS = 78; // alcance del ratón, en px
const FADE = 0.85; // segundos que tarda la malla en deshacerse (constante de tiempo)
const MAX_BITS = 90;
const MARGIN = 12; // aire alrededor de las zonas protegidas, en px
const SOFT = 26; // ancho del desvanecido al acercarse a ellas, en px
// la persona con la mesa, en fracciones de la imagen de 1536 × 1024
const FIGURE = { l: 672 / 1536, t: 612 / 1024, r: 864 / 1536, b: 790 / 1024 };

type Vertex = { x: number; y: number; e: number; seed: number; k: number };
type Zone = { l: number; t: number; r: number; b: number };
type Bit = { x: number; y: number; vx: number; vy: number; size: number; life: number; cyan: boolean };

/**
 * La malla del Animus: el recuerdo se reconstruye en triángulos por donde pasa el ratón
 * y se deshace en bloques de datos. Solo dibuja mientras queda algo visible.
 */
export function mountTrail(root: HTMLElement, canvas: HTMLCanvasElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const ctx = canvas.getContext('2d')!;
  let verts: Vertex[] = [];
  let tris: [number, number, number][] = [];
  let bits: Bit[] = [];
  let zones: Zone[] = [];
  const plate = root.querySelector<HTMLElement>('.plate')!;
  const monument = root.querySelector<HTMLElement>('.monument')!;
  let w = 0;
  let h = 0;
  let last: { x: number; y: number } | null = null;
  let frame = 0;
  let then = 0;

  /** La palabra y la figura quedan fuera del efecto. */
  function findZones() {
    const o = root.getBoundingClientRect();
    const p = plate.getBoundingClientRect();
    const m = monument.getBoundingClientRect();
    const pad = m.height / 7; // margen de la máscara de la palabra: 80 de 560
    zones = [
      { l: p.left + p.width * FIGURE.l, t: p.top + p.height * FIGURE.t, r: p.left + p.width * FIGURE.r, b: p.top + p.height * FIGURE.b },
      { l: m.left + pad, t: m.top + m.height * 0.21, r: m.right - pad, b: m.top + m.height * 0.754 },
    ].map((z) => ({ l: z.l - o.left, t: z.t - o.top, r: z.r - o.left, b: z.b - o.top }));
  }

  /** 0 dentro de una zona protegida, 1 lejos de ella. */
  function keep(x: number, y: number) {
    let k = 1;
    for (const z of zones) {
      const d = Math.hypot(Math.max(z.l - x, 0, x - z.r), Math.max(z.t - y, 0, y - z.b));
      k = Math.min(k, Math.max((d - MARGIN) / SOFT, 0));
    }
    return k;
  }

  function build() {
    findZones();
    const dpr = Math.min(devicePixelRatio, 2);
    w = root.clientWidth;
    h = root.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    verts = [];
    tris = [];
    const rowH = CELL * 0.866;
    const cols = Math.ceil(w / CELL) + 3;
    const rows = Math.ceil(h / rowH) + 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c - 1 + (r % 2) / 2 + (Math.random() - 0.5) * 0.55) * CELL;
        const y = (r - 1 + (Math.random() - 0.5) * 0.55) * rowH;
        verts.push({ x, y, e: 0, seed: Math.random(), k: keep(x, y) });
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const d = a + cols;
        if (r % 2) tris.push([a, a + 1, d + 1], [a, d + 1, d]);
        else tris.push([a, a + 1, d], [a + 1, d + 1, d]);
      }
    }
  }

  function onMove(ev: PointerEvent) {
    if (ev.pointerType === 'touch') return;
    const box = canvas.getBoundingClientRect();
    const x = ev.clientX - box.left;
    const y = ev.clientY - box.top;
    const from = last ?? { x, y };
    const dx = x - from.x;
    const dy = y - from.y;
    const len2 = dx * dx + dy * dy;
    // distancia al tramo recorrido y no al punto: un gesto rápido no deja huecos
    for (const v of verts) {
      if (!v.k) continue;
      const t = len2 ? Math.min(Math.max(((v.x - from.x) * dx + (v.y - from.y) * dy) / len2, 0), 1) : 0;
      const d = Math.hypot(v.x - from.x - dx * t, v.y - from.y - dy * t);
      if (d < RADIUS) v.e = Math.max(v.e, (1 - d / RADIUS) ** 0.8 * v.k);
    }
    const n = Math.min(Math.sqrt(len2) / 22, 5);
    for (let i = 0; i < n && bits.length < MAX_BITS; i++) {
      if (Math.random() > n - i) break;
      const t = Math.random();
      bits.push({
        x: from.x + dx * t + (Math.random() - 0.5) * 56,
        y: from.y + dy * t + (Math.random() - 0.5) * 56,
        vx: dx * 0.5 + (Math.random() - 0.5) * 24,
        vy: -18 - Math.random() * 46,
        size: 2 + Math.random() * 4,
        life: 1,
        cyan: Math.random() < 0.35,
      });
    }
    last = { x, y };
    if (!frame) {
      then = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }

  const onLeave = () => { last = null; };

  function draw(now: number) {
    const dt = Math.min(Math.max((now - then) / 1000, 0), 0.05);
    then = now;
    ctx.clearRect(0, 0, w, h);
    const decay = Math.exp(-dt / FADE);
    let alive = bits.length > 0;
    for (const v of verts) {
      v.e *= decay;
      if (v.e < 0.02) v.e = 0;
      else alive = true;
    }
    // al apagarse, cada vértice sube un poco: la malla se desprende antes de desaparecer
    const px = (v: Vertex) => v.x + (v.seed - 0.5) * 7 * (1 - v.e);
    const py = (v: Vertex) => v.y - 10 * v.seed * (1 - v.e);

    ctx.lineWidth = 1;
    for (const [ia, ib, ic] of tris) {
      const a = verts[ia];
      const b = verts[ib];
      const c = verts[ic];
      const e = Math.min(a.e, b.e, c.e);
      if (!e) continue;
      ctx.beginPath();
      ctx.moveTo(px(a), py(a));
      ctx.lineTo(px(b), py(b));
      ctx.lineTo(px(c), py(c));
      ctx.closePath();
      const s = (a.seed + b.seed + c.seed) % 1;
      if (s < 0.3) {
        ctx.fillStyle = `rgba(255, 255, 255, ${e * 0.6})`;
        ctx.fill();
      } else if (s > 0.86) {
        ctx.fillStyle = `rgba(63, 180, 216, ${e * 0.3})`;
        ctx.fill();
      }
      ctx.strokeStyle = `rgba(42, 124, 164, ${e * 0.5})`;
      ctx.stroke();
    }
    for (const v of verts) {
      if (v.e < 0.12 || v.seed < 0.35) continue;
      const s = v.seed > 0.85 ? 4 : 2.5;
      ctx.fillStyle = v.seed > 0.85 ? `rgba(30, 164, 210, ${v.e})` : `rgba(38, 92, 122, ${v.e * 0.8})`;
      ctx.fillRect(px(v) - s / 2, py(v) - s / 2, s, s);
    }
    bits = bits.filter((b) => (b.life -= dt / 1.3) > 0);
    for (const b of bits) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= Math.exp(-dt * 2.5);
      const o = b.life * keep(b.x, b.y);
      if (!o) continue;
      ctx.fillStyle = b.cyan ? `rgba(30, 164, 210, ${o * 0.85})` : `rgba(84, 118, 140, ${o * 0.6})`;
      const s = b.size * (0.4 + 0.6 * b.life);
      ctx.fillRect(b.x - s / 2, b.y - s / 2, s, s);
    }
    frame = alive ? requestAnimationFrame(draw) : 0;
  }

  const ro = new ResizeObserver(build);
  ro.observe(root);
  ro.observe(monument); // la palabra toma su tamaño cuando la máscara está lista
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerleave', onLeave);
  return () => {
    ro.disconnect();
    cancelAnimationFrame(frame);
    root.removeEventListener('pointermove', onMove);
    root.removeEventListener('pointerleave', onLeave);
    ctx.clearRect(0, 0, w, h);
  };
}
