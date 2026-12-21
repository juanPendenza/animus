import { wordMask, mountMetalWord } from './metal';

export function mountScene(root: HTMLElement, word = 'Animus') {
  const monument = root.querySelector<HTMLElement>('.monument')!;
  const metal = root.querySelector<HTMLElement>('.metal')!;
  let unmount: (() => void) | undefined;
  let maskUrl = '';
  let alive = true;
  // el procesamiento de la máscara es pesado: solo cuando la escena se acerca a la pantalla
  const io = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const mask = await wordMask(word);
    if (!alive) return;
    maskUrl = URL.createObjectURL(await mask.convertToBlob({ type: 'image/png' }));
    monument.style.setProperty('--ar', String(mask.width / mask.height));
    monument.style.setProperty('--mask', `url(${maskUrl})`); // url() sin comillas: es una URL blob:
    monument.classList.add('has-mask');
    const off = await mountMetalWord(metal, mask);
    if (alive) unmount = off;
    else off();
  }, { rootMargin: '400px' });
  io.observe(root);
  return function cleanup() {
    alive = false;
    io.disconnect();
    unmount?.();
    if (maskUrl) URL.revokeObjectURL(maskUrl);
  };
}

