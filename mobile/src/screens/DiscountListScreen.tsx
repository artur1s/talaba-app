import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import { Chip } from '../components/Chip';
import { DiscountCard } from '../components/DiscountCard';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { useFavourites } from '../favourites/FavouritesContext';
import { useDebounce } from '../hooks/useDebounce';
import type { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import type { Category, DiscountSummary } from '../types';
import { isAbort, messageOf } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Discounts'>;

export default function DiscountListScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { isFavourite, toggle } = useFavourites();

  const [categories, setCategories] = useState<Category[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 400);

  const [items, setItems] = useState<DiscountSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={() => navigation.navigate(user ? 'Profile' : 'Login')} hitSlop={8}>
          <Text style={styles.headerLink}>{user ? 'Profile' : 'Log in'}</Text>
        </Pressable>
      ),
    });
  }, [navigation, user]);

  // Filter options (categories and cities that currently have discounts).
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([api.categories(controller.signal), api.cities(controller.signal)])
      .then(([c, ci]) => {
        setCategories(c);
        setCities(ci);
      })
      .catch(() => {
        /* filters stay empty; the list below shows the real error */
      });
    return () => controller.abort();
  }, [reloadKey]);

  // The list reloads whenever a filter, the search text or the reload counter changes.
  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    if (!refreshing) setLoading(true);
    api
      .discounts({ q: debouncedSearch || undefined, categoryId, city }, controller.signal)
      .then(setItems)
      .catch((e) => {
        if (!isAbort(e)) setError(messageOf(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, categoryId, city, reloadKey]);

  const onRefresh = () => {
    setRefreshing(true);
    setReloadKey((k) => k + 1);
  };

  const onToggleFavourite = async (id: number) => {
    try {
      await toggle(id);
    } catch (e) {
      Alert.alert('Could not update favourites', messageOf(e));
    }
  };

  const hasFilters = Boolean(debouncedSearch || categoryId || city);

  return (
    <View style={styles.container}>
      <View style={styles.filters}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search discounts or businesses"
          placeholderTextColor={colors.muted}
          style={styles.search}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.chipRow}>
          <Chip label="All categories" selected={categoryId === null} onPress={() => setCategoryId(null)} />
          {categories.map((c) => (
            <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(categoryId === c.id ? null : c.id)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.chipRow}>
          <Chip label="All cities" selected={city === null} onPress={() => setCity(null)} />
          {cities.map((c) => (
            <Chip key={c} label={c} selected={city === c} onPress={() => setCity(city === c ? null : c)} />
          ))}
        </ScrollView>
      </View>

      {loading && items.length === 0 ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(d) => String(d.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              text={hasFilters ? 'No discounts match your filters.' : 'No discounts are available right now.'}
              actionTitle={hasFilters ? 'Clear filters' : undefined}
              onAction={
                hasFilters
                  ? () => {
                      setSearch('');
                      setCategoryId(null);
                      setCity(null);
                    }
                  : undefined
              }
            />
          }
          renderItem={({ item }) => (
            <DiscountCard
              item={item}
              onPress={() => navigation.navigate('Detail', { id: item.id })}
              favourite={user ? isFavourite(item.id) : undefined}
              onToggleFavourite={user ? () => onToggleFavourite(item.id) : undefined}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  filters: { padding: 12, paddingBottom: 4 },
  search: {
    borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.text, marginBottom: 10,
  },
  chipRow: { marginBottom: 8, flexGrow: 0 },
  list: { padding: 12 },
  emptyContainer: { flexGrow: 1 },
  headerLink: { color: colors.primary, fontSize: 16, fontWeight: '600' },
});
