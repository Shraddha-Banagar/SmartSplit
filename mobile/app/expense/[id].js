import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { groupsApi, expensesApi } from '../../src/services/endpoints';
import { getApiErrorMessage } from '../../src/services/api';
import ExpenseForm from '../../src/components/ExpenseForm';

export default function EditExpenseScreen() {
  const { id, expense: expenseJson, groupId } = useLocalSearchParams();
  const [group, setGroup] = useState(null);
  const [version, setVersion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [values, setValues] = useState({
    description: '',
    amount_total: '',
    category: 'general',
    payer_id: null,
    split_type: 'equal',
    splits: {},
  });

  useEffect(() => {
    (async () => {
      try {
        const e = expenseJson ? JSON.parse(expenseJson) : null;
        const gid = Number(groupId || e?.group_id);
        const g = await groupsApi.get(gid);
        setGroup(g);
        if (!e) { setError('Expense details unavailable. Please refresh.'); return; }
        setVersion(e.version);
        const splits = {};
        (e.splits || []).forEach((s) => {
          splits[s.user_id] = e.split_type === 'equal' ? null : s.share_value;
        });
        (g.members || []).forEach((m) => {
          if (splits[m.user_id] === undefined) splits[m.user_id] = null;
        });
        setValues({
          description: e.description || '',
          amount_total: String(e.amount_total || ''),
          category: e.category || 'general',
          payer_id: e.payer_id,
          split_type: e.split_type || 'equal',
          splits,
        });
      } catch (err) { setError(getApiErrorMessage(err)); }
    })();
  }, [id, expenseJson, groupId]);

  const submit = async () => {
    setError('');
    const total = Number(values.amount_total);
    const selectedIds = Object.keys(values.splits).map(Number);
    if (!values.description?.trim()) { setError('Description is required.'); return; }
    if (!(total > 0)) { setError('Enter a positive total.'); return; }
    if (!values.payer_id) { setError('Choose who paid.'); return; }
    if (!selectedIds.length) { setError('Select at least one participant.'); return; }
    setLoading(true);
    try {
      await expensesApi.update(Number(id), {
        description: values.description.trim(),
        amount_total: total,
        category: values.category || 'general',
        payer_id: values.payer_id,
        split_type: values.split_type,
        splits: selectedIds.map((uid) => ({ user_id: uid, value: values.split_type === 'equal' ? null : Number(values.splits[uid]) })),
        version,
      });
      router.back();
    } catch (e) { setError(getApiErrorMessage(e, 'Unable to update expense')); }
    finally { setLoading(false); }
  };

  const onDelete = async () => {
    setError('');
    setLoading(true);
    try {
      await expensesApi.remove(Number(id));
      router.back();
    } catch (e) { setError(getApiErrorMessage(e, 'Unable to delete expense')); }
    finally { setLoading(false); }
  };

  return (
    <ExpenseForm
      heading="Edit expense"
      members={group?.members || []}
      currency={group?.currency || 'INR'}
      values={values}
      onChange={setValues}
      onSubmit={submit}
      loading={loading}
      error={error}
      submitLabel="Save changes"
      onDelete={onDelete}
    />
  );
}
