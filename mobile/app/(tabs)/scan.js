import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Image, TextInput, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Card, AppText, Title } from '../../src/components/UI';
import { PrimaryButton, Chip } from '../../src/components/Buttons';
import { useTheme } from '../../src/theme/ThemeContext';
import { groupsApi, receiptsApi } from '../../src/services/endpoints';
import { getApiErrorMessage } from '../../src/services/api';

export default function ScanScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const [groups, setGroups] = useState(null);
  const [groupId, setGroupId] = useState(null);
  const [image, setImage] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [fields, setFields] = useState(null);
  const [confidence, setConfidence] = useState(0);
  const [receiptId, setReceiptId] = useState(null);

  const loadGroups = async () => {
    if (groups) return groups;
    try {
      const list = (await groupsApi.list()).filter((g) => !g.is_archived);
      setGroups(list);
      if (list.length) setGroupId(list[0].id);
      return list;
    } catch (e) { setError(getApiErrorMessage(e)); return []; }
  };

  const pick = async (source) => {
    setError(''); setWarning(''); setFields(null); setReceiptId(null);
    const list = await loadGroups();
    if (!list.length) { setError('Create a group first before scanning a receipt.'); return; }
    const opts = { allowsEditing: false, quality: 0.8, base64: false };
    const res = source === 'camera'
      ? await ImagePicker.launchCameraAsync(opts)
      : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    setImage(asset);
    await runScan(asset, groupId || list[0].id);
  };

  const runScan = async (asset, gid) => {
    setScanning(true);
    try {
      const data = await receiptsApi.scan({
        groupId: gid,
        uri: asset.uri,
        name: asset.fileName || `receipt.${(asset.type || 'image/jpeg').split('/')[1] || 'jpg'}`,
        type: asset.mimeType || asset.type || 'image/jpeg',
      });
      const ex = data.extracted || {};
      setFields({
        description: ex.merchant || '',
        amount_total: ex.total != null ? String(ex.total) : '',
        category: ex.category || 'general',
        expense_date: ex.date || new Date().toISOString().slice(0, 10),
        items: ex.items || [],
      });
      setConfidence(ex.confidence || 0);
      setWarning([data.duplicate_warning, ...(ex.warnings || [])].filter(Boolean).join(' '));
      setReceiptId(data.id);
    } catch (e) {
      setError(getApiErrorMessage(e, 'Scan failed'));
    } finally { setScanning(false); }
  };

  const update = (key, value) => setFields((f) => ({ ...f, [key]: value }));

  const continueToSplit = () => {
    if (!fields?.description?.trim() || !(Number(fields.amount_total) > 0)) {
      setError('Please fill in a description and a positive total.');
      return;
    }
    router.push({
      pathname: '/expense/add',
      params: {
        groupId: String(groupId || ''),
        description: fields.description.trim(),
        amount_total: fields.amount_total,
        category: fields.category || 'general',
        receipt_id: receiptId ? String(receiptId) : '',
      },
    });
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Title>Scan receipt</Title>
        <AppText muted style={{ marginTop: 4 }}>Extract fields for review, then confirm the split.</AppText>

        {groups && groups.length > 1 ? (
          <View style={{ marginTop: 18 }}>
            <AppText bold style={styles.label}>Group</AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {groups.map((g) => <Chip key={g.id} label={g.name} selected={groupId === g.id} onPress={() => setGroupId(g.id)} />)}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.pickerRow}>
          <PrimaryButton title="Camera" onPress={() => pick('camera')} loading={scanning} style={{ flex: 1 }} />
          <PrimaryButton title="Gallery" variant="secondary" onPress={() => pick('gallery')} style={{ flex: 1 }} />
        </View>

        {error ? <AppText style={{ color: c.danger, marginTop: 12 }}>{error}</AppText> : null}
        {warning ? <View style={[styles.warnBox, { backgroundColor: c.surfaceAlt, borderColor: c.highlight }]}><AppText style={{ color: c.text, lineHeight: 19 }}>{warning}</AppText></View> : null}

        {image ? (
          <Card style={{ marginTop: 18 }}>
            <Image source={{ uri: image.uri }} style={styles.preview} resizeMode="contain" />
            {scanning ? <AppText muted style={{ marginTop: 10 }}>Extracting details...</AppText> : null}
          </Card>
        ) : (
          <Card style={{ marginTop: 18 }}>
            <View style={{ alignItems: 'center', paddingVertical: 30 }}>
              <Ionicons name="receipt-outline" size={48} color={c.highlight} />
              <AppText muted style={{ marginTop: 12, textAlign: 'center' }}>No receipt selected yet. Take a photo or choose from your gallery.</AppText>
            </View>
          </Card>
        )}

        {fields ? (
          <Card style={{ marginTop: 18 }}>
            <View style={styles.rowBetween}>
              <AppText bold size={17}>Review extracted fields</AppText>
              <AppText muted size={12}>Confidence: {Math.round(confidence * 100)}%</AppText>
            </View>
            <AppText size={12} style={{ color: c.highlight, marginTop: 4 }}>Please verify before continuing — extraction may be inaccurate.</AppText>

            <AppText bold style={styles.label}>Merchant / description</AppText>
            <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]} value={fields.description} onChangeText={(v) => update('description', v)} placeholder="Merchant or description" placeholderTextColor={c.textMuted} />

            <AppText bold style={styles.label}>Total amount</AppText>
            <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]} value={fields.amount_total} onChangeText={(v) => update('amount_total', v)} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />

            <AppText bold style={styles.label}>Category</AppText>
            <TextInput style={[styles.input, { backgroundColor: c.inputBg, borderColor: c.border, color: c.text }]} value={fields.category} onChangeText={(v) => update('category', v)} placeholder="general" placeholderTextColor={c.textMuted} />

            <PrimaryButton title="Confirm & Continue to Split" onPress={continueToSplit} style={{ marginTop: 20 }} />
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  label: { fontSize: 13, marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  pickerRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  preview: { width: '100%', height: 260, borderRadius: 12, backgroundColor: '#00000010' },
  warnBox: { borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
