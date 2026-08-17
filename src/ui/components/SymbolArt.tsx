import { memo } from 'react';
import type { SymbolId } from '@/engine/types';
import { SYMBOLS } from '@/data/symbols';

/**
 * ---------------------------------------------------------------------------
 *  ARTE DE LOS SIMBOLOS
 * ---------------------------------------------------------------------------
 *  Cada simbolo es un SVG dibujado a mano en un lienzo de 100x100. Nada de
 *  emojis: los emojis cambian de forma en cada sistema operativo y no se pueden
 *  iluminar. Con SVG el simbolo hereda el color de neon de su definicion y
 *  brilla de verdad.
 *
 *  Los degradados se declaran UNA vez en <SymbolDefs/> (montado en App) y todos
 *  los simbolos los reutilizan por id: 15 simbolos en pantalla no significan 15
 *  degradados nuevos.
 * ---------------------------------------------------------------------------
 */

const ALL: SymbolId[] = [
  'CHERRY',
  'LEMON',
  'BAR',
  'HORSESHOE',
  'BELL',
  'SEVEN',
  'DIAMOND',
  'WILD',
  'SCATTER',
  'ANKH',
  'SCARAB',
  'EYE',
  'PHARAOH',
  'BOOK',
];

/** Degradados y filtros compartidos. Se monta una sola vez en toda la app. */
export const SymbolDefs = memo(function SymbolDefs() {
  return (
    <svg aria-hidden className="pointer-events-none absolute h-0 w-0" focusable="false">
      <defs>
        {ALL.map((id) => {
          const s = SYMBOLS[id];
          return (
            <linearGradient key={id} id={`sym-${id}`} x1="0" y1="0" x2="0.3" y2="1">
              <stop offset="0%" stopColor={s.color2} />
              <stop offset="55%" stopColor={s.color} />
              <stop offset="100%" stopColor={s.color} stopOpacity="0.75" />
            </linearGradient>
          );
        })}
        <linearGradient id="sym-chrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#c3cee9" />
          <stop offset="55%" stopColor="#68738f" />
          <stop offset="100%" stopColor="#eef2ff" />
        </linearGradient>
      </defs>
    </svg>
  );
});

interface ShapeProps {
  fill: string;
  stroke: string;
}

