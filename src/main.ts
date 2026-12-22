import './base.css';
import './scene.css';
import './glass.css';
import { whenIdle } from './idle';
import { mountScene } from './scene';

const scene = document.querySelector<HTMLElement>('.scene')!;
const cleanups = [mountScene(scene)];

// la refracción es un detalle sobre el vidrio del CSS: puede esperar
whenIdle(async () => {
  const { mountGlass } = await import('./glass');
  cleanups.push(mountGlass(document.querySelector<HTMLElement>('.glass')!, document.querySelector<SVGFilterElement>('#glass-lens')!));
});

// la malla solo existe para el ratón: se descarga cuando se mueve uno
async function onFirstMouse(ev: PointerEvent) {
  if (ev.pointerType === 'touch') return;
  scene.removeEventListener('pointermove', onFirstMouse);
  const { mountTrail } = await import('./trail');
  cleanups.push(mountTrail(scene, document.querySelector<HTMLCanvasElement>('.trail')!));
}
scene.addEventListener('pointermove', onFirstMouse);

import.meta.hot?.dispose(() => cleanups.forEach((off) => off()));
