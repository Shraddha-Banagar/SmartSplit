import React, { useCallback, useState } from 'react';
import { View, ScrollView, RefreshControl, StyleSheet, TextInput, TouchableOpacity, Modal } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Card, AppText, Title, EmptyState, Loading } from '../../src/components/UI';
import { PrimaryButton, Chip } from '../../src/components/Buttons';
import { useTheme } from '../../src/theme/ThemeContext';
import { groupsApi } from '../../src/services/endpoints';
import { getApiErrorMessage } from '../../src/services/api';
import { formatMoney } from '../../src/utils/format';

export default function GroupsScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('active');
  const [modal, setModal] = useState(null); // 'create' | 'join'
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setGroups(await groupsApi.list()); }
    catch (e) { console.log('Groups load error:', getApiErrorMessage(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const createGroup = async () => {
    setError('');
    if (!name.trim()) { setError('Group name is required.'); return; }
    setSubmitting(true);
    try {
      const g = await groupsApi.create({ name: name.trim(), description: desc.trim(), currency: currency.trim().toUpperCase() || 'INR' });
      setModal(null); setName(''); setDesc('');
      await load();
      router.push(`/group/${g.id}`);
    } catch (e) { setError(getApiErrorMessage(e, 'Unable to create group')); }
    finally { setSubmitting(false); }
  };

  const joinGroup = async () => {
    setError('');
    if (!inviteCode.trim()) { setError('Invite code is required.'); return; }
    setSubmitting(true);
    try {
      const g = await groupsApi.join(inviteCode.trim().toUpperCase());
      setModal(null); setInviteCode('');
      await load();
      router.push(`/group/${g.id}`);
    } catch (e) { setError(getApiErrorMessage(e, 'Unable to join group')); }
    finally { setSubmitting(false); }
  };

  const visible = groups.filter((g) => (filter === 'archived' ? g.is_archived : !g.is_archived));

  if (loading) return <Loading label="Loading groups..." />;

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={[c.primary]} />}
        contentContainerStyle={styles.content}>
        <Title>Groups</Title>
        <View style={styles.actions}>
          <PrimaryButton title="Create group" onPress={() => { setError(''); setModal('create'); }} style={{ flex: 1 }} />
          <PrimaryButton title="Join via code" variant="secondary" onPress={() => { setError(''); setModal('join'); }} style={{ flex: 1 }} />
        </View>

        <View style={styles.filters}>
          <Chip label="Active" selected={filter === 'active'} onPress={() => setFilter('active')} />
          <Chip label="Archived" selected={filter === 'archived'} onPress={() => setFilter('archived')} />
        </View>

        {visible.length === 0 ? (
          <Card><EmptyState title={`No ${filter} groups`} message={filter === 'active' ? 'Create your first group to start splitting expenses.' : 'Archived groups will appear here.'} /></Card>
        ) : visible.map((g) => (
          <TouchableOpacity key={g.id} onPress={() => router.push(`/group/${g.id}`)} activeOpacity={0.85}>
            <Card style={{ marginBottom: 10 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <AppText bold size={17}>{g.name}</AppText>
                  {g.description ? <AppText muted style={{ marginTop: 3 }} numberOfLines={1}>{g.description}</AppText> : null}
                  <AppText muted size={12} style={{ marginTop: 6 }}>{g.members?.length || 0} members · Code: {g.invite_code}</AppText>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <AppText bold style={{ color: (g.my_balance || 0) >= 0 ? c.success : c.danger }}>
                    {(g.my_balance || 0) >= 0 ? '+' : ''}{formatMoney(g.my_balance || 0, g.currency)}
                  </AppText>
                  <Ionicons name="chevron-forward" size={18} color={c.textMuted} style={{ marginTop: 8 }} />
                </View>
              </View>
            </Card>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Modal visible={!!modal} transparent animationType="slide" onRequestClose={() => setModal(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.rowBetween}>
              <Title>{modal === 'create' ? 'Create group' : 'Join group'}</Title>
              <TouchableOpacity onPress={() => setModal(null)}><Ionicons name="close" size={24} color={c.text} /></TouchableOpacity>
            </View>
            {error ? <AppText style={{ color: c.danger, marginTop: 10 }}>{error}</AppText> : null}
            {modal === 'create' ? (
              <>
                <AppText bold style={styles.label}>Group name</AppText>
                <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]} placeholder="Weekend trip" placeholderTextColor={c.textMuted} value={name} onChangeText={setName} />
                <AppText bold style={styles.label}>Description (optional)</AppText>
                <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]} placeholder="What is this for?" placeholderTextColor={c.textMuted} value={desc} onChangeText={setDesc} />
                <AppText bold style={styles.label}>Currency</AppText>
                <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]} placeholder="INR" placeholderTextColor={c.textMuted} autoCapitalize="characters" maxLength={3} value={currency} onChangeText={setCurrency} />
                <PrimaryButton title="Create" onPress={createGroup} loading={submitting} style={{ marginTop: 20 }} />
              </>
            ) : (
              <>
                <AppText bold style={styles.label}>Invite code</AppText>
                <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]} placeholder="Enter invite code" placeholderTextColor={c.textMuted} autoCapitalize="characters" value={inviteCode} onChangeText={setInviteCode} />
                <PrimaryButton title="Join" onPress={joinGroup} loading={submitting} style={{ marginTop: 20 }} />
              </>
            )}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 36 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  filters: { flexDirection: 'row', marginTop: 20, marginBottom: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  label: { fontSize: 13, marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, padding: 20, paddingBottom: 32 },
});