/** El dibujo de cada simbolo. Solo formas: el color llega desde fuera. */
function Shape({ id, fill, stroke }: ShapeProps & { id: SymbolId }) {
  const line = { fill: 'none', stroke, strokeWidth: 3, strokeLinecap: 'round' as const };

  switch (id) {
    case 'CHERRY':
      return (
        <>
          <path d="M50 16c-14 10-24 26-27 42" {...line} strokeWidth={4} />
          <path d="M50 16c10 12 18 24 22 38" {...line} strokeWidth={4} />
          <path d="M50 16c6-8 16-10 24-6-6 8-16 11-24 6z" fill={stroke} opacity="0.85" />
          <circle cx="31" cy="70" r="17" fill={fill} />
          <circle cx="72" cy="66" r="15" fill={fill} />
          <ellipse cx="25" cy="63" rx="5" ry="3.5" fill="#fff" opacity="0.7" />
          <ellipse cx="67" cy="60" rx="4" ry="3" fill="#fff" opacity="0.6" />
        </>
      );

    case 'LEMON':
      return (
        <>
          <ellipse cx="50" cy="56" rx="34" ry="26" fill={fill} transform="rotate(-18 50 56)" />
          <path d="M50 30c8-10 20-14 30-12-4 10-14 16-24 16z" fill={stroke} opacity="0.8" />
          <path d="M24 46c8-6 20-8 30-6" {...line} stroke="#fff" strokeWidth={4} opacity="0.55" />
          <path d="M78 66c-8 6-18 9-28 8" {...line} stroke="#000" strokeWidth={3} opacity="0.18" />
        </>
      );

    case 'BAR':
      return (
        <>
          <rect x="10" y="26" width="80" height="48" rx="10" fill={fill} />
          <rect x="10" y="26" width="80" height="48" rx="10" fill="none" stroke={stroke} strokeWidth="3" />
          <rect x="16" y="31" width="68" height="8" rx="4" fill="#fff" opacity="0.35" />
          <text
            x="50"
            y="59"
            textAnchor="middle"
            fontSize="26"
            fontWeight="900"
            fontFamily="'Big Shoulders Display', Impact, sans-serif"
            letterSpacing="3"
            fill="#0b0718"
          >
            BAR
          </text>
        </>
      );

    case 'HORSESHOE':
      return (
        <>
          <path
            d="M26 84V54a24 24 0 0 1 48 0v30"
            fill="none"
            stroke={fill}
            strokeWidth="15"
            strokeLinecap="round"
          />
          <path
            d="M26 84V54a24 24 0 0 1 48 0v30"
            fill="none"
            stroke={stroke}
            strokeWidth="15"
            strokeLinecap="round"
            opacity="0.35"
            transform="translate(0,-3)"
          />
          {[
            [33, 76],
            [67, 76],
            [30, 60],
            [70, 60],
            [38, 46],
            [62, 46],
          ].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" fill="#12081f" opacity="0.7" />
          ))}
        </>
      );

    case 'BELL':
      return (
        <>
          <path d="M50 18c-16 0-26 12-26 30 0 14-4 20-8 24h68c-4-4-8-10-8-24 0-18-10-30-26-30z" fill={fill} />
          <path
            d="M50 18c-16 0-26 12-26 30 0 14-4 20-8 24h68c-4-4-8-10-8-24 0-18-10-30-26-30z"
            fill="none"
            stroke={stroke}
            strokeWidth="3"
          />
          <rect x="42" y="10" width="16" height="9" rx="4" fill={stroke} />
          <circle cx="50" cy="80" r="8" fill={stroke} />
          <path d="M36 34c2-8 8-13 14-14" stroke="#fff" strokeWidth="4" fill="none" opacity="0.55" strokeLinecap="round" />
        </>
      );

    case 'SEVEN':
      return (
        <>
          <text
            x="50"
            y="82"
            textAnchor="middle"
            fontSize="88"
            fontWeight="900"
            fontFamily="'Big Shoulders Display', Impact, sans-serif"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
          >
            7
          </text>
          <text
            x="50"
            y="82"
            textAnchor="middle"
            fontSize="88"
            fontWeight="900"
            fontFamily="'Big Shoulders Display', Impact, sans-serif"
            fill="none"
            stroke="#fff"
            strokeWidth="1"
            opacity="0.5"
          >
            7
          </text>
        </>
      );

    case 'DIAMOND':
      return (
        <>
          <path d="M50 12 88 44 50 90 12 44z" fill={fill} />
          <path d="M50 12 88 44 50 90 12 44z" fill="none" stroke="#fff" strokeWidth="2.5" opacity="0.75" />
          <path d="M12 44h76M50 12 32 44l18 46M50 12l18 32-18 46" fill="none" stroke="#fff" strokeWidth="1.8" opacity="0.45" />
          <path d="M50 12 32 44h36z" fill="#fff" opacity="0.3" />
        </>
      );

    case 'WILD':
      return (
        <>
          <path
            d="M50 6 61 34l30 2-23 20 8 30-26-17-26 17 8-30L9 36l30-2z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
          />
          <text
            x="50"
            y="62"
            textAnchor="middle"
            fontSize="21"
            fontWeight="900"
            fontFamily="'Big Shoulders Display', Impact, sans-serif"
            letterSpacing="1"
            fill="#0b0718"
          >
            WILD
          </text>
        </>
      );

    case 'SCATTER':
      return (
        <>
          {[0, 45, 90, 135].map((angle) => (
            <rect
              key={angle}
              x="46"
              y="8"
              width="8"
              height="84"
              rx="4"
              fill={fill}
              opacity="0.9"
              transform={`rotate(${angle} 50 50)`}
            />
          ))}
          <circle cx="50" cy="50" r="20" fill={stroke} />
          <circle cx="50" cy="50" r="20" fill="none" stroke="#fff" strokeWidth="2" opacity="0.8" />
          <circle cx="43" cy="43" r="5" fill="#fff" opacity="0.75" />
        </>
      );

    case 'ANKH':
      return (
        <>
          <path d="M50 8a17 17 0 0 1 0 34 17 17 0 0 1 0-34z" fill="none" stroke={fill} strokeWidth="10" />
          <rect x="44" y="40" width="12" height="52" rx="5" fill={fill} />
          <rect x="22" y="50" width="56" height="12" rx="6" fill={fill} />
          <rect x="46" y="42" width="3" height="48" fill="#fff" opacity="0.4" />
        </>
      );

    case 'SCARAB':
      return (
        <>
          <ellipse cx="50" cy="58" rx="24" ry="30" fill={fill} />
          <path d="M26 46c-10-6-16-4-20 2 8 6 14 8 20 4zM74 46c10-6 16-4 20 2-8 6-14 8-20 4z" fill={fill} opacity="0.85" />
          <circle cx="50" cy="24" r="12" fill={fill} />
          <path d="M50 30v58" stroke="#0b1a12" strokeWidth="3" opacity="0.55" />
          <path d="M32 52h36M30 66h40" stroke="#0b1a12" strokeWidth="3" opacity="0.4" />
          <circle cx="44" cy="21" r="3" fill="#0b1a12" opacity="0.7" />
          <circle cx="56" cy="21" r="3" fill="#0b1a12" opacity="0.7" />
        </>
      );

    case 'EYE':
      return (
        <>
          <path d="M14 46c14-16 44-20 62-6l10 8c-16 14-46 18-62 6z" fill={fill} />
          <circle cx="48" cy="47" r="11" fill="#0b1220" />
          <circle cx="48" cy="47" r="5" fill="#fff" opacity="0.9" />
          <path d="M22 60c2 14 8 24 14 28" fill="none" stroke={fill} strokeWidth="9" strokeLinecap="round" />
          <path d="M56 62c8 6 18 6 26 0-4 12-18 16-26 6z" fill={fill} />
        </>
      );

    case 'PHARAOH':
      return (
        <>
          <path d="M50 10c18 0 28 12 28 26l6 46H16l6-46c0-14 10-26 28-26z" fill={fill} />
          <path d="M50 22c10 0 16 8 16 18s-7 20-16 20-16-10-16-20 6-18 16-18z" fill="#1a1206" opacity="0.85" />
          <circle cx="44" cy="38" r="3" fill={fill} />
          <circle cx="56" cy="38" r="3" fill={fill} />
          <rect x="38" y="50" width="24" height="4" rx="2" fill={fill} opacity="0.8" />
          <path d="M50 4c6 2 9 6 9 10H41c0-4 3-8 9-10z" fill={fill} />
        </>
      );

    case 'BOOK':
      return (
        <>
          <path d="M50 22c-10-8-24-10-34-6v56c10-4 24-2 34 6z" fill={fill} />
          <path d="M50 22c10-8 24-10 34-6v56c-10-4-24-2-34 6z" fill={fill} opacity="0.75" />
          <path d="M50 22v56" stroke="#2a0d1c" strokeWidth="4" />
          <path d="M24 32h18M24 44h18M58 32h18M58 44h18" stroke="#2a0d1c" strokeWidth="3" opacity="0.5" />
        </>
      );

    default:
      return <circle cx="50" cy="50" r="30" fill={fill} />;
  }
}

export interface SymbolArtProps {
  id: SymbolId;
  className?: string;
  /** Reduce el brillo para los simbolos que estan girando (ahorra GPU). */
  dim?: boolean;
}

/** Un simbolo dibujado y con su halo de neon. */
export const SymbolArt = memo(function SymbolArt({ id, className = '', dim = false }: SymbolArtProps) {
  const def = SYMBOLS[id];
  return (
    <svg
      viewBox="0 0 100 100"
      className={`h-full w-full ${className}`}
      style={{
        filter: dim
          ? 'none'
          : `drop-shadow(0 0 3px ${def.color}) drop-shadow(0 0 10px ${def.color}88)`,
      }}
      aria-hidden
    >
      <Shape id={id} fill={`url(#sym-${id})`} stroke={def.color} />
    </svg>
  );
});
