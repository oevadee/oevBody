import { EmptyState, Loading } from 'oev-design-system/web';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';

import { makeActions } from './actions';
import { loadCatalogue, type Catalogue } from './catalogue';
import { cloud } from './cloud';
import { deriveData } from './derive';
import { createStore } from './store';
import type { Actions, Data } from './types';

type Value = Data & Actions & { search: Catalogue['search']; problem: string | null; dismiss: () => void };
const Context = createContext<Value | null>(null);

/** Everything the pages read and change, of the person who is signed in. Mount it anew for another person. */
export function DataProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createStore(cloud));
  const state = useSyncExternalStore(store.subscribe, store.get);
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [isCatalogueLost, setCatalogueLost] = useState(false);

  // Recipes need the catalogue for their numbers, so no page is right without it.
  const load = useCallback(() => {
    void store.refresh();
    loadCatalogue().then(setCatalogue, () => setCatalogueLost(true));
  }, [store]);
  useEffect(load, [load]);
  const retry = () => {
    setCatalogueLost(false);
    load();
  };

  useEffect(() => {
    // What the iPhone saved meanwhile.
    const onShow = () => void (document.visibilityState === 'visible' && store.refresh());
    const onLeave = (event: BeforeUnloadEvent) => void (store.isSending() && event.preventDefault());
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('online', onShow);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onShow);
      window.removeEventListener('online', onShow);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, [store]);

  const { tables, problem } = state;
  const data = useMemo(() => (catalogue ? deriveData(tables, catalogue) : null), [tables, catalogue]);
  const value = useMemo(
    () => (data && catalogue ? { ...data, ...makeActions(store, data), search: catalogue.search, problem, dismiss: store.dismiss } : null),
    [store, data, catalogue, problem],
  );

  if (state.status === 'failed' || (isCatalogueLost && !catalogue)) {
    return <EmptyState title="Your food and training did not load" body="Check your connection and try again." action={{ label: 'Try again', onPress: retry }} />;
  }
  if (state.status === 'loading' || !value) return <Loading label="Loading your food and training" />;
  return <Context value={value}>{children}</Context>;
}

export function useData(): Value {
  const value = useContext(Context);
  if (!value) throw new Error('useData needs DataProvider');
  return value;
}
