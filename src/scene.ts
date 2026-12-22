import { whenIdle } from './idle';

export function mountScene(root: HTMLElement) {
  const metal = root.querySelector<HTMLElement>('.metal')!;
  const photo = root.querySelector<HTMLImageElement>('.photo')!;
  let unmount: (() => void) | undefined;
  let alive = true;

  // el recorte de la persona se vería suelto si apareciera antes que la foto
  photo.decode().catch(() => {}).then(() => root.classList.add('has-photo'));

  // la palabra ya se ve con el CSS; el metal es un adorno que llega después, sin frenar la carga
  whenIdle(async () => {
    if (!alive) return;
    const { mountMetalWord } = await import('./metal');
    const off = await mountMetalWord(metal, new URL(`${import.meta.env.BASE_URL}palabra-metal.webp`, document.baseURI).href);
    if (alive) unmount = off;
    else off();
  });

  return function cleanup() {
    alive = false;
    unmount?.();
  };
}
