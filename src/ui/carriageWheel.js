// @ts-check
export const WHEEL_SPOKES = 6;

/**
 * @param {CanvasRenderingContext2D | any} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
export function wheelPath(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
  for (let i = 0; i < WHEEL_SPOKES; i++) {
    const a = (i * Math.PI * 2) / WHEEL_SPOKES;
    ctx.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.moveTo(x + r * 0.3, y);
  ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
}
