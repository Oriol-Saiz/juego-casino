/**
 * Generador de numeros aleatorios.
 *
 * El motor NUNCA llama a Math.random directamente: siempre recibe un Rng como
 * parametro. Eso permite que los tests usen una semilla fija y obtengan
 * exactamente el mismo resultado cada vez, que es lo que hace la matematica
 * del juego demostrable en lugar de opinable.
 */

/** Devuelve un numero en [0, 1). */
export type Rng = () => number;

/**
 * mulberry32: PRNG de 32 bits, rapidisimo y con distribucion suficientemente
 * buena para simular cientos de millones de tiradas.
 */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rng de produccion: usa crypto si esta disponible, con fallback a Math.random. */
export const systemRng: Rng = () => {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (c && typeof c.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  return Math.random();
};

/** Entero en [0, max). */
export const randInt = (rng: Rng, max: number): number => Math.floor(rng() * max);

/** Elemento aleatorio de un array (asume array no vacio). */
export const pick = <T>(rng: Rng, arr: readonly T[]): T => arr[randInt(rng, arr.length)]!;

/** Copia mezclada con Fisher-Yates. */
export function shuffle<T>(rng: Rng, arr: readonly T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
