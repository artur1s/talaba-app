import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import { PrimaryButton } from '../components/PrimaryButton';
import { ErrorState, Loading } from '../components/States';
import { useFavourites } from '../favourites/FavouritesContext';
import type { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import type { DiscountDetail } from '../types';
import { endsInText, formatDate, isAbort, messageOf } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Detail'>;

export default function DiscountDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { user } = useAuth();
  const { isFavourite, toggle } = useFavourites();
  const [item, setItem] = useState<DiscountDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    setItem(null);
    api
      .discount(id, controller.signal)
      .then(setItem)
      .catch((e) => {
        if (!isAbort(e)) setError(messageOf(e));
      });
    return () => controller.abort();
  }, [id, reloadKey]);

  if (error) return <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />;
  if (!item) return <Loading />;

  const favourite = isFavourite(item.id);
  const onToggle = async () => {
    try {
      await toggle(item.id);
    } catch (e) {
      Alert.alert('Could not update favourites', messageOf(e));
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text style={styles.value}>{item.valueText}</Text>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.business}>{item.business}</Text>
      </View>

      <Section label="Validity">
        <Text style={styles.text}>{formatDate(item.startDate)} – {formatDate(item.endDate)}</Text>
        <Text style={styles.warning}>{endsInText(item.endDate)}</Text>
      </Section>
      <Section label="Category">
        <Text style={styles.text}>{item.category}</Text>
      </Section>
      <Section label="Where">
        <Text style={styles.text}>{item.city}{item.address ? `, ${item.address}` : ''}</Text>
      </Section>
      {item.description ? (
        <Section label="Details">
          <Text style={styles.text}>{item.description}</Text>
        </Section>
      ) : null}
      {item.conditions ? (
        <Section label="Conditions">
          <Text style={styles.text}>{item.conditions}</Text>
        </Section>
      ) : null}

      {!user || user.role === 'student' ? (
      <View style={styles.verify}>
        {user?.verified ? (
          <Text style={styles.verified}>✓ Verified student{user.university ? ` · ${user.university}` : ''}</Text>
        ) : (
          <Text style={styles.text}>
            {user
              ? 'Verify your student status in your profile so you can prove you are eligible.'
              : 'Log in and verify your student status to prove you are eligible for this discount.'}
          </Text>
        )}
        {user && !user.verified ? (
          <PrimaryButton title="Verify student status" variant="secondary" onPress={() => navigation.navigate('VerifyStudent')} />
        ) : null}
        {!user ? <PrimaryButton title="Log in" variant="secondary" onPress={() => navigation.navigate('Login')} /> : null}
      </View>
      ) : null}

      {user?.role === 'student' ? (
        <PrimaryButton title={favourite ? 'Remove from favourites' : 'Add to favourites'} onPress={onToggle} variant={favourite ? 'secondary' : 'primary'} />
      ) : null}
    </ScrollView>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 14 },
  hero: { backgroundColor: colors.card, borderRadius: 14, padding: 18, borderWidth: 1, borderColor: colors.border, alignItems: 'center', gap: 6 },
  value: { fontSize: 34, fontWeight: '800', color: colors.primaryDark },
  title: { fontSize: 20, fontWeight: '700', color: colors.text, textAlign: 'center' },
  business: { fontSize: 15, color: colors.muted },
  section: { backgroundColor: colors.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 4 },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  text: { fontSize: 15, color: colors.text, lineHeight: 21 },
  warning: { fontSize: 13, color: colors.warning },
  verify: { gap: 10 },
  verified: { fontSize: 15, fontWeight: '600', color: colors.primaryDark },
});
