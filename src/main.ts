import './base.css';
import './scene.css';
import './glass.css';
import { mountScene } from './scene';
import { mountGlass } from './glass';
import { mountTrail } from './trail';

const unmountScene = mountScene(document.querySelector<HTMLElement>('.scene')!, 'Animus');
const unmountGlass = mountGlass(
  document.querySelector<HTMLElement>('.glass')!,
  document.querySelector<SVGFilterElement>('#glass-lens')!,
);
const unmountTrail = mountTrail(
  document.querySelector<HTMLElement>('.scene')!,
  document.querySelector<HTMLCanvasElement>('.trail')!,
);

import.meta.hot?.dispose(() => {
  unmountScene();
  unmountGlass();
  unmountTrail();
});
