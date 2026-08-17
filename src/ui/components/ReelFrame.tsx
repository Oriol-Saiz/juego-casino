import { memo, useMemo } from 'react';
import type { SpinResult, StickyWild, SymbolId } from '@/engine/types';
import { REELS, ROWS } from '@/engine/config';
import type { SpinSchedule } from '@/engine/schedule';
import { Reel } from './Reel';
import { Marquee } from './Marquee';
import { useElementSize } from '@/ui/effects/useElementSize';

/**
 * EL MUEBLE DE LA MAQUINA
 *
 * Marco cromado, cristal con scanlines, bombillas alrededor y los 5 rodillos
 * dentro. El alto de celda se mide de verdad con un ResizeObserver, porque la
 * fisica de los rodillos necesita pixeles, no porcentajes.
 */

export interface ReelFrameProps {
  strips: SymbolId[][];
  result: SpinResult | null;
  schedule: SpinSchedule | null;
  spinId: number;
  turbo: boolean;
  /** Casillas a resaltar: mapa rodillo -> filas. */
  highlight?: Map<number, Set<number>>;
  sticky?: StickyWild[];
  palette: { primary: string; secondary: string; accent: string };
  freeSpinsMode?: boolean;
  children?: React.ReactNode;
}

export const ReelFrame = memo(function ReelFrame({
  strips,
  result,
  schedule,
  spinId,
  turbo,
  highlight,
  sticky,
  palette,
  freeSpinsMode = false,
  children,
}: ReelFrameProps) {
  const [ref, size] = useElementSize<HTMLDivElement>();

  // La celda es cuadrada y se calcula desde el ancho disponible, con un tope de
  // alto para que en pantallas bajas la maquina siga entrando entera.
  const cellHeight = useMemo(() => {
    if (size.width === 0) return 0;
    const byWidth = size.width / REELS;
    const byHeight = size.height > 0 ? size.height / ROWS : byWidth;
    return Math.floor(Math.min(byWidth, byHeight));
  }, [size.width, size.height]);

  const stops = result?.stops ?? [0, 0, 0, 0, 0];

  return (
    <div
      className="relative rounded-2xl p-[3px] transition-colors duration-500"
      style={{
        background: freeSpinsMode
          ? `linear-gradient(160deg, ${palette.accent}, #2a1a4a 40%, ${palette.accent})`
          : `linear-gradient(160deg, #d8e0f5, #4a5372 35%, #9aa7c7 55%, #e6ecff)`,
        boxShadow: `0 0 30px ${freeSpinsMode ? palette.accent : palette.primary}55, 0 18px 50px #000c`,
      }}
    >
      {/* Cuerpo interior */}
      <div className="relative overflow-hidden rounded-xl bg-void-900 px-3 py-3">
        <Marquee count={20} colors={[palette.primary, palette.secondary]} />

        {/* Ventana de cristal */}
        <div
          className="scanlines relative mx-auto mt-3 mb-3 overflow-hidden rounded-lg"
          style={{
            background: 'linear-gradient(180deg, #0d0620, #16092c 45%, #0a0416)',
            boxShadow: `inset 0 0 40px ${palette.primary}22, inset 0 0 0 1px #ffffff12`,
          }}
        >
          <div ref={ref} className="grid" style={{ gridTemplateColumns: `repeat(${REELS}, 1fr)` }}>
            {cellHeight > 0 &&
              strips.map((strip, reel) => (
                <div
                  key={reel}
                  className="relative"
                  style={{
                    borderLeft: reel === 0 ? 'none' : '1px solid rgba(255,255,255,0.06)',
                  }}
                >
                  <Reel
                    reelIndex={reel}
                    strip={strip}
                    stop={stops[reel] ?? 0}
                    spinId={spinId}
                    stopAt={schedule?.stopAt[reel] ?? 0}
                    cellHeight={cellHeight}
                    turbo={turbo}
                    anticipating={
                      result?.anticipationFrom !== null &&
                      result?.anticipationFrom !== undefined &&
                      reel >= result.anticipationFrom
                    }
                    highlight={highlight?.get(reel)}
                    expanded={result?.expandedReels.includes(reel)}
                    sticky={sticky}
                  />
                </div>
              ))}
            {/* Reserva de espacio mientras se mide el contenedor */}
            {cellHeight === 0 && <div className="col-span-5 aspect-[5/3]" />}
          </div>

          {/* Capa para las lineas ganadoras, particulas y carteles */}
          {children}
        </div>
      </div>
    </div>
  );
});
