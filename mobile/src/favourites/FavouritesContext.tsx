import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';

type FavouritesValue = {
  isFavourite: (id: number) => boolean;
  toggle: (id: number) => Promise<void>;
};

const FavouritesContext = createContext<FavouritesValue | null>(null);

export function FavouritesProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [ids, setIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!token) {
      setIds(new Set());
      return;
    }
    const controller = new AbortController();
    api
      .favourites(token, controller.signal)
      .then((list) => setIds(new Set(list.map((d) => d.id))))
      .catch(() => {
        /* the heart icons simply stay empty if this fails */
      });
    return () => controller.abort();
  }, [token]);

  const isFavourite = useCallback((id: number) => ids.has(id), [ids]);

  // Optimistic update: the heart changes at once and is rolled back if the server refuses.
  const toggle = useCallback(
    async (id: number) => {
      if (!token) return;
      const before = ids;
      const wasFavourite = before.has(id);
      const next = new Set(before);
      if (wasFavourite) next.delete(id);
      else next.add(id);
      setIds(next);
      try {
        if (wasFavourite) await api.removeFavourite(token, id);
        else await api.addFavourite(token, id);
      } catch (e) {
        setIds(before);
        throw e;
      }
    },
    [token, ids],
  );

  const value = useMemo(() => ({ isFavourite, toggle }), [isFavourite, toggle]);
  return <FavouritesContext.Provider value={value}>{children}</FavouritesContext.Provider>;
}

export function useFavourites(): FavouritesValue {
  const ctx = useContext(FavouritesContext);
  if (!ctx) throw new Error('useFavourites must be used inside FavouritesProvider');
  return ctx;
}
