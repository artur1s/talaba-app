import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { PrimaryButton } from './PrimaryButton';

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={styles.error}>{message}</Text>
      {onRetry ? <PrimaryButton title="Try again" onPress={onRetry} variant="secondary" /> : null}
    </View>
  );
}

export function EmptyState({ text, actionTitle, onAction }: { text: string; actionTitle?: string; onAction?: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={styles.empty}>{text}</Text>
      {actionTitle && onAction ? <PrimaryButton title={actionTitle} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  error: { color: colors.danger, fontSize: 15, textAlign: 'center' },
  empty: { color: colors.muted, fontSize: 15, textAlign: 'center' },
});
