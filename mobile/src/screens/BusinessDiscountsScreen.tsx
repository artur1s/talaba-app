import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import { PrimaryButton } from '../components/PrimaryButton';
import { EmptyState, ErrorState, Loading } from '../components/States';
import type { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import type { AdminDiscount, AdminStatus } from '../types';
import { formatDate, isAbort, messageOf } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'BusinessDiscounts'>;

const STATUS_TEXT: Record<AdminStatus, string> = {
  pending: 'Waiting for review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export default function BusinessDiscountsScreen({ navigation }: Props) {
  const { user, token } = useAuth();
  const [items, setItems] = useState<AdminDiscount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Reloads when the screen is shown again, for example after sending a new offer.
  useFocusEffect(
    useCallback(() => {
      if (!token || user?.role !== 'business') return;
      const controller = new AbortController();
      setError(null);
      api.business
        .discounts(token, controller.signal)
        .then(setItems)
        .catch((e) => {
          if (!isAbort(e)) setError(messageOf(e));
        });
      return () => controller.abort();
    }, [token, user?.role, reloadKey]),
  );

  if (!user || user.role !== 'business') return <EmptyState text="This area is for business accounts only." />;
  if (error) return <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />;
  if (!items) return <Loading />;

  return (
    <View style={styles.container}>
      <View style={styles.top}>
        <PrimaryButton title="New offer" onPress={() => navigation.navigate('BusinessDiscountForm')} />
      </View>
      <FlatList
        data={items}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={items.length === 0 ? styles.emptyList : styles.list}
        ListEmptyComponent={<EmptyState text="You have not sent any offers yet." />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.title}>{item.title} · {item.valueText}</Text>
            <Text style={[styles.status, item.status === 'approved' && styles.approved, item.status === 'rejected' && styles.rejected]}>
              {STATUS_TEXT[item.status]}
            </Text>
            <Text style={styles.meta}>{formatDate(item.startDate)} – {formatDate(item.endDate)} · {item.category}</Text>
            <PrimaryButton title="Edit" variant="secondary" onPress={() => navigation.navigate('BusinessDiscountForm', { discount: item })} />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  top: { padding: 12 },
  list: { padding: 12, paddingTop: 0 },
  emptyList: { flexGrow: 1 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border, gap: 6 },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  status: { fontSize: 13, fontWeight: '600', color: colors.warning },
  approved: { color: colors.primaryDark },
  rejected: { color: colors.danger },
  meta: { fontSize: 13, color: colors.muted },
});
