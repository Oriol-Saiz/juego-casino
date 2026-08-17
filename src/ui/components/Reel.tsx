import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { StickyWild, SymbolId } from '@/engine/types';
import { ROWS, TIMING } from '@/engine/config';
import { SymbolArt } from './SymbolArt';
import { easeOutBack, easeOutCubic } from '@/ui/effects/easing';

/**
 * ---------------------------------------------------------------------------
 *  UN RODILLO CON FISICA
 * ---------------------------------------------------------------------------
 *  El rodillo no hace trampas con un CSS de "girar y ya": tiene aceleracion,
 *  velocidad de crucero, frenada y un rebote elastico al parar, calculados en un
 *  bucle de requestAnimationFrame.
 *
 *  Truco de rendimiento: mientras gira, el rodillo NO muestra la tira real.
 *  Muestra un bloque de 8 simbolos repetido dos veces, y el movimiento es un
 *  unico `transform` que se repite de forma invisible (el contenido es periodico,
 *  asi que el salto no se ve). A 60 fps no se re-renderiza nada de React: solo
 *  se escribe el transform. Cuando toca parar, se cambia el contenido UNA vez
 *  por los simbolos de verdad y se anima la frenada.
 *
 *  Fases:  idle -> spinning -> landing -> idle
 * ---------------------------------------------------------------------------
 */

const SPIN_BLOCK = 8;
/** Velocidad de crucero, en celdas por segundo. */
const CRUISE_SPEED = 16;
export type ReelPhase = 'idle' | 'spinning' | 'landing';

export interface ReelProps {
  strip: SymbolId[];
  /** Posicion final en la tira: la fila de arriba muestra strip[stop]. */
  stop: number;
  /** Cambia con cada tirada: es la senal de "empieza a girar". */
  spinId: number;
  /** Momento (performance.now) en que este rodillo debe empezar a frenar. */
  stopAt: number;
  /** Alto de una celda en px. */
  cellHeight: number;
  turbo: boolean;
  /** Este rodillo lleva anticipacion: gira mas y se marca visualmente. */
  anticipating: boolean;
  /** Simbolos a resaltar cuando el rodillo ya ha parado. */
  highlight?: Set<number>;
  /** Rodillo convertido entero en wild. */
  expanded?: boolean;
  sticky?: StickyWild[];
  onLanded?: (reel: number) => void;
  reelIndex: number;
}

/** Simbolos que se ven pasar mientras el rodillo gira. */
function spinBlockFor(strip: SymbolId[], seed: number): SymbolId[] {
  const start = seed % strip.length;
  return Array.from({ length: SPIN_BLOCK }, (_, i) => strip[(start + i) % strip.length]!);
}

/** Los 7 simbolos de la frenada: uno arriba (para el rebote), 3 visibles y 3 de cola. */
function landingTiles(strip: SymbolId[], stop: number): SymbolId[] {
  const len = strip.length;
  return Array.from({ length: ROWS + 4 }, (_, i) => strip[(stop - 1 + i + len * 2) % len]!);
}

