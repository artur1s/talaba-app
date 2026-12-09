import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import type { DiscountSummary } from '../types';
import { endsInText } from '../utils/format';

type Props = {
  item: DiscountSummary;
  onPress: () => void;
  /** Pass both to show the heart (only for logged-in users). */
  favourite?: boolean;
  onToggleFavourite?: () => void;
};

export function DiscountCard({ item, onPress, favourite, onToggleFavourite }: Props) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.card}>
      <View style={styles.valueBox}>
        <Text style={styles.value}>{item.valueText}</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
        <Text style={styles.meta} numberOfLines={1}>{item.business} · {item.city}</Text>
        <Text style={styles.meta} numberOfLines={1}>{item.category}</Text>
        <Text style={styles.ends}>{endsInText(item.endDate)}</Text>
      </View>
      {onToggleFavourite ? (
        <Pressable
          onPress={onToggleFavourite}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={favourite ? 'Remove from favourites' : 'Add to favourites'}
        >
          <Text style={[styles.heart, favourite && styles.heartOn]}>{favourite ? '♥' : '♡'}</Text>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 14,
    padding: 12, marginBottom: 10, borderWidth: 1, borderColor: colors.border, gap: 12,
  },
  valueBox: { width: 64, height: 64, borderRadius: 12, backgroundColor: colors.chip, alignItems: 'center', justifyContent: 'center' },
  value: { fontSize: 16, fontWeight: '700', color: colors.primaryDark, textAlign: 'center' },
  body: { flex: 1 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  ends: { fontSize: 12, color: colors.warning, marginTop: 4 },
  heart: { fontSize: 26, color: colors.muted },
  heartOn: { color: colors.danger },
});
