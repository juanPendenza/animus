# Campo — ProfitizeBuild
Objetivo: un pie de página que es una escena: la foto de un campo al atardecer nace del fondo oscuro de la página en un degradado, y el nombre de la marca en metal líquido (un shader de verdad) se posa en el horizonte como un monumento, con la base hundiéndose en la neblina y la cabeza de una persona delante de ella. Sobre el suelo del campo, la marca, la frase y las columnas de enlaces.

Contexto
  Tres capas fijadas a coordenadas de la foto (no de la pantalla), por eso el monumento sigue posado en el horizonte con cualquier recorte: la foto, la palabra en metal (el shader LiquidMetal de Paper, @paper-design/shaders, sobre una máscara de la palabra dibujada en canvas) y, delante, la neblina y un recorte de la persona. El cielo de la foto se refleja en el cromo: un degradado recortado por la misma máscara de la palabra, en soft-light.
  Archivos del bundle: campo-1536.webp y campo-1024.webp (la foto, 1536 × 1024, horizonte al 62.5% de la altura), campo-pessoa.webp (el recorte de la cabeza y los hombros, 112 × 64, ya posicionado en las coordenadas de la foto) y noise.png (la textura de grano). Copia los cuatro a la carpeta de archivos públicos del proyecto (public/ en Vite y en Next.js). Si el sitio corre en una subruta (basePath, base de Vite), antepón esa ruta a las rutas de los archivos.
  El procesamiento de la máscara de la palabra tarda de 1 a 5 segundos, según la máquina: el metal entra con un fade cuando está listo, y mientras tanto el campo ya está completo.

Antes de empezar
  Mira el stack del proyecto y sigue su patrón: en React/Next.js, un componente FooterCampo ('use client' solo en la parte del metal) con el CSS en un .module.css; en HTML/Vite sin framework, footer-campo.css + footer-campo.js. Con Tailwind, deja el CSS en un archivo propio: las container queries, las máscaras y los cálculos en coordenadas de la foto no caben en clases utilitarias.
  La palabra del monumento es el nombre de la marca, corto (hasta 6 letras se lee mejor; sin letras con descendente, como g, j, p, q, y, porque la base se posa en el horizonte). En el ejemplo: "Vasto" (aparece en el monumento, en la marca del .info y en el ©).
  Fuente: la máscara de la palabra se dibuja en canvas con la fuente de la marca en el peso más grueso que tenga, y esa fuente tiene que estar cargada en la página. Satoshi es gratis en Fontshare: <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,900&display=swap">. El pie de página hereda la fuente del body (font-family: 'Satoshi', system-ui, sans-serif); el texto del .info usa 400 y 500, solo el monumento usa 900.

