/**
 * ---------------------------------------------------------------------------
 *  CONFIGURACION CENTRAL DE NEON FORTUNE
 * ---------------------------------------------------------------------------
 *  Todo lo que afecta al equilibrio del juego vive aqui. Si quieres que la
 *  maquina sea mas o menos generosa, se cambia UN numero: RTP_TARGET.
 *
 *  Como funciona la calibracion del RTP:
 *
 *   1. La tabla de pagos (data/paytable.ts) esta escrita en "fichas base", una
 *      unidad interna: solo importa la proporcion entre unos premios y otros.
 *   2. La simulacion (npm run rtp) mide el RTP que produce esa tabla con las
 *      tiras de rodillos reales: es el `measuredRtp` de cada maquina.
 *   3. Todos los pagos se multiplican por RTP_TARGET / measuredRtp, asi que el
 *      retorno final es exactamente el objetivo en cualquier maquina.
 *   4. El test rtp.test.ts vuelve a simular y falla si el resultado se desvia
 *      mas de RTP_TOLERANCE. El numero que se muestra en pantalla no es una
 *      promesa: es un valor verificado.
 * ---------------------------------------------------------------------------
 */

/** Retorno al jugador a largo plazo. 0.97 = de cada 100 creditos apostados, 97 vuelven. */
export const RTP_TARGET = 0.97;

/**
 * Factor que se aplica a los pagos de una maquina para llevarla al RTP objetivo.
 * `measuredRtp` es el retorno que produce su tabla de pagos sin escalar, medido
 * con la simulacion. Cada maquina lleva el suyo (ver data/machines.ts), asi que
 * todas acaban pagando el MISMO RTP aunque tengan tablas y volatilidades
 * distintas: el jugador no sale perdiendo por cambiar de maquina.
 */
export const scalarFor = (measuredRtp: number): number => RTP_TARGET / measuredRtp;

/**
 * Margen aceptado por el test de RTP. Una tragaperras volatil necesita muchas
 * tiradas para converger: con el 1,2 millones que usa el test por defecto la
 * desviacion tipica ronda el 0,6%, asi que 2 puntos es un margen honesto. La
 * medicion fina de `measuredRtp` se hace con SIM_SPINS=6000000.
 */
export const RTP_TOLERANCE = 0.02;

/**
 * CIFRAS MEDIDAS de la maquina principal, para poder ensenarlas en la pantalla
 * de estadisticas sin inventarselas. Salen de `npm run rtp` con 3 millones de
 * tiradas, y un test comprueba que siguen cuadrando: si alguien toca el
 * equilibrio y estos numeros dejan de ser ciertos, el test falla.
 */
export const MEASURED = {
  /** Tiradas que pagan algo. */
  hitFrequency: 0.548,
  /** Una tanda de tiradas gratis cada N tiradas. */
  freeSpinsEvery: 42,
  /** Un bonus de cofres cada N tiradas. */
  bonusEvery: 248,
  /** Tiradas del juego base que devuelven al menos lo apostado. */
  atLeastStake: 0.167,
} as const;

/** Cuantas tiradas gratis sobrevive un wild pegajoso (maquina egipcia). */
export const STICKY_WILD_LIFE = 2;

export const REELS = 5;
export const ROWS = 3;
export const PAYLINE_COUNT = 20;

/** Apuestas totales seleccionables. Se reparten entre las 20 lineas. */
export const BET_LEVELS = [20, 40, 100, 200, 400, 1000, 2000] as const;
export const DEFAULT_BET_INDEX = 2;

export const STARTING_CREDITS = 25_000;

/** Bono de rescate: si te quedas sin creditos, esto es gratis y siempre disponible. */
export const REFILL_AMOUNT = 2_500;
export const REFILL_COOLDOWN_MS = 5 * 60 * 1000;

/** Tiradas gratis. */
export const FREE_SPINS_AWARDED = 8;
/** El multiplicador sube 1 cada N tiradas gratis, empezando en x2. */
export const FREE_SPIN_MULTIPLIER_STEP = 4;
export const FREE_SPIN_MULTIPLIER_MAX = 10;
/** Scatters durante las tiradas gratis que dan una tanda extra. */
export const FREE_SPINS_RETRIGGER = 5;

