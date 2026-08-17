import { useEffect } from 'react';
import { audio } from './AudioEngine';
import { usePlayer } from '@/state/playerStore';

/**
 * Conecta el motor de audio con los ajustes del jugador y lo desbloquea con el
 * primer gesto (los navegadores no dejan sonar nada antes de un clic).
 */
export function useAudioSetup(): void {
  const { sound, music } = usePlayer();

  useEffect(() => {
    const unlock = () => {
      void audio.unlock();
    };
    // `once` en varios eventos: sirve el primero que ocurra.
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('touchstart', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, []);

  useEffect(() => {
    audio.setSfxEnabled(sound);
  }, [sound]);

  useEffect(() => {
    audio.setMusicEnabled(music);
  }, [music]);
}

/** Suscribe un callback al pulso de la musica (para efectos a compas). */
export function useBeat(listener: (step: number) => void, enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    return audio.onBeat(listener);
  }, [listener, enabled]);
}
