import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import type { DiscountSummary } from '../types';

type FavouritesValue = {
  favourites: DiscountSummary[];
  favouriteIds: number[];
  loading: boolean;
  error: string | null;
  isFavourite: (id: number) => boolean;
  refreshFavourites: () => Promise<void>;
  toggleFavourite: (discount: DiscountSummary) => Promise<void>;
  addFavourite: (discount: DiscountSummary) => Promise<void>;
  removeFavourite: (id: number) => Promise<void>;
};

const FavouritesContext = createContext<FavouritesValue | null>(null);

export function FavouritesProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [favourites, setFavourites] = useState<DiscountSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshFavourites = useCallback(async () => {
    if (!token) {
      setFavourites([]);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      setFavourites(await api.favourites(token));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load favourites.');
      throw e;
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let active = true;

    if (!token) {
      setFavourites([]);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    api.favourites(token)
      .then((items) => {
        if (active) setFavourites(items);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : 'Could not load favourites.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const addFavourite = useCallback(async (discount: DiscountSummary) => {
    if (!token) throw new Error('Please log in first.');
    if (favourites.some((item) => item.id === discount.id)) return;

    await api.addFavourite(token, discount.id);
    setFavourites((current) =>
      current.some((item) => item.id === discount.id)
        ? current
        : [...current, discount],
    );
  }, [token, favourites]);

  const removeFavourite = useCallback(async (id: number) => {
    if (!token) throw new Error('Please log in first.');

    await api.removeFavourite(token, id);
    setFavourites((current) => current.filter((item) => item.id !== id));
  }, [token]);

  const isFavourite = useCallback(
    (id: number) => favourites.some((item) => item.id === id),
    [favourites],
  );

  const toggleFavourite = useCallback(async (discount: DiscountSummary) => {
    if (isFavourite(discount.id)) {
      await removeFavourite(discount.id);
    } else {
      await addFavourite(discount);
    }
  }, [isFavourite, removeFavourite, addFavourite]);

  const value = useMemo(() => ({
    favourites,
    favouriteIds: favourites.map((item) => item.id),
    loading,
    error,
    isFavourite,
    refreshFavourites,
    toggleFavourite,
    addFavourite,
    removeFavourite,
  }), [
    favourites,
    loading,
    error,
    isFavourite,
    refreshFavourites,
    toggleFavourite,
    addFavourite,
    removeFavourite,
  ]);

  return (
    <FavouritesContext.Provider value={value}>
      {children}
    </FavouritesContext.Provider>
  );
}

export function useFavourites(): FavouritesValue {
  const context = useContext(FavouritesContext);
  if (!context) {
    throw new Error('useFavourites must be used inside FavouritesProvider');
  }
  return context;
}
