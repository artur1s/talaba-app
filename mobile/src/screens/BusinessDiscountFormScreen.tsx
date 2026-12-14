import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import { DiscountForm, type FormValues } from '../components/DiscountForm';
import { EmptyState, ErrorState, Loading } from '../components/States';
import type { RootStackParamList } from '../navigation';
import type { Category } from '../types';
import { isAbort, messageOf } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'BusinessDiscountForm'>;

/** A business submits a new offer, or edits one of its own. Either way it goes to review. */
export default function BusinessDiscountFormScreen({ navigation, route }: Props) {
  const { user, token } = useAuth();
  const editing = route.params?.discount;
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    navigation.setOptions({ title: editing ? 'Edit offer' : 'New offer' });
  }, [navigation, editing]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError(null);
    api
      .categories(controller.signal)
      .then(setCategories)
      .catch((e) => {
        if (!isAbort(e)) setLoadError(messageOf(e));
      });
    return () => controller.abort();
  }, [reloadKey]);

  if (!user || user.role !== 'business') return <EmptyState text="This area is for business accounts only." />;
  if (loadError) return <ErrorState message={loadError} onRetry={() => setReloadKey((k) => k + 1)} />;
  if (!categories) return <Loading />;

  const submit = async (v: FormValues) => {
    if (!token) return;
    const fields = {
      categoryId: v.categoryId, title: v.title, description: v.description, conditions: v.conditions,
      valueText: v.valueText, startDate: v.startDate, endDate: v.endDate,
    };
    if (editing) await api.business.updateDiscount(token, editing.id, fields);
    else await api.business.createDiscount(token, fields);
    Alert.alert('Sent for review', 'Students will see the offer after an administrator approves it.');
    navigation.goBack();
  };

  return (
    <DiscountForm
      categories={categories}
      initial={editing}
      note="Every new or edited offer is checked by an administrator before students can see it."
      submitLabel={editing ? 'Save and send for review' : 'Send for review'}
      onSubmit={submit}
    />
  );
}