/** Jackpot progresivo: crece con cada tirada de la sesion. */
export const JACKPOT_SEED = 50_000;
/** Porcentaje de cada apuesta que alimenta el jackpot (no sale de tus creditos). */
export const JACKPOT_CONTRIBUTION = 0.02;
/**
 * Probabilidad de que salte el jackpot por cada 1000 creditos apostados.
 * Con la apuesta por defecto (100) sale una vez cada 50.000 tiradas: es el
 * momento raro del juego, y esta fuera del RTP (es un extra, no sale de lo
 * apostado). En estadisticas se explica asi.
 */
export const JACKPOT_CHANCE_PER_1000_BET = 0.0002;

/** Progresion del jugador. */
export const XP_PER_SPIN = 4;
export const XP_PER_WIN_RATIO = 6; // XP extra = ratio * (premio / apuesta), con tope
export const XP_WIN_CAP = 250;
/** XP necesaria para pasar del nivel n al n+1. */
export const xpForLevel = (level: number): number => Math.round(120 * Math.pow(level, 1.35));

/**
 * ---------------------------------------------------------------------------
 *  DESBLOQUEOS: SE COMPRAN CON FICHAS
 * ---------------------------------------------------------------------------
 *  Nada se desbloquea "esperando a subir de nivel": todo tiene un precio en
 *  fichas y se compra cuando quieras. El nivel sigue existiendo, pero solo
 *  como marcador de veterania.
 *
 *  Se paga UNA vez y queda tuyo para siempre (se guarda en la partida).
 * ---------------------------------------------------------------------------
 */
export const UNLOCK_COST: Record<string, number> = {
  // Mesas y modos
  roulette: 5_000,
  blackjack: 10_000,
  crash: 12_000,
  mines: 15_000,
  russian: 20_000,
  duel: 22_000,
  fever: 28_000,
  egypt: 30_000,
  board: 35_000,
  // Temas de color
  'theme:ice': 2_000,
  'theme:sunset': 5_000,
  'theme:toxic': 9_000,
  'theme:royal': 15_000,
  'theme:gold': 25_000,
  'theme:mono': 40_000,
};

/** Precio de un desbloqueo. 0 = gratis (ya viene abierto). */
export const unlockCost = (id: string): number => UNLOCK_COST[id] ?? 0;

/** Umbrales de celebracion, en multiplos de la apuesta. */
export const WIN_TIERS = {
  nice: 2,
  big: 10,
  mega: 30,
  epic: 75,
} as const;

export type WinTier = 'none' | 'small' | 'nice' | 'big' | 'mega' | 'epic';

/** Clasifica un premio para saber que celebracion lanzar. */
export function winTier(win: number, bet: number): WinTier {
  if (win <= 0) return 'none';
  const x = win / bet;
  if (x >= WIN_TIERS.epic) return 'epic';
  if (x >= WIN_TIERS.mega) return 'mega';
  if (x >= WIN_TIERS.big) return 'big';
  if (x >= WIN_TIERS.nice) return 'nice';
  return 'small';
}

/**
 * ---------------------------------------------------------------------------
 *  TIMING DE ANIMACIONES (en milisegundos)
 * ---------------------------------------------------------------------------
 *  "La diferencia entre un juego mediocre y uno excelente esta en las
 *  milesimas." Todos los tiempos viven aqui para poder afinarlos de golpe.
 */
export const TIMING = {
  /** Aceleracion inicial del rodillo hasta velocidad de crucero. */
  reelSpinUp: 180,
  /** Giro minimo antes de que el primer rodillo pueda parar. */
  reelMinSpin: 620,
  /** Retardo entre la parada de un rodillo y el siguiente. */
  reelStagger: 155,
  /** Duracion del frenado + rebote elastico. */
  reelSettle: 380,
  /** Rodillo con anticipacion: gira mas tiempo generando tension. */
  anticipationExtra: 1150,
  /** Modo turbo: multiplica todos los tiempos de rodillo. */
  turboFactor: 0.38,

  /** Pausa antes de empezar a mostrar los premios. */
  beforeWinShow: 260,
  /** Cada linea ganadora se muestra este tiempo en el ciclo. */
  linePresent: 900,
  /** Duracion del contador de creditos "tick tick tick". */
  countUpMin: 450,
  countUpMax: 2400,

  /** Celebraciones a pantalla completa. */
  celebration: {
    nice: 1100,
    big: 2600,
    mega: 3600,
    epic: 5200,
  },

  /** Autoplay: pausa entre tiradas. */
  autoplayGap: 420,
} as const;
