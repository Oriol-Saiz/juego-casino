import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Tone = 'magenta' | 'cyan' | 'gold' | 'violet' | 'ghost' | 'danger';

const TONES: Record<Tone, { border: string; text: string; glow: string; bg: string }> = {
  magenta: {
    border: 'border-neon-magenta/70',
    text: 'text-neon-pink',
    glow: 'shadow-[0_0_14px_#ff2ea655,inset_0_0_18px_#ff2ea622]',
    bg: 'bg-neon-magenta/10 hover:bg-neon-magenta/20',
  },
  cyan: {
    border: 'border-neon-cyan/70',
    text: 'text-neon-cyan',
    glow: 'shadow-[0_0_14px_#22e8ff55,inset_0_0_18px_#22e8ff22]',
    bg: 'bg-neon-cyan/10 hover:bg-neon-cyan/20',
  },
  gold: {
    border: 'border-neon-gold/70',
    text: 'text-neon-gold',
    glow: 'shadow-[0_0_14px_#ffc73a55,inset_0_0_18px_#ffc73a22]',
    bg: 'bg-neon-gold/10 hover:bg-neon-gold/20',
  },
  violet: {
    border: 'border-neon-violet/70',
    text: 'text-neon-violet',
    glow: 'shadow-[0_0_14px_#a855f755,inset_0_0_18px_#a855f722]',
    bg: 'bg-neon-violet/10 hover:bg-neon-violet/20',
  },
  ghost: {
    border: 'border-white/15',
    text: 'text-chrome-mid',
    glow: '',
    bg: 'bg-white/5 hover:bg-white/10',
  },
  danger: {
    border: 'border-red-500/60',
    text: 'text-red-300',
    glow: 'shadow-[0_0_14px_#ef444455]',
    bg: 'bg-red-500/10 hover:bg-red-500/20',
  },
};

export interface NeonButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: Tone;
  active?: boolean;
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

/** Boton de neon: borde encendido, halo y una pulsacion que se nota. */
export function NeonButton({
  tone = 'ghost',
  active = false,
  size = 'md',
  className = '',
  children,
  ...rest
}: NeonButtonProps) {
  const t = TONES[tone];
  const sizes = {
    sm: 'px-2.5 py-1 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base',
  } as const;

  return (
    <button
      type="button"
      {...rest}
      className={`no-select rounded-lg border font-body font-semibold uppercase tracking-wider
        transition-all duration-150 active:scale-[0.96] disabled:cursor-not-allowed
        disabled:opacity-35 disabled:active:scale-100
        ${t.border} ${t.text} ${t.bg} ${active ? t.glow : ''} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}
