import { liquidMetalFragmentShader } from '@paper-design/shaders';
// el paquete no exporta el vertex shader: se toma de su carpeta (versión fijada en package.json)
import { vertexShaderSource } from '../node_modules/@paper-design/shaders/dist/vertex-shader.js';
import { uniforms } from './metal-uniforms';

export type ToWorker =
  | { type: 'start'; canvas: OffscreenCanvas; src: string; moving: boolean; width: number; height: number; scale: number }
  | { type: 'size'; width: number; height: number; scale: number }
  | { type: 'visible'; visible: boolean };

// dibuja el metal fuera del hilo principal: compilar el shader ya no congela la página
let gl: WebGL2RenderingContext | null = null;
let at: (name: string) => WebGLUniformLocation | null;
let frame = 0;
let time = 0;
let last = 0;
let moving = false;
let visible = true;

function compile(ctx: WebGL2RenderingContext, type: number, source: string) {
  const shader = ctx.createShader(type)!;
  ctx.shaderSource(shader, source);
  ctx.compileShader(shader);
  return shader;
}

function draw(now: number) {
  if (!gl) return;
  if (last) time += now - last;
  last = now;
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform1f(at('u_time'), time / 1000);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  frame = moving && visible ? requestAnimationFrame(draw) : 0;
}

function resize(width: number, height: number, scale: number) {
  if (!gl) return;
  gl.canvas.width = width;
  gl.canvas.height = height;
  gl.viewport(0, 0, width, height);
  gl.uniform2f(at('u_resolution'), width, height);
  gl.uniform1f(at('u_pixelRatio'), scale);
}

async function start(msg: Extract<ToWorker, { type: 'start' }>) {
  const ctx = msg.canvas.getContext('webgl2');
  if (!ctx) throw new Error('sin WebGL2');
  const blob = await (await fetch(msg.src)).blob();
  const image = await createImageBitmap(blob, { premultiplyAlpha: 'none' });
  const program = ctx.createProgram()!;
  ctx.attachShader(program, compile(ctx, ctx.VERTEX_SHADER, vertexShaderSource));
  ctx.attachShader(program, compile(ctx, ctx.FRAGMENT_SHADER, liquidMetalFragmentShader));
  ctx.linkProgram(program);
  if (!ctx.getProgramParameter(program, ctx.LINK_STATUS)) throw new Error('el shader no compila');
  ctx.useProgram(program);

  const places = new Map<string, WebGLUniformLocation | null>();
  at = (name) => {
    if (!places.has(name)) places.set(name, ctx.getUniformLocation(program, name));
    return places.get(name)!;
  };
  ctx.bindBuffer(ctx.ARRAY_BUFFER, ctx.createBuffer());
  ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), ctx.STATIC_DRAW);
  ctx.enableVertexAttribArray(0);
  ctx.vertexAttribPointer(0, 2, ctx.FLOAT, false, 0, 0);

  ctx.bindTexture(ctx.TEXTURE_2D, ctx.createTexture());
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
  ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, ctx.RGBA, ctx.UNSIGNED_BYTE, image);
  ctx.generateMipmap(ctx.TEXTURE_2D);
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR_MIPMAP_LINEAR);
  ctx.uniform1i(at('u_image'), 0);
  ctx.uniform1f(at('u_imageAspectRatio'), image.width / image.height);
  for (const [name, value] of Object.entries(uniforms)) {
    if (Array.isArray(value)) ctx.uniform4fv(at(name), value);
    else if (typeof value === 'boolean') ctx.uniform1i(at(name), value ? 1 : 0);
    else ctx.uniform1f(at(name), value);
  }
  gl = ctx;
  moving = msg.moving;
  resize(msg.width, msg.height, msg.scale);
  draw(performance.now());
}

addEventListener('message', ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === 'start') {
    start(data).then(() => postMessage('listo'), () => postMessage('fallo'));
  } else if (data.type === 'size') {
    resize(data.width, data.height, data.scale);
    if (!frame) draw(performance.now());
  } else {
    visible = data.visible;
    last = 0;
    if (visible && moving && !frame) draw(performance.now());
  }
});
