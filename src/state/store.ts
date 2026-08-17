import { useSyncExternalStore } from 'react';

/**
 * Store minimo y sin dependencias.
 *
 * Basta con esto: el juego tiene un solo objeto de estado, los componentes se
 * suscriben con useSyncExternalStore y React se encarga del resto. Todo lo que
 * cambia 60 veces por segundo (contadores, particulas) vive en estado local del
 * componente que lo anima, no aqui, para no re-renderizar el arbol entero.
 */
export interface Store<T> {
  get(): T;
  set(patch: Partial<T> | ((state: T) => Partial<T>)): void;
  subscribe(listener: () => void): () => void;
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<() => void>();

  return {
    get: () => state,
    set(patch) {
      const next = typeof patch === 'function' ? patch(state) : patch;
      let changed = false;
      for (const k of Object.keys(next) as (keyof T)[]) {
        if (state[k] !== next[k]) {
          changed = true;
          break;
        }
      }
      if (!changed) return;
      state = { ...state, ...next };
      for (const l of listeners) l();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Suscribe un componente al estado completo del store. */
export function useStore<T extends object>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