export const Reel = memo(function Reel({
  strip,
  stop,
  spinId,
  stopAt,
  cellHeight,
  turbo,
  anticipating,
  highlight,
  expanded,
  sticky,
  onLanded,
  reelIndex,
}: ReelProps) {
  const columnRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<ReelPhase>('idle');
  const [blur, setBlur] = useState(0);

  // El contenido solo cambia al entrar en una fase nueva: 2 renders por tirada.
  const spinTiles = useRef<SymbolId[]>(spinBlockFor(strip, spinId * 7 + reelIndex * 13));
  const frame = useRef<number>(0);

  // --- El bucle de animacion -------------------------------------------------
  useEffect(() => {
    if (spinId === 0) return; // Al abrir el juego los rodillos estan quietos.

    spinTiles.current = spinBlockFor(strip, spinId * 7 + reelIndex * 13);
    setPhase('spinning');

    const settle = TIMING.reelSettle * (turbo ? TIMING.turboFactor : 1);
    const spinUp = TIMING.reelSpinUp * (turbo ? TIMING.turboFactor : 1);
    const speed = CRUISE_SPEED * (turbo ? 1.5 : 1);
    const startedAt = performance.now();

    let travelled = 0; // celdas recorridas
    let last = startedAt;
    let landing = false;
    let landStart = 0;
    let landFrom = 0;
    let cancelled = false;

    const column = columnRef.current;

    const tick = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(64, now - last) / 1000;
      last = now;

      if (!landing) {
        // Aceleracion: la velocidad entra suave, no de golpe.
        const rampT = Math.min(1, (now - startedAt) / spinUp);
        travelled += speed * easeOutCubic(rampT) * dt;

        // El contenido es periodico cada SPIN_BLOCK celdas: al envolver el
        // desplazamiento con el modulo, el bucle es invisible.
        const y = ((travelled % SPIN_BLOCK) - SPIN_BLOCK) * cellHeight;
        if (column) column.style.transform = `translate3d(0,${y}px,0)`;
        setBlurLevel(rampT * speed);

        if (now >= stopAt) {
          landing = true;
          landStart = now;
          // Se parte de "3 celdas mas arriba" para que la frenada tenga recorrido.
          landFrom = -(ROWS + 1) * cellHeight;
          setPhase('landing');
        }
      } else {
        const t = Math.min(1, (now - landStart) / settle);
        // easeOutBack sobrepasa el destino y vuelve: ese es el rebote elastico.
        const eased = easeOutBack(t, 1.7);
        const to = -1 * cellHeight; // los 3 simbolos reales quedan centrados
        const y = landFrom + (to - landFrom) * eased;
        if (column) column.style.transform = `translate3d(0,${y}px,0)`;
        setBlurLevel((1 - t) * speed * 0.5);

        if (t >= 1) {
          if (column) column.style.transform = `translate3d(0,${to}px,0)`;
          setPhase('idle');
          setBlur(0);
          onLanded?.(reelIndex);
          return;
        }
      }

      frame.current = requestAnimationFrame(tick);
    };

    let lastBlur = -1;
    function setBlurLevel(velocity: number) {
      const level = velocity > 12 ? 3 : velocity > 6 ? 2 : velocity > 1.5 ? 1 : 0;
      if (level !== lastBlur) {
        lastBlur = level;
        setBlur(level);
      }
    }

    frame.current = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame.current);
    };
    // `stop` entra en el render de la fase de frenada, no en el bucle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinId, stopAt, cellHeight, turbo, reelIndex]);

  // Coloca los simbolos finales en su sitio cuando el rodillo esta quieto.
  useLayoutEffect(() => {
    if (phase !== 'idle') return;
    const column = columnRef.current;
    if (column) column.style.transform = `translate3d(0,${-cellHeight}px,0)`;
  }, [phase, cellHeight, stop]);

  const tiles = phase === 'spinning' ? [...spinTiles.current, ...spinTiles.current] : landingTiles(strip, stop);
  const blurClass = blur === 3 ? 'reel-blur-3' : blur === 2 ? 'reel-blur-2' : blur === 1 ? 'reel-blur-1' : '';
  const stickyRows = new Set((sticky ?? []).filter((s) => s.reel === reelIndex).map((s) => s.row));

  return (
    <div
      className="relative overflow-hidden"
      style={{ height: cellHeight * ROWS }}
      data-reel={reelIndex}
    >
      {/* Aviso de anticipacion: el rodillo que puede completar el bonus se tine */}
      {anticipating && phase !== 'idle' && (
        <div className="pointer-events-none absolute inset-0 z-20 animate-marquee-blink bg-neon-violet/25" />
      )}

      <div ref={columnRef} className={`will-change-transform ${blurClass}`}>
        {tiles.map((sym, i) => {
          // En la fase de frenada, las 3 celdas visibles son las posiciones 1..3.
          const visibleRow = phase === 'idle' || phase === 'landing' ? i - 1 : -1;
          const isHighlighted = highlight?.has(visibleRow) ?? false;
          const isSticky = stickyRows.has(visibleRow);
          return (
            <div
              key={`${i}-${sym}`}
              className="relative grid place-items-center p-[6%]"
              style={{ height: cellHeight }}
            >
              {isSticky && (
                <div className="absolute inset-[8%] rounded-lg border-2 border-neon-lime/80 bg-neon-lime/10" />
              )}
              {expanded && phase === 'idle' && (
                <div className="absolute inset-[6%] rounded-lg bg-neon-lime/10 shadow-[0_0_25px_#b6ff3a55]" />
              )}
              <div
                className={`relative h-full w-full transition-transform ${
                  isHighlighted ? 'animate-symbol-pop' : ''
                }`}
                style={{ color: undefined }}
              >
                <SymbolArt id={sym} dim={phase === 'spinning'} />
              </div>
              {isHighlighted && (
                <div className="pointer-events-none absolute inset-[10%] rounded-xl border-2 border-white/70 shadow-[0_0_20px_#ffffff88]" />
              )}
            </div>
          );
        })}
      </div>

      {/* Sombra interior: da profundidad, como el cristal de una maquina real */}
      <div className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_14px_18px_-10px_#000,inset_0_-14px_18px_-10px_#000]" />
    </div>
  );
});
