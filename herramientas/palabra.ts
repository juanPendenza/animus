import { toProcessedLiquidMetal } from '@paper-design/shaders';

const FONT = '900 400px Satoshi'; // la fuente de la marca en el peso más grueso que tenga

/** La máscara de la palabra: blanca sobre transparente, con margen para que el contorno respire. */
async function wordMask(text: string) {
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

const word = new URLSearchParams(location.search).get('palabra') ?? 'Animus';
const mask = await wordMask(word);
const blob = await mask.convertToBlob({ type: 'image/png' });
const { pngBlob } = await toProcessedLiquidMetal(new File([blob], 'mask.png', { type: 'image/png' }));

const out = document.querySelector('#salida')!;
out.textContent = `aspect-ratio: ${mask.width} / ${mask.height}\n`;
for (const [name, data] of [['palabra-mascara.png', blob], ['palabra-metal.png', pngBlob]] as const) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.textContent = `${name}\n`;
  out.append(a);
}
document.body.dataset.listo = '1';
