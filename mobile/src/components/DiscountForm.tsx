import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { colors } from '../theme';
import type { AdminDiscount, Business, Category } from '../types';
import { addDaysISO, isISODate, messageOf } from '../utils/format';
import { Chip } from './Chip';
import { FormField } from './FormField';
import { PrimaryButton } from './PrimaryButton';

export type FormValues = {
  businessId: number | null;
  categoryId: number;
  title: string;
  description: string;
  conditions: string;
  valueText: string;
  startDate: string;
  endDate: string;
  approve: boolean;
};

type Props = {
  /** Only administrators pass this: it shows the business picker. */
  businesses?: Business[];
  categories: Category[];
  /** Pass an existing discount to edit it. */
  initial?: AdminDiscount;
  /** Shows the "Approve immediately" switch (administrators creating a discount). */
  allowApprove?: boolean;
  note?: string;
  submitLabel: string;
  onSubmit: (values: FormValues) => Promise<void>;
};

/** One form for creating and editing offers, used by administrators and by businesses. */
export function DiscountForm({ businesses, categories, initial, allowApprove = false, note, submitLabel, onSubmit }: Props) {
  const [businessId, setBusinessId] = useState<number | null>(initial?.businessId ?? null);
  const [categoryId, setCategoryId] = useState<number | null>(initial?.categoryId ?? null);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [valueText, setValueText] = useState(initial?.valueText ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [conditions, setConditions] = useState(initial?.conditions ?? '');
  const [startDate, setStartDate] = useState(initial?.startDate ?? addDaysISO(0));
  const [endDate, setEndDate] = useState(initial?.endDate ?? addDaysISO(30));
  const [approve, setApprove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validate = (): string | null => {
    if (businesses && businessId === null) return 'Choose a business.';
    if (categoryId === null) return 'Choose a category.';
    if (!title.trim()) return 'Enter a title.';
    if (!valueText.trim()) return 'Enter the discount value, for example 15%.';
    if (!isISODate(startDate) || !isISODate(endDate)) return 'Dates must be real dates in the format YYYY-MM-DD.';
    if (endDate < startDate) return 'The end date must not be before the start date.';
    return null;
  };

  const submit = async () => {
    const problem = validate();
    if (problem) return setError(problem);
    if (categoryId === null) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        businessId, categoryId, title: title.trim(), valueText: valueText.trim(),
        description: description.trim(), conditions: conditions.trim(), startDate, endDate, approve,
      });
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {businesses ? (
        <>
          <Text style={styles.label}>Business</Text>
          <View style={styles.wrap}>
            {businesses.map((b) => (
              <Chip key={b.id} label={`${b.name} (${b.city})`} selected={businessId === b.id} onPress={() => setBusinessId(b.id)} />
            ))}
          </View>
        </>
      ) : null}
      <Text style={styles.label}>Category</Text>
      <View style={styles.wrap}>
        {categories.map((c) => (
          <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
        ))}
      </View>

      <FormField label="Title" value={title} onChangeText={setTitle} maxLength={150} />
      <FormField label="Value" hint="For example 15% or 20 000 UZS" value={valueText} onChangeText={setValueText} maxLength={50} />
      <FormField label="Description" value={description} onChangeText={setDescription} multiline maxLength={2000} />
      <FormField label="Conditions" value={conditions} onChangeText={setConditions} multiline maxLength={2000} />
      <FormField label="Start date" hint="YYYY-MM-DD" value={startDate} onChangeText={setStartDate} autoCapitalize="none" autoCorrect={false} />
      <FormField label="End date" hint="YYYY-MM-DD" value={endDate} onChangeText={setEndDate} autoCapitalize="none" autoCorrect={false} />

      {allowApprove ? (
        <View style={styles.switchRow}>
          <Text style={styles.switchText}>Approve immediately</Text>
          <Switch value={approve} onValueChange={setApprove} trackColor={{ true: colors.primary }} />
        </View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton title={submitLabel} onPress={submit} loading={busy} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16 },
  note: { fontSize: 14, color: colors.muted, marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, marginBottom: 14 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  switchText: { fontSize: 15, color: colors.text },
  error: { color: colors.danger, marginBottom: 12 },
});