Colores
  Fondo de la página #06070a (el mismo del body, sin un fondo propio en el pie de página). Tinte del metal #eee6f6.
  Cielo reflejado en el cromo: linear-gradient(180deg, #9a8cf2 18%, #eee6f6 46%, #e7a0be 70%, #f0b49a 76%), los colores del cielo de la foto.
  Neblina rgba(150,118,156,.62). Texto blanco; enlaces rgba(255,255,255,.7).

Implementación
  1. npm i @paper-design/shaders@0.0.81 (versión fijada).
  2. Estructura:
     footer.scene (grid de una celda: .view y .info ocupan la misma área)
       div.view (aria-hidden, la ventana de la escena, container-type: size)
         div.plate (la foto a escala, con todo lo que va fijado a ella)
           img.photo: <img class="photo" src="/campo-1536.webp" srcset="/campo-1024.webp 1024w, /campo-1536.webp 1536w" sizes="(max-width: 640px) 1280px, 100vw" width="1536" height="1024" alt="" loading="lazy" decoding="async"> (la foto puede quedar más ancha que la pantalla: por eso 1280px en el celular)
           div.monument → span.metal (el shader) + span.sky (el reflejo)
           span.mist
           img.person: <img class="person" src="/campo-pessoa.webp" width="112" height="64" alt="" loading="lazy" decoding="async">
       div.info: marca + frase · nav con 4 columnas de enlaces · © abajo, centrado
  3. CSS (pégalo tal cual):

.scene {
  --hz: 0.625;    /* línea del horizonte, fracción de la altura de la foto */
  --anchor: 0.5;  /* dónde cae el horizonte en la ventana de la escena */
  position: relative;
  isolation: isolate;
  display: grid;
  overflow: hidden;
  /* el fondo es obligatorio: el grano en overlay necesita algo debajo dentro del grupo aislado,
     si no, se ve claro donde termina la foto (en el celular se vuelve una franja debajo de la foto) */
  background: #06070a;
  color: #fff;
}
/* grano sobre el fondo oscuro, que entra junto con la escena (si empezara de golpe, marcaría una línea) */
.scene::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  background-image: url('/noise.png'); /* el noise.png del bundle */
  background-size: 160px;
  opacity: 0.09;
  mix-blend-mode: overlay;
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 32%);
  mask-image: linear-gradient(to bottom, transparent, #000 32%);
}
.view, .info { grid-area: 1 / 1; }
.view {
  position: relative;
  height: clamp(680px, 54vw, 940px);
  container-type: size;
  overflow: hidden;
  /* el cielo nace del fondo oscuro, sin corte */
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.35) 12%, rgba(0, 0, 0, 0.8) 22%, #000 32%);
  mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.35) 12%, rgba(0, 0, 0, 0.8) 22%, #000 32%);
}
/* sombra sobre el suelo del campo para que el texto se lea */
.view::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
  background:
    linear-gradient(to top, rgba(6, 7, 10, 0.78) 0%, rgba(6, 7, 10, 0.35) 22%, transparent 40%),
    linear-gradient(to bottom, rgba(6, 7, 10, 0.55) 0%, transparent 16%);
}
/* la foto cubre la ventana manteniendo la proporción (1.5) y el horizonte queda siempre en --anchor de la altura */
.plate {
  --ph: max(100cqw / 1.5, 142cqh);
  position: absolute;
  left: 50%;
  top: calc(var(--anchor) * 100cqh - var(--hz) * var(--ph));
  width: calc(var(--ph) * 1.5);
  height: var(--ph);
  transform: translateX(-50%);
}
.photo { position: absolute; inset: 0; width: 100%; height: 100%; }
/* la base del glifo (75.4% de la altura de la máscara) se posa en el horizonte y se hunde en la neblina */
.monument {
  position: absolute;
  z-index: 1;
  visibility: hidden; /* hasta que el JS grabe --ar y --mask: sin la máscara, el reflejo cubriría la caja entera */
  left: 50%;
  top: calc(var(--hz) * 100%);
  width: min(42%, 98cqw);
  aspect-ratio: var(--ar); /* ancho/alto de la máscara de la palabra, grabado por el JS */
  transform: translate(-50%, -75.4%);
  -webkit-mask-image: linear-gradient(to top, transparent 24%, rgba(0, 0, 0, 0.5) 26.5%, #000 31%);
  mask-image: linear-gradient(to top, transparent 24%, rgba(0, 0, 0, 0.5) 26.5%, #000 31%);
}
.monument.has-mask { visibility: visible; }
.metal { position: absolute; inset: 0; display: block; opacity: 0; transition: opacity 0.8s cubic-bezier(0.23, 1, 0.32, 1); filter: saturate(0.94) brightness(0.96); }
.metal.is-ready { opacity: 1; }
.metal > canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
/* el cielo reflejado en el cromo: solo dentro del glifo (la misma máscara), en soft-light */
.sky {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: linear-gradient(180deg, #9a8cf2 18%, #eee6f6 46%, #e7a0be 70%, #f0b49a 76%);
  -webkit-mask: var(--mask) center / 100% 100% no-repeat;
  mask: var(--mask) center / 100% 100% no-repeat;
  mix-blend-mode: soft-light;
  opacity: 0.6;
}
.mist {
  position: absolute;
  z-index: 1;
  left: 50%;
  top: calc(var(--hz) * 100% - 0.9%);
  width: 62%;
  height: 4.2%;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(150, 118, 156, 0.62), rgba(150, 118, 156, 0.3) 55%, transparent);
  filter: blur(6px);
  pointer-events: none;
}
/* la cabeza y los hombros de la persona delante de la base del monumento (coordenadas de la foto de 1536 × 1024) */
.person { position: absolute; z-index: 2; left: calc(696 / 1536 * 100%); top: calc(616 / 1024 * 100%); width: calc(112 / 1536 * 100%); height: auto; }

.info {
  position: relative;
  z-index: 6;
  align-self: end;
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: start;
  gap: 24px 48px;
  padding: 0 clamp(20px, 5vw, 72px) 32px;
}
.brand { display: grid; gap: 14px; }
.word { margin: 0; font-size: clamp(30px, 2.6vw, 38px); font-weight: 400; letter-spacing: -0.04em; line-height: 1; text-shadow: 0 2px 24px rgba(0, 0, 0, 0.5); }
.tagline { margin: 0; font-size: 15.5px; color: rgba(255, 255, 255, 0.72); text-shadow: 0 1px 12px rgba(0, 0, 0, 0.6); }
.cols { display: grid; grid-template-columns: repeat(4, auto); gap: 0 clamp(36px, 4.4vw, 64px); }
.col h3 { margin: 0 0 12px; font-size: 14.5px; font-weight: 500; letter-spacing: -0.01em; }
.col ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.col a { font-size: 14.5px; color: rgba(255, 255, 255, 0.7); text-shadow: 0 1px 12px rgba(0, 0, 0, 0.6); transition: color 0.2s; }
.col a:hover { color: #fff; }
.copy { grid-column: 1 / -1; justify-self: center; margin: 0; font-size: 13.5px; color: rgba(255, 255, 255, 0.66); }

/* celular: la escena se vuelve un cuadro alto y el texto baja al suelo oscuro */
@media (max-width: 760px) {
  .scene { --anchor: 0.46; }
  .view { height: 600px; }
  .view::after { background: linear-gradient(to top, #06070a 0%, rgba(6, 7, 10, 0.6) 22%, transparent 42%), linear-gradient(to bottom, rgba(6, 7, 10, 0.5) 0%, transparent 18%); }
  .info { grid-area: auto; grid-template-columns: 1fr 1fr; gap: 32px 24px; margin-top: -64px; padding: 0 20px 32px; }
  .brand, .copy, .cols { grid-column: 1 / -1; }
  .cols { grid-template-columns: 1fr 1fr; gap: 28px 24px; }
  .copy { justify-self: start; }
}

  4. La palabra en metal (crea footer-metal.ts y pega):

import { ShaderMount, liquidMetalFragmentShader, toProcessedLiquidMetal, getShaderColorFromString, ShaderFitOptions, LiquidMetalShapes } from '@paper-design/shaders';

const FONT = '900 400px Satoshi'; // la fuente de la marca en el peso más grueso que tenga, ya cargada en la página

/** La máscara de la palabra: blanca sobre transparente, con margen para que el contorno respire. */
export async function wordMask(text: string) {
  await document.fonts.load(FONT);
  const m = new OffscreenCanvas(1, 1).getContext('2d')!;
  m.font = FONT;
  m.letterSpacing = '-8px';
  const pad = 80;
  const c = new OffscreenCanvas(Math.ceil(m.measureText(text).width) + pad * 2, 400 + pad * 2);
  const x = c.getContext('2d')!;
  x.font = FONT;
  x.letterSpacing = '-8px';
  x.fillStyle = '#fff';
  x.textBaseline = 'middle';
  x.fillText(text, pad, c.height / 2 + 14);
  return c;
}

/** Monta el metal dentro de `el` con la máscara ya dibujada. Devuelve la función para desmontarlo. */
export async function mountMetalWord(el: HTMLElement, mask: OffscreenCanvas) {
  const blob = await mask.convertToBlob({ type: 'image/png' });
  const { pngBlob } = await toProcessedLiquidMetal(new File([blob], 'mask.png', { type: 'image/png' }));
  const image = new Image();
  image.src = URL.createObjectURL(pngBlob);
  await image.decode();
  if (!el.isConnected) return () => {};
  const mount = new ShaderMount(
    el,
    liquidMetalFragmentShader,
    {
      u_colorBack: getShaderColorFromString('rgba(0,0,0,0)'),
      u_colorTint: getShaderColorFromString('#eee6f6'),
      u_image: image,
      u_isImage: true,
      u_shape: LiquidMetalShapes.none,
      u_repetition: 2.2,
      u_softness: 0.08,
      u_shiftRed: 0.3,
      u_shiftBlue: 0.3,
      u_distortion: 0.1,
      u_contour: 0.5,
      u_angle: 80,
      u_fit: ShaderFitOptions.contain,
      u_scale: 1,
      u_rotation: 0,
      u_offsetX: 0,
      u_offsetY: 0,
      u_originX: 0.5,
      u_originY: 0.5,
      u_worldWidth: 0,
      u_worldHeight: 0,
    },
    undefined, // atributos del contexto WebGL (por defecto)
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, // velocidad: 0 deja el metal quieto
    0, // cuadro inicial
    2, // densidad mínima de píxeles, para que el metal salga nítido
    undefined, // límite de píxeles (por defecto)
    ['u_image'], // uniforms con mipmap
  );
  el.classList.add('is-ready');
  return () => {
    mount.dispose();
    el.classList.remove('is-ready');
  };
}

  5. Montaje (en el cliente: en un useEffect en React, con el retorno llamando a cleanup(); en HTML puro, en el script de la página). Pega y ajusta la palabra:

import { wordMask, mountMetalWord } from './footer-metal';

export function mountFooterCampo(root: HTMLElement, word = 'Vasto') {
  const monument = root.querySelector<HTMLElement>('.monument')!;
  const metal = root.querySelector<HTMLElement>('.metal')!;
  let unmount: (() => void) | undefined;
  let maskUrl = '';
  let alive = true;
  // el procesamiento de la máscara es pesado: solo cuando el pie de página se acerca a la pantalla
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

     El mismo canvas de la máscara alimenta el shader y el reflejo (--mask), por eso el cielo cae exactamente sobre el glifo del metal.
  6. Texto del .info (ejemplo, cámbialo por el del cliente): marca "Vasto" + "Retiros de enfoque para quienes crean." · Retiros (Montaña, Costa, Desierto) · Estudio (Nosotros, Diario, Prensa) · Contacto (WhatsApp, Correo, Instagram) · Legal (Términos, Privacidad) · "© 2026 Vasto · Valle de Bravo, México".
  7. Otra foto: genera una 3:2 (1536 × 1024) de un campo abierto al atardecer, cielo con franjas rosas y lilas, horizonte recto al 62.5% de la altura, una persona de espaldas en una mesa con laptop en el centro, justo debajo del horizonte, grano de película. Recorta la cabeza y los hombros en un PNG/WebP transparente y ajusta los números de .person (posición y ancho en la foto). Si el horizonte cae a otra altura, cambia --hz; los colores del .sky deben seguir el cielo de la foto.

Ajustes
  Tamaño del monumento: el 42% de .monument. Altura del horizonte en la ventana: --anchor. Metal más calmado o más vivo: u_repetition y u_distortion. El reflejo del metal varía a lo largo de la palabra (unas letras reflejan más, otras quedan mate): si queda demasiado mate, sube u_repetition a 2.6 o 3, o baja la opacidad del .sky a 0.4. Cuánto se hunde la base: los 24% / 31% de la máscara del .monument.

Verificación
  - El cielo nace del fondo oscuro sin línea de corte; el grano entra junto y, en el celular, no hay franja entre la foto y el texto.
  - La palabra en metal se posa en el horizonte, con la base desapareciendo en la neblina, y la cabeza de la persona queda delante de ella.
  - Al redimensionar la ventana de 1440 a 1024 y a 390 px, el monumento sigue en el horizonte (sigue a la foto, no a la pantalla).
  - El reflejo de color queda solo dentro de las letras, alineado con el metal.
  - El shader solo se monta cerca de la pantalla (revísalo en DevTools) y con prefers-reduced-motion el metal queda quieto.
  - Los enlaces responden al clic y se leen bien sobre el campo.
