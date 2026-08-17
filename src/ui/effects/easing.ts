/**
 * Curvas de aceleracion.
 *
 * Aqui esta buena parte de la diferencia entre un juego que se siente barato y
 * uno que se siente caro. Una animacion lineal parece de robot; una con
 * `easeOutBack` sobrepasa el destino y vuelve, y el cerebro la lee como un
 * objeto con peso.
 */

export const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);

export const easeInCubic = (t: number): number => Math.pow(clamp01(t), 3);

export const easeInOutCubic = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export const easeOutQuint = (t: number): number => 1 - Math.pow(1 - clamp01(t), 5);

/**
 * Sobrepasa el destino y vuelve. `overshoot` controla cuanto se pasa:
 * 1.7 es el valor clasico para un rebote que se nota sin marear.
 */
export function easeOutBack(t: number, overshoot = 1.70158): number {
  const x = clamp01(t) - 1;
  const c = overshoot;
  return 1 + (c + 1) * Math.pow(x, 3) + c * Math.pow(x, 2);
}

/** Rebote elastico con varias oscilaciones, para los premios gordos. */
export function easeOutElastic(t: number): number {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  const p = (2 * Math.PI) / 3;
  return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * p) + 1;
}

/** Rebote tipo pelota: cae y bota. */
export function easeOutBounce(t: number): number {
  let x = clamp01(t);
  const n = 7.5625;
  const d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
}

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Interpolacion inversa: en que punto de [a, b] esta v. */
export const inverseLerp = (a: number, b: number, v: number): number =>
  a === b ? 0 : clamp01((v - a) / (b - a));
