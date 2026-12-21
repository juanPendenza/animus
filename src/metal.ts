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
      u_colorTint: getShaderColorFromString('#b4cad8'),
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

