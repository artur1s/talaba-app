import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../auth/AuthContext';
import { FormField } from '../components/FormField';
import { PrimaryButton } from '../components/PrimaryButton';
import { EmptyState } from '../components/States';
import type { RootStackParamList } from '../navigation';
import { colors } from '../theme';
import { messageOf } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'VerifyStudent'>;

export default function VerifyStudentScreen({ navigation }: Props) {
  const { user, verifyStudent } = useAuth();
  const [studentNumber, setStudentNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) {
    return <EmptyState text="Log in to verify your student status." actionTitle="Log in" onAction={() => navigation.replace('Login')} />;
  }
  if (user.role !== 'student') {
    return <EmptyState text="Only student accounts can be verified." />;
  }
  if (user.verified) {
    return <EmptyState text={`You are already verified${user.university ? ` (${user.university})` : ''}.`} />;
  }

  const submit = async () => {
    if (studentNumber.trim().length < 4) return setError('Enter your student number.');
    setBusy(true);
    setError(null);
    try {
      await verifyStudent(studentNumber.trim());
      navigation.goBack();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.text}>
        Enter your student number. It is checked against the student register and is not shown to businesses.
        Never enter your university password: this app does not need it.
      </Text>
      <Text style={styles.note}>
        Prototype note: the register is a simulated list with made-up numbers (for example STU-1001). Real HEMIS access has not been confirmed.
      </Text>
      <FormField label="Student number" value={studentNumber} onChangeText={setStudentNumber} autoCapitalize="characters" autoCorrect={false} onSubmitEditing={submit} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton title="Verify" onPress={submit} loading={busy} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 8 },
  text: { fontSize: 15, color: colors.text, lineHeight: 21 },
  note: { fontSize: 13, color: colors.muted, marginBottom: 12 },
  error: { color: colors.danger, marginBottom: 8 },
});
