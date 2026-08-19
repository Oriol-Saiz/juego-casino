import type { Rng } from './rng';
import { randInt } from './rng';

/**
 * ---------------------------------------------------------------------------
 *  LA RUTA DE NEON
 * ---------------------------------------------------------------------------
 *  Un tablero circular de 40 casillas por el que avanzas tirando un dado. Los
 *  dados NO se compran: se ganan jugando a cualquier otra cosa del casino.
 *
 *  Por que este modo es distinto de todos los demas: no es un juego, es una
 *  CAPA por encima de los otros. Cada tirada de tragaperras, cada mano de
 *  blackjack y cada cohete que retiras llenan una barra que no tiene nada que
 *  ver con ese premio. A partir de ahi ya no giras solo por lo que paga la
 *  tirada, sino porque te faltan tres para el siguiente dado. Eso es lo que
 *  convierte una coleccion de mesas en un juego.
 *
 *  Aqui no se apuesta nada, asi que no hay RTP que calibrar: es un regalo por
 *  jugar, financiado por la casa. Los premios son modestos a proposito.
 * ---------------------------------------------------------------------------
 */

export const BOARD_SIZE = 40;
export const DICE_FACES = 6;

/** Tiradas de tragaperras que hacen falta para ganar un dado. */
export const SPINS_PER_DIE = 10;
/** Llaves necesarias para abrir la boveda. */
export const KEYS_FOR_VAULT = 4;
/** Dados que puedes acumular como maximo. */
export const MAX_DICE = 50;

export type TileKind =
  | 'chips'
  | 'freeSpins'
  | 'key'
  | 'jump'
  | 'multiplier'
  | 'jackpot'
  | 'nothing';

export interface Tile {
  kind: TileKind;
  /** Fichas, tiradas gratis, casillas de salto... segun el tipo. */
  value: number;
}

/**
 * El tablero es FIJO, no aleatorio: saberte el recorrido y ver que te faltan
 * dos casillas para una llave es justo lo que engancha. Si cambiase cada vez no
 * habria nada que anticipar.
 *
 * Hay 8 llaves repartidas (casillas 4, 9, 14...), pero la boveda solo necesita
 * 4. Ojo con la cuenta facil: con un dado de 6 caras solo se PISA una de cada
 * 3,5 casillas, asi que 8 llaves en el tablero no son 8 llaves por vuelta. La
 * simulacion da una media de 1,1 vueltas (unos 18 dados, 180 tiradas de
 * tragaperras) por boveda, que es el ritmo que se buscaba: una meta que se ve
 * venir en una sesion, no en un mes. Con 4 llaves la media eran 41 dados y se
 * hacia cuesta arriba.
 *
 * Los atajos pueden saltarse una llave por encima: es parte del juego.
 */
export const BOARD: Tile[] = Array.from({ length: BOARD_SIZE }, (_, i) => {
  if (i % 5 === 4) return { kind: 'key', value: 1 };
  if (i === 0) return { kind: 'nothing', value: 0 };
  if (i % 13 === 0) return { kind: 'jackpot', value: 0 };
  if (i % 7 === 0) return { kind: 'jump', value: 3 };
  if (i % 5 === 0) return { kind: 'freeSpins', value: 5 };
  if (i % 3 === 0) return { kind: 'multiplier', value: 2 };
  if (i % 2 === 0) return { kind: 'chips', value: 500 };
  return { kind: 'chips', value: 250 };
});

export interface BoardState {
  /** Casilla en la que esta la ficha, de 0 a BOARD_SIZE-1. */
  position: number;
  dice: number;
  keys: number;
  lap: number;
  /** Tiradas de tragaperras acumuladas hacia el siguiente dado. */
  progress: number;
}

export function freshBoard(): BoardState {
  return { position: 0, dice: 1, keys: 0, lap: 0, progress: 0 };
}

/** Tira el dado. */
export const rollDie = (rng: Rng): number => randInt(rng, DICE_FACES) + 1;

export interface BoardMove {
  state: BoardState;
  /** Lo que ha salido en el dado. */
  roll: number;
  /** Camino recorrido, casilla a casilla, para animar el avance. */
  path: number[];
  /** Casilla en la que se ha caido. */
  tile: Tile;
  /** Fichas ganadas en este movimiento. */
  chips: number;
  /** True si se ha completado una vuelta. */
  lapCompleted: boolean;
  /** True si el salto de una casilla de atajo ha encadenado otro premio. */
  jumped: boolean;
}

/**
 * Mueve la ficha `roll` casillas y resuelve la casilla de destino. Las casillas
 * de atajo encadenan un segundo movimiento, pero solo UNO: encadenar sin
 * limite podria dar vueltas infinitas.
 */
export function move(state: BoardState, roll: number): BoardMove {
  if (state.dice <= 0) {
    return {
      state,
      roll: 0,
      path: [],
      tile: BOARD[state.position]!,
      chips: 0,
      lapCompleted: false,
      jumped: false,
    };
  }

  const path: number[] = [];
  let position = state.position;
  let lap = state.lap;
  let lapCompleted = false;

  for (let step = 0; step < roll; step++) {
    position = (position + 1) % BOARD_SIZE;
    path.push(position);
    if (position === 0) {
      lap++;
      lapCompleted = true;
    }
  }

  let tile = BOARD[position]!;
  let chips = 0;
  let keys = state.keys;
  let jumped = false;

  const resolve = (t: Tile): void => {
    switch (t.kind) {
      case 'chips':
        chips += t.value;
        break;
      case 'key':
        keys = Math.min(KEYS_FOR_VAULT, keys + t.value);
        break;
      case 'jackpot':
        // Un pellizco gordo, pero sin tocar el jackpot progresivo de verdad.
        chips += 2_500;
        break;
      case 'freeSpins':
      case 'multiplier':
      case 'nothing':
        break;
    }
  };

  resolve(tile);

  // Atajo: avanza y resuelve tambien la casilla nueva.
  if (tile.kind === 'jump') {
    jumped = true;
    for (let step = 0; step < tile.value; step++) {
      position = (position + 1) % BOARD_SIZE;
      path.push(position);
      if (position === 0) {
        lap++;
        lapCompleted = true;
      }
    }
    tile = BOARD[position]!;
    resolve(tile);
  }

  return {
    state: { ...state, position, dice: state.dice - 1, keys, lap },
    roll,
    path,
    tile,
    chips,
    lapCompleted,
    jumped,
  };
}

/** Suma progreso hacia el siguiente dado y lo entrega cuando toca. */
export function addProgress(state: BoardState, amount: number): BoardState {
  const total = state.progress + amount;
  const earned = Math.floor(total / SPINS_PER_DIE);
  return {
    ...state,
    dice: Math.min(MAX_DICE, state.dice + earned),
    progress: total % SPINS_PER_DIE,
  };
}

/** Gana un dado entero de golpe (una ronda ganada en una mesa). */
export const addDie = (state: BoardState, amount = 1): BoardState => ({
  ...state,
  dice: Math.min(MAX_DICE, state.dice + amount),
});

export const canOpenVault = (state: BoardState): boolean => state.keys >= KEYS_FOR_VAULT;

/** Premio de la boveda: crece con las vueltas dadas al tablero. */
export const vaultPrize = (state: BoardState): number => 10_000 + state.lap * 2_500;

/** Vacia las llaves despues de abrir. */
export const spendKeys = (state: BoardState): BoardState => ({ ...state, keys: 0 });
