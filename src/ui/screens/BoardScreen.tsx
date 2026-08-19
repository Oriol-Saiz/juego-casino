import { useEffect, useRef, useState } from 'react';
import { NeonButton } from '../components/NeonButton';
import { ParticleLayer, type ParticleLayerHandle } from '@/ui/effects/ParticleLayer';
import { useT } from '@/i18n/useT';
import { player, usePlayer } from '@/state/playerStore';
import { recordEvent } from '@/state/progression';
import { audio } from '@/audio/AudioEngine';
import { systemRng } from '@/engine/rng';
import {
  BOARD,
  BOARD_SIZE,
  KEYS_FOR_VAULT,
  SPINS_PER_DIE,
  canOpenVault,
  move,
  rollDie,
  spendKeys,
  vaultPrize,
  type TileKind,
} from '@/engine/board';

/**
 * ---------------------------------------------------------------------------
 *  LA RUTA DE NEON
 * ---------------------------------------------------------------------------
 *  El tablero se dibuja en circulo con las 40 casillas repartidas por el
 *  perimetro. La ficha avanza CASILLA A CASILLA con un sonido por paso, nunca
 *  de un salto: contar los pasos en voz alta mientras te acercas a una llave es
 *  la mitad de la gracia del modo.
 * ---------------------------------------------------------------------------
 */

/** Tiempo entre casilla y casilla del avance. */
const STEP_MS = 190;
/** Lo que dura la animacion del dado antes de moverse. */
const DICE_MS = 700;

const TILE_STYLE: Record<TileKind, { color: string; icon: string }> = {
  chips: { color: '#ffc73a', icon: '◈' },
  freeSpins: { color: '#22e8ff', icon: '↻' },
  key: { color: '#ff2ea6', icon: '' },
  jump: { color: '#b6ff3a', icon: '»' },
  multiplier: { color: '#a855f7', icon: '✦' },
  jackpot: { color: '#ffffff', icon: '★' },
  nothing: { color: '#4a5578', icon: '·' },
};

/**
 * La llave va dibujada a mano. El caracter de llave de Unicode (U+26BF) sale
 * como un cuadradito en la mayoria de fuentes de sistema, y una llave que no se
 * ve no sirve de nada.
 */
function KeyIcon({ color, dim }: { color: string; dim?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[70%] w-[70%]"
      fill="none"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      style={{ opacity: dim ? 0.28 : 1, filter: dim ? undefined : `drop-shadow(0 0 4px ${color})` }}
      aria-hidden
    >
      <circle cx="8" cy="8" r="4.4" />
      <path d="M11.2 11.2 L19 19" />
      <path d="M16.4 16.4 L14.4 18.4" />
      <path d="M19 19 L17.2 20.8" />
    </svg>
  );
}

/** Coordenadas de una casilla sobre el perimetro de un cuadrado redondeado. */
function tilePosition(index: number): { x: number; y: number } {
  const perSide = BOARD_SIZE / 4;
  const side = Math.floor(index / perSide);
  const t = (index % perSide) / perSide;
  const pad = 6;
  const span = 100 - pad * 2;

  switch (side) {
    case 0:
      return { x: pad + t * span, y: pad };
    case 1:
      return { x: 100 - pad, y: pad + t * span };
    case 2:
      return { x: 100 - pad - t * span, y: 100 - pad };
    default:
      return { x: pad, y: 100 - pad - t * span };
  }
}

