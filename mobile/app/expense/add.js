import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { groupsApi, expensesApi } from '../../src/services/endpoints';
import { getApiErrorMessage } from '../../src/services/api';
import ExpenseForm from '../../src/components/ExpenseForm';

export default function AddExpenseScreen() {
  const params = useLocalSearchParams();
  const { user } = useAuth();
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [values, setValues] = useState({
    description: params.description || '',
    amount_total: params.amount_total || '',
    category: params.category || 'general',
    payer_id: user?.id || null,
    split_type: 'equal',
    splits: {},
    receipt_id: params.receipt_id ? Number(params.receipt_id) : null,
  });

  useEffect(() => {
    if (!params.groupId) return;
    groupsApi.get(Number(params.groupId))
      .then((g) => {
        setGroup(g);
        setValues((v) => ({
          ...v,
          payer_id: v.payer_id || user?.id || g.members?.[0]?.user_id,
          splits: Object.fromEntries((g.members || []).map((m) => [m.user_id, null])),
        }));
      })
      .catch((e) => setError(getApiErrorMessage(e)));
  }, [params.groupId, user?.id]);

  const submit = async () => {
    setError('');
    const total = Number(values.amount_total);
    const selectedIds = Object.keys(values.splits).map(Number);
    if (!values.description?.trim()) { setError('Description is required.'); return; }
    if (!(total > 0)) { setError('Enter a positive total.'); return; }
    if (!values.payer_id) { setError('Choose who paid.'); return; }
    if (!selectedIds.length) { setError('Select at least one participant.'); return; }

    const splits = selectedIds.map((uid) => ({
      user_id: uid,
      value: values.split_type === 'equal' ? null : Number(values.splits[uid]),
    }));

    setLoading(true);
    try {
      await expensesApi.create({
        group_id: Number(params.groupId),
        description: values.description.trim(),
        amount_total: total,
        category: values.category || 'general',
        payer_id: values.payer_id,
        split_type: values.split_type,
        splits,
        receipt_id: values.receipt_id || undefined,
      });
      router.back();
    } catch (e) { setError(getApiErrorMessage(e, 'Unable to save expense')); }
    finally { setLoading(false); }
  };

  return (
    <ExpenseForm
      heading="Add expense"
      members={group?.members || []}
      currency={group?.currency || 'INR'}
      values={values}
      onChange={setValues}
      onSubmit={submit}
      loading={loading}
      error={error}
    />
  );
}
