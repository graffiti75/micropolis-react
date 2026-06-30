import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import { GameStore } from './store';
import type { HudSnapshot } from './types';
const StoreContext = createContext<GameStore | null>(null);
export function GameProvider({ store, children }: { store: GameStore; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{store ? children : null}</StoreContext.Provider>;
}
export function useGameStore(): GameStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useGameStore must be used inside <GameProvider>');
  return store;
}
export function useHud(): HudSnapshot {
  const store = useGameStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