export function BoardScreen({ onBack }: { onBack: () => void }) {
  const t = useT();
  const state = usePlayer();
  const particles = useRef<ParticleLayerHandle>(null);
  const timers = useRef<number[]>([]);

  const [rolling, setRolling] = useState(false);
  const [die, setDie] = useState<number | null>(null);
  const [walker, setWalker] = useState(state.board.position);
  const [message, setMessage] = useState('');
  const [vaultOpen, setVaultOpen] = useState(false);

  const board = state.board;

  // Si el tablero cambia por fuera (un premio de otra pantalla), la ficha sigue.
  useEffect(() => {
    if (!rolling) setWalker(board.position);
  }, [board.position, rolling]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const schedule = (fn: () => void, ms: number): void => {
    timers.current.push(setTimeout(fn, ms) as unknown as number);
  };

  const roll = (): void => {
    if (rolling || board.dice <= 0) return;
    setRolling(true);
    setMessage('');
    audio.diceRoll();

    // El dado da vueltas antes de decidirse: la espera es el premio.
    const value = rollDie(systemRng);
    let shown = 0;
    const spinner = setInterval(() => {
      shown++;
      setDie(1 + Math.floor(systemRng() * 6));
      if (shown > 8) clearInterval(spinner);
    }, 70);

    schedule(() => {
      clearInterval(spinner);
      setDie(value);
      walk(value);
    }, DICE_MS);
  };

  /** Avanza la ficha casilla a casilla y resuelve al final. */
  const walk = (value: number): void => {
    const result = move(board, value);

    result.path.forEach((tile, i) => {
      schedule(() => {
        setWalker(tile);
        audio.boardStep(i);
      }, STEP_MS * (i + 1));
    });

    schedule(
      () => {
        player.setBoard(result.state);
        if (result.chips > 0) player.addCredits(result.chips);
        recordEvent({
          kind: 'boardRoll',
          tile: result.tile.kind,
          chips: result.chips,
          lap: result.state.lap,
        });

        const style = TILE_STYLE[result.tile.kind];
        switch (result.tile.kind) {
          case 'chips':
            setMessage(t('board.tile.chips', { amount: t.n(result.chips) }));
            audio.coin(2);
            particles.current?.burstAt('coins', 0.5, 0.5, 16);
            break;
          case 'key':
            setMessage(t('board.tile.key'));
            audio.trophy();
            particles.current?.burstAt('stars', 0.5, 0.5, 20, ['#ff2ea6', '#ffc73a']);
            break;
          case 'jackpot':
            setMessage(t('board.tile.jackpot'));
            audio.fanfare('big');
            particles.current?.coinRain(30);
            break;
          case 'freeSpins':
            setMessage(t('board.tile.freeSpins', { n: result.tile.value }));
            player.addBoardDie(1);
            audio.scatterHit(3);
            break;
          case 'multiplier':
            setMessage(t('board.tile.multiplier', { n: result.tile.value }));
            player.addBoardDie(1);
            audio.wildExpand();
            break;
          case 'jump':
            setMessage(t('board.tile.jump', { n: result.tile.value }));
            break;
          default:
            setMessage(t('board.tile.nothing'));
            audio.noWin();
        }

        if (result.lapCompleted) {
          audio.levelUp();
          particles.current?.burstAt('confetti', 0.5, 0.4, 30, [style.color]);
        }

        setRolling(false);
      },
      STEP_MS * (result.path.length + 1) + 120,
    );
  };

  const openVault = (): void => {
    if (!canOpenVault(board)) return;
    const prize = vaultPrize(board);
    player.addCredits(prize);
    player.setBoard(spendKeys(board));
    player.set((s) => ({ stats: { ...s.stats, vaultsOpened: s.stats.vaultsOpened + 1 } }));
    setVaultOpen(true);
    audio.vaultOpen();
    particles.current?.coinRain(80);
    setMessage(t('vault.won', { amount: t.n(prize) }));
    schedule(() => setVaultOpen(false), 2600);
  };

  const progressRatio = board.progress / SPINS_PER_DIE;

  return (
    <div className="relative mx-auto flex w-full max-w-2xl flex-col px-3 py-4">
      <ParticleLayer ref={particles} />

      <div className="mb-3 flex items-center justify-between">
        <div>
          <h1 className="font-deco text-2xl font-black uppercase tracking-wider text-neon-violet text-neon-soft sm:text-3xl">
            {t('board.title')}
          </h1>
          <p className="font-body text-[11px] uppercase tracking-widest text-chrome-mid">
            {t('board.tagline')}
          </p>
        </div>
        <NeonButton onClick={onBack} disabled={rolling}>
          {t('nav.back')}
        </NeonButton>
      </div>

      {/* --- Dados, llaves y vuelta ----------------------------------------- */}
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="glass rounded-lg px-2 py-2">
          <div className="font-mono text-xl text-neon-cyan">{board.dice}</div>
          <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
            {t('board.dice')}
          </div>
        </div>
        <div className="glass rounded-lg px-2 py-2">
          <div className="flex justify-center gap-1">
            {Array.from({ length: KEYS_FOR_VAULT }, (_, i) => (
              <span
                key={i}
                className="grid h-5 w-5 place-items-center transition-transform duration-300"
                style={{ transform: i < board.keys ? 'scale(1.15)' : 'scale(1)' }}
              >
                <KeyIcon color={i < board.keys ? '#ff2ea6' : '#2a3149'} dim={i >= board.keys} />
              </span>
            ))}
          </div>
          <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
            {t('board.keys')}
          </div>
        </div>
        <div className="glass rounded-lg px-2 py-2">
          <div className="font-mono text-xl text-neon-gold">{board.lap}</div>
          <div className="font-body text-[9px] uppercase tracking-wider text-chrome-dark">
            {t('board.laps')}
          </div>
        </div>
      </div>

      {/* --- Barra hacia el siguiente dado ---------------------------------- */}
      <div className="glass mb-3 rounded-lg px-3 py-2">
        <div className="mb-1 flex justify-between font-body text-[10px] uppercase tracking-widest text-chrome-mid">
          <span>{t('board.progress', { current: board.progress, total: SPINS_PER_DIE })}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-magenta transition-[width] duration-500"
            style={{ width: `${progressRatio * 100}%` }}
          />
        </div>
      </div>

      {/* --- El tablero ------------------------------------------------------ */}
      <div className="glass relative aspect-square w-full overflow-hidden rounded-2xl">
        {BOARD.map((tile, index) => {
          const pos = tilePosition(index);
          const style = TILE_STYLE[tile.kind];
          const here = walker === index;

          return (
            <span
              key={index}
              className="absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md border text-[11px] transition-all duration-200"
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                width: here ? '7.5%' : '6.5%',
                height: here ? '7.5%' : '6.5%',
                borderColor: here ? '#ffffff' : `${style.color}44`,
                background: here ? `${style.color}44` : `${style.color}12`,
                color: style.color,
                boxShadow: here ? `0 0 18px ${style.color}` : undefined,
                zIndex: here ? 5 : 1,
              }}
            >
              {tile.kind === 'key' ? <KeyIcon color={style.color} /> : style.icon}
            </span>
          );
        })}

        {/* La ficha */}
        <span
          className="pointer-events-none absolute z-10 h-[5%] w-[5%] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            left: `${tilePosition(walker).x}%`,
            top: `${tilePosition(walker).y}%`,
            background: 'radial-gradient(circle at 35% 30%, #ffffff, #ff2ea6)',
            boxShadow: '0 0 16px #ff2ea6',
            transition: `left ${STEP_MS * 0.8}ms linear, top ${STEP_MS * 0.8}ms linear`,
          }}
        />

        {/* El centro: dado, mensaje y boveda */}
        <div
          className="absolute inset-[22%] grid place-items-center rounded-2xl px-4 text-center"
          style={{
            background: 'radial-gradient(circle at 50% 35%, #170e2e, #08050f 75%)',
            border: '1px solid rgba(168,85,247,0.18)',
            boxShadow: 'inset 0 0 40px rgba(168,85,247,0.12)',
          }}
        >
          {vaultOpen ? (
            <div className="slam-in">
              <div className="font-deco text-2xl font-black uppercase tracking-widest text-neon-gold">
                {t('board.vault')}
              </div>
              <div className="font-mono text-xl text-lime-300">{message}</div>
            </div>
          ) : (
            <div>
              <div
                className={`font-mono text-5xl font-black transition-transform ${
                  rolling ? 'scale-110' : 'scale-100'
                }`}
                style={{ color: die ? '#e9ecff' : '#2a3149' }}
              >
                {die ?? '·'}
              </div>
              {message && (
                <div key={message} className="slam-in mt-1 font-body text-[13px] text-neon-cyan">
                  {message}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* --- Controles ------------------------------------------------------- */}
      <div className="mt-4 flex flex-col items-center gap-2">
        {canOpenVault(board) && (
          <NeonButton tone="gold" size="lg" active onClick={openVault} disabled={rolling}>
            {t('board.openVault')} · {t.n(vaultPrize(board))}
          </NeonButton>
        )}

        <NeonButton
          tone="violet"
          size="lg"
          active
          disabled={rolling || board.dice <= 0}
          onClick={roll}
        >
          {t('board.roll')}
        </NeonButton>

        {board.dice <= 0 && (
          <p className="font-body text-[12px] text-chrome-mid">{t('board.noDice')}</p>
        )}
      </div>

      <p className="mt-5 font-body text-[12px] leading-relaxed text-chrome-dark">
        {t('board.rules', { spins: SPINS_PER_DIE })}
      </p>
    </div>
  );
}
