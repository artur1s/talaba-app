import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../auth/AuthContext';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { EmptyState } from '../components/States';
import type { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import { messageOf } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

export default function ProfileScreen({ navigation }: Props) {
  const { user, logout, deleteAccount } = useAuth();
  const [showDelete, setShowDelete] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user) {
    return <EmptyState text="You are not logged in." actionTitle="Log in" onAction={() => navigation.replace('Login')} />;
  }

  const onLogout = async () => {
    await logout();
    navigation.popToTop();
  };

  const onDelete = async () => {
    if (!password) return Alert.alert('Enter your password to confirm.');
    setBusy(true);
    try {
      await deleteAccount(password);
      navigation.popToTop();
    } catch (e) {
      Alert.alert('Could not delete the account', messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.label}>Email</Text>
        <Text style={styles.value}>{user.email}</Text>
        <Text style={styles.label}>Account type</Text>
        <Text style={styles.value}>{user.role === 'admin' ? 'Administrator' : user.role === 'business' ? 'Business' : 'Student'}</Text>
        {user.role === 'student' ? (
          <>
            <Text style={styles.label}>Student status</Text>
            <Text style={[styles.value, user.verified && styles.verified]}>
              {user.verified ? `✓ Verified${user.university ? ` · ${user.university}` : ''}` : 'Not verified'}
            </Text>
          </>
        ) : null}
      </View>

      {user.role === 'student' && !user.verified ? <PrimaryButton title="Verify student status" onPress={() => navigation.navigate('VerifyStudent')} /> : null}
      {user.role === 'student' ? <PrimaryButton title="My favourites" variant="secondary" onPress={() => navigation.navigate('Favourites')} /> : null}
      {user.role === 'business' ? <PrimaryButton title="My offers" onPress={() => navigation.navigate('BusinessDiscounts')} /> : null}
      {user.role === 'admin' ? <PrimaryButton title="Admin panel" variant="secondary" onPress={() => navigation.navigate('AdminDiscounts')} /> : null}
      <PrimaryButton title="Log out" variant="secondary" onPress={onLogout} />

      <View style={styles.dangerZone}>
        {showDelete ? (
          <>
            <Text style={styles.warning}>
              Deleting your account permanently removes your email, your student verification and your favourites.
            </Text>
            <FormField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
            <PrimaryButton title="Delete my account" variant="danger" onPress={onDelete} loading={busy} />
            <PrimaryButton title="Cancel" variant="secondary" onPress={() => { setShowDelete(false); setPassword(''); }} />
          </>
        ) : (
          <PrimaryButton title="Delete account" variant="danger" onPress={() => setShowDelete(true)} />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: colors.border },
  label: { fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', marginTop: 10 },
  value: { fontSize: 16, color: colors.text, marginTop: 2 },
  verified: { color: colors.primaryDark, fontWeight: '600' },
  dangerZone: { marginTop: 24, gap: 10 },
  warning: { color: colors.danger, fontSize: 14 },
});
