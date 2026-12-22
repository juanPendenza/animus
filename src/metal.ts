import type { ToWorker } from './metal.worker';

const MIN_DENSITY = 2; // densidad mínima de píxeles, para que el metal salga nítido

function inWorker(el: HTMLElement, src: string, moving: boolean) {
  return new Promise<() => void>((resolve, reject) => {
    const canvas = document.createElement('canvas');
    if (!canvas.transferControlToOffscreen) return reject();
    const worker = new Worker(new URL('./metal.worker.ts', import.meta.url), { type: 'module' });
    const send = (msg: ToWorker, transfer: Transferable[] = []) => worker.postMessage(msg, transfer);
    const size = () => {
      const scale = Math.max(devicePixelRatio, MIN_DENSITY);
      return { width: Math.round(el.clientWidth * scale), height: Math.round(el.clientHeight * scale), scale };
    };
    const ro = new ResizeObserver(() => send({ type: 'size', ...size() }));
    const onVisible = () => send({ type: 'visible', visible: !document.hidden });
    const stop = () => {
      worker.terminate();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisible);
      canvas.remove();
    };
    const fail = () => { stop(); reject(); };
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      if (data !== 'listo') return fail();
      ro.observe(el);
      document.addEventListener('visibilitychange', onVisible);
      resolve(stop);
    };
    el.prepend(canvas);
    const offscreen = canvas.transferControlToOffscreen();
    send({ type: 'start', canvas: offscreen, src, moving, ...size() }, [offscreen]);
  });
}

/** Monta el metal dentro de `el` con el relieve de la palabra ya calculado (herramientas/palabra.html). */
export async function mountMetalWord(el: HTMLElement, src: string) {
  const moving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const off = await inWorker(el, src, moving).catch(async () => (await import('./metal-page')).inPage(el, src, moving, MIN_DENSITY));
  el.classList.add('is-ready');
  return () => {
    off();
    el.classList.remove('is-ready');
  };
}
