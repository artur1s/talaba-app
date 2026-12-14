import React, { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import { DiscountCard } from '../components/DiscountCard';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { useFavourites } from '../favourites/FavouritesContext';
import type { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import type { DiscountSummary } from '../types';
import { isAbort, messageOf } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Favourites'>;

export default function FavouritesScreen({ navigation }: Props) {
  const { token } = useAuth();
  const { toggle } = useFavourites();
  const [items, setItems] = useState<DiscountSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Reloads every time the screen is shown, so un-favourited items disappear.
  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      const controller = new AbortController();
      setError(null);
      api
        .favourites(token, controller.signal)
        .then(setItems)
        .catch((e) => {
          if (!isAbort(e)) setError(messageOf(e));
        });
      return () => controller.abort();
    }, [token, reloadKey]),
  );

  if (!token) return <EmptyState text="Log in to see your favourites." actionTitle="Log in" onAction={() => navigation.replace('Login')} />;
  if (error) return <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />;
  if (!items) return <Loading />;

  const remove = async (id: number) => {
    try {
      await toggle(id);
      setItems((list) => (list ? list.filter((d) => d.id !== id) : list));
    } catch (e) {
      Alert.alert('Could not update favourites', messageOf(e));
    }
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={items.length === 0 ? styles.empty : styles.list}
        ListEmptyComponent={<EmptyState text="No favourites yet. Tap the heart on a discount to save it." />}
        renderItem={({ item }) => (
          <DiscountCard item={item} favourite onPress={() => navigation.navigate('Detail', { id: item.id })} onToggleFavourite={() => remove(item.id)} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  list: { padding: 12 },
  empty: { flexGrow: 1 },
});
