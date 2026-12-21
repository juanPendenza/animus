const BEZEL = 20; // ancho del borde curvo del vidrio, en px
const STRENGTH = 44; // desplazamiento máximo de la refracción, en px

/** Mapa de desplazamiento de una píldora: el centro queda neutro y el borde desvía la imagen hacia adentro. */
function lensMap(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const r = h / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const dx = px - Math.min(Math.max(px, r), w - r);
      const dy = py - r;
      const dist = Math.hypot(dx, dy) || 1;
      const t = Math.min(Math.max(1 - (r - dist) / BEZEL, 0), 1);
      const bend = t * t;
      const i = (y * w + x) * 4;
      img.data[i] = 128 - (dx / dist) * bend * 127;
      img.data[i + 1] = 128 - (dy / dist) * bend * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

/** Activa la refracción real en Chromium; los demás navegadores conservan el vidrio esmerilado del CSS. */
export function mountGlass(el: HTMLElement, filter: SVGFilterElement) {
  // Safari y Firefox aceptan la sintaxis url() pero no la dibujan: CSS.supports no sirve para distinguirlos
  if (!('userAgentData' in navigator) && !/Chrome\//.test(navigator.userAgent)) return () => {};
  const map = filter.querySelector('feImage')!;
  filter.querySelector('feDisplacementMap')!.setAttribute('scale', String(STRENGTH));
  const ro = new ResizeObserver(() => {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (!w || !h) return;
    for (const node of [filter, map]) {
      node.setAttribute('width', String(w));
      node.setAttribute('height', String(h));
    }
    map.setAttribute('href', lensMap(w, h));
    el.classList.add('is-refracting');
  });
  ro.observe(el);
  return () => {
    ro.disconnect();
    el.classList.remove('is-refracting');
  };
}
