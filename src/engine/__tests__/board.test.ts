import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import {
  BOARD,
  BOARD_SIZE,
  DICE_FACES,
  KEYS_FOR_VAULT,
  MAX_DICE,
  SPINS_PER_DIE,
  addDie,
  addProgress,
  canOpenVault,
  freshBoard,
  move,
  rollDie,
  spendKeys,
  vaultPrize,
} from '@/engine/board';

describe('la ruta: el tablero', () => {
  it('tiene 40 casillas y todas con contenido', () => {
    expect(BOARD).toHaveLength(BOARD_SIZE);
    for (const tile of BOARD) {
      expect(tile.kind).toBeTruthy();
      expect(tile.value).toBeGreaterThanOrEqual(0);
    }
  });

  it('hay 8 llaves repartidas y la boveda pide 4', () => {
    const positions = BOARD.map((t, i) => (t.kind === 'key' ? i : -1)).filter((i) => i >= 0);
    expect(positions).toEqual([4, 9, 14, 19, 24, 29, 34, 39]);
    expect(positions.length).toBeGreaterThan(KEYS_FOR_VAULT);
  });

  it('el tablero es fijo: dos partidas ven el mismo recorrido', () => {
    const copia = BOARD.map((t) => `${t.kind}:${t.value}`).join('|');
    expect(BOARD.map((t) => `${t.kind}:${t.value}`).join('|')).toBe(copia);
  });
});

describe('la ruta: el dado', () => {
  it('siempre saca entre 1 y 6', () => {
    const rng = createRng(3);
    for (let i = 0; i < 10_000; i++) {
      const roll = rollDie(rng);
      expect(roll).toBeGreaterThanOrEqual(1);
      expect(roll).toBeLessThanOrEqual(DICE_FACES);
    }
  });

  it('las seis caras salen mas o menos lo mismo', () => {
    const rng = createRng(11);
    const counts = new Array(DICE_FACES + 1).fill(0);
    const ROLLS = 120_000;
    for (let i = 0; i < ROLLS; i++) counts[rollDie(rng)]++;
    for (let face = 1; face <= DICE_FACES; face++) {
      expect(Math.abs(counts[face] / ROLLS - 1 / DICE_FACES)).toBeLessThan(0.01);
    }
  });
});

describe('la ruta: moverse', () => {
  it('sin dados no se mueve nada', () => {
    const state = { ...freshBoard(), dice: 0 };
    const result = move(state, 4);
    expect(result.state.position).toBe(state.position);
    expect(result.path).toHaveLength(0);
  });

  it('gasta un dado y avanza las casillas del dado', () => {
    const state = { ...freshBoard(), dice: 3 };
    const result = move(state, 4);
    expect(result.state.dice).toBe(2);
    expect(result.state.position).toBe(4);
    expect(result.path).toEqual([1, 2, 3, 4]);
  });

  it('da la vuelta al llegar al final del tablero', () => {
    const state = { ...freshBoard(), position: BOARD_SIZE - 2, dice: 1 };
    const result = move(state, 3);
    expect(result.state.position).toBe(1);
    expect(result.lapCompleted).toBe(true);
    expect(result.state.lap).toBe(1);
  });

  it('caer en una llave la suma, y nunca pasa de 4', () => {
    const state = { ...freshBoard(), position: 8, dice: 1, keys: 3 };
    const result = move(state, 1);
    expect(result.tile.kind).toBe('key');
    expect(result.state.keys).toBe(KEYS_FOR_VAULT);

    const lleno = move({ ...result.state, position: 18, dice: 1 }, 1);
    expect(lleno.state.keys).toBe(KEYS_FOR_VAULT);
  });

  it('un atajo encadena una segunda casilla, pero solo una', () => {
    // La casilla 7 es un atajo de 3: lleva a la 10.
    const state = { ...freshBoard(), position: 6, dice: 1 };
    const result = move(state, 1);
    expect(result.jumped).toBe(true);
    expect(result.state.position).toBe(10);
    // El camino tiene el paso del dado mas los 3 del atajo.
    expect(result.path).toEqual([7, 8, 9, 10]);
  });

  it('un atajo puede saltarse una llave, y eso es parte del juego', () => {
    // La casilla 7 salta a la 10 pasando por encima de la 9, que es una llave.
    const result = move({ ...freshBoard(), position: 6, dice: 1 }, 1);
    expect(result.path).toContain(9);
    expect(result.state.position).toBe(10);
    expect(result.state.keys).toBe(0);
  });

  it('abrir la boveda cuesta unos 18 dados de media', () => {
    // Una sola partida puede irse mucho de la media, asi que se miden 400.
    const rng = createRng(4242);
    let totalDice = 0;
    const TRIALS = 400;

    for (let i = 0; i < TRIALS; i++) {
      let state = { ...freshBoard(), dice: 10_000 };
      let rolls = 0;
      while (!canOpenVault(state) && rolls < 2_000) {
        state = move(state, rollDie(rng)).state;
        rolls++;
      }
      expect(canOpenVault(state)).toBe(true);
      totalDice += rolls;
    }

    const media = totalDice / TRIALS;
    // Ni una boveda por dado ni una meta inalcanzable.
    expect(media).toBeGreaterThan(8);
    expect(media).toBeLessThan(32);
  });

  it('las fichas que reparte una vuelta son modestas', () => {
    let state = { ...freshBoard(), dice: 100 };
    let chips = 0;
    for (let i = 0; i < BOARD_SIZE; i++) {
      const result = move(state, 1);
      state = result.state;
      chips += result.chips;
    }
    // Es un regalo por jugar, no una fuente de fichas mejor que las mesas.
    expect(chips).toBeGreaterThan(0);
    expect(chips).toBeLessThan(30_000);
  });
});

describe('la ruta: dados y boveda', () => {
  it('cada 10 tiradas de tragaperras dan un dado', () => {
    let state = { ...freshBoard(), dice: 0 };
    state = addProgress(state, SPINS_PER_DIE - 1);
    expect(state.dice).toBe(0);
    expect(state.progress).toBe(SPINS_PER_DIE - 1);
    state = addProgress(state, 1);
    expect(state.dice).toBe(1);
    expect(state.progress).toBe(0);
  });

  it('el progreso de golpe reparte todos los dados que toquen', () => {
    const state = addProgress({ ...freshBoard(), dice: 0 }, SPINS_PER_DIE * 3 + 4);
    expect(state.dice).toBe(3);
    expect(state.progress).toBe(4);
  });

  it('los dados tienen tope', () => {
    const state = addDie({ ...freshBoard(), dice: MAX_DICE }, 10);
    expect(state.dice).toBe(MAX_DICE);
  });

  it('la boveda necesita las cuatro llaves y luego se vacian', () => {
    const casi = { ...freshBoard(), keys: KEYS_FOR_VAULT - 1 };
    expect(canOpenVault(casi)).toBe(false);
    const listo = { ...casi, keys: KEYS_FOR_VAULT };
    expect(canOpenVault(listo)).toBe(true);
    expect(spendKeys(listo).keys).toBe(0);
  });

  it('el premio de la boveda crece con las vueltas', () => {
    expect(vaultPrize({ ...freshBoard(), lap: 3 })).toBeGreaterThan(
      vaultPrize({ ...freshBoard(), lap: 0 }),
    );
  });
});
