import { ShaderMount, liquidMetalFragmentShader } from '@paper-design/shaders';
import { uniforms } from './metal-uniforms';

/** Respaldo para navegadores sin WebGL en workers: el mismo metal en el hilo principal. */
export async function inPage(el: HTMLElement, src: string, moving: boolean, minDensity: number) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const mount = new ShaderMount(el, liquidMetalFragmentShader, { ...uniforms, u_image: image }, undefined, moving ? 1 : 0, 0, minDensity, undefined, ['u_image']);
  return () => mount.dispose();
}
