import { getShaderColorFromString, ShaderFitOptions, LiquidMetalShapes } from '@paper-design/shaders';

/** El aspecto del metal: lo comparten el worker y el respaldo en el hilo principal. */
export const uniforms = {
  u_colorBack: getShaderColorFromString('rgba(0,0,0,0)'),
  u_colorTint: getShaderColorFromString('#b4cad8'),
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
};
