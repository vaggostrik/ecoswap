import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Modal, FlatList, ActivityIndicator, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/authStore';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { PointsBadge } from '@/components/PointsBadge';
import { PointTransaction, Neighborhood } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import { el } from 'date-fns/locale';

const TRANSACTION_EMOJI: Record<string, string> = {
  walk:          '🚶',
  cycling:       '🚲',
  recycle:       '♻️',
  plant:         '🌳',
  cleanup:       '🧹',
  exchange_sell: '💚',
  exchange_buy:  '🛒',
  decay:         '📉',
  signup_bonus:  '🎁',
};

async function detectNeighborhood(neighborhoods: Neighborhood[]): Promise<{
  match: Neighborhood | null;
  raw: string;
}> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator?.geolocation) {
      resolve({ match: null, raw: 'GPS μη διαθέσιμο στο browser' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude: lat, longitude: lon } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=el`,
            { headers: { 'User-Agent': 'EcoSwap/1.0 contact@ecoswap.gr' } }
          );
          const data = await res.json();

          // Collect all address fields for matching
          const addressFields = [
            data.address?.suburb,
            data.address?.neighbourhood,
            data.address?.city_district,
            data.address?.quarter,
            data.address?.town,
            data.address?.city,
            data.address?.municipality,
          ].filter(Boolean).map((s: string) => s.toLowerCase());

          const raw = addressFields.join(', ');

          // Try to find matching neighborhood
          const match = neighborhoods.find((n) => {
            const name = n.name.toLowerCase();
            return addressFields.some(
              (field) => field.includes(name) || name.includes(field.split(' ')[0])
            );
          });

          resolve({ match: match ?? null, raw });
        } catch (e) {
          resolve({ match: null, raw: 'Σφάλμα reverse geocoding' });
        }
      },
      (err) => {
        const msg = err.code === 1 ? 'Δεν δόθηκε άδεια τοποθεσίας'
                  : err.code === 2 ? 'Η τοποθεσία δεν ήταν διαθέσιμη'
                  : 'Timeout GPS';
        resolve({ match: null, raw: msg });
      },
      { timeout: 10000, enableHighAccuracy: false }
    );
  });
}

export function ProfileScreen() {
  const { profile, updateProfile, signOut } = useAuthStore();
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [showNeighborhoodPicker, setShowNeighborhoodPicker] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [suggestedNeighborhood, setSuggestedNeighborhood] = useState<{ name: string; city: string } | null>(null);
  const [creatingNeighborhood, setCreatingNeighborhood] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newNeighName, setNewNeighName] = useState('');
  const [newNeighCity, setNewNeighCity] = useState('');

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const createAndJoinNeighborhood = async (name: string, city: string) => {
    setCreatingNeighborhood(true);
    const { data, error } = await supabase
      .from('neighborhoods')
      .insert({ name, city })
      .select()
      .single();
    if (!error && data) {
      setNeighborhoods((prev) => [...prev, data as Neighborhood]);
      await updateProfile({ neighborhood_id: (data as Neighborhood).id });
      setSuggestedNeighborhood(null);
      showToastMsg(`✅ Δημιουργήθηκε η γειτονιά "${name}"!`);
    } else {
      showToastMsg('Σφάλμα δημιουργίας γειτονιάς.');
    }
    setCreatingNeighborhood(false);
  };

  useEffect(() => {
    if (!profile) return;

    supabase
      .from('point_transactions')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => setTransactions((data as PointTransaction[]) ?? []));

    supabase
      .from('neighborhoods')
      .select('*')
      .order('name')
      .then(({ data }) => setNeighborhoods((data as Neighborhood[]) ?? []));
  }, [profile?.id]);

  const joinNeighborhood = async (neighborhoodId: string) => {
    await updateProfile({ neighborhood_id: neighborhoodId });
    setShowNeighborhoodPicker(false);
    showToastMsg('✅ Γειτονιά ενημερώθηκε!');
  };

  const detectAndJoin = async () => {
    // Immediate feedback so user knows something is happening
    showToastMsg('📍 Αναζήτηση τοποθεσίας...');
    setGpsLoading(true);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsLoading(false);
      showToastMsg('GPS μη διαθέσιμο – επέλεξε χειροκίνητα.');
      setShowNeighborhoodPicker(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&format=json&accept-language=el`,
            { headers: { 'User-Agent': 'EcoSwap/1.0' } }
          );
          const data = await res.json();
          const addr = data.address ?? {};

          // Best neighborhood name candidate
          const detectedName = addr.suburb ?? addr.neighbourhood ?? addr.city_district ?? addr.quarter ?? addr.town ?? addr.city ?? '';
          const detectedCity = addr.city ?? addr.town ?? addr.municipality ?? addr.county ?? '';

          const fields = [detectedName, addr.city_district, addr.quarter]
            .filter(Boolean).map((s: string) => s.toLowerCase());

          const match = neighborhoods.find((n) =>
            fields.some((f) => f.includes(n.name.toLowerCase()) || n.name.toLowerCase().includes(f.split(' ')[0]))
          );

          setGpsLoading(false);
          if (match) {
            await joinNeighborhood(match.id);
          } else if (detectedName) {
            setSuggestedNeighborhood({ name: detectedName, city: detectedCity });
            showToastMsg(`📍 Εντοπίστηκε: ${detectedName}`);
          } else {
            // No name found → let user type their own
            setNewNeighCity(detectedCity || '');
            setShowCreateForm(true);
            showToastMsg('📍 Τοποθεσία βρέθηκε – γράψε το όνομα της γειτονιάς σου.');
          }
        } catch {
          setGpsLoading(false);
          showToastMsg('Σφάλμα geocoding – επέλεξε χειροκίνητα.');
          setShowNeighborhoodPicker(true);
        }
      },
      (err) => {
        setGpsLoading(false);
        const msg = err.code === 1 ? '🚫 Δεν δόθηκε άδεια τοποθεσίας'
                  : err.code === 2 ? '📡 Η τοποθεσία δεν ήταν διαθέσιμη'
                  : '⏱ Timeout GPS';
        showToastMsg(msg + ' – επέλεξε χειροκίνητα.');
        setShowNeighborhoodPicker(true);
      },
      { timeout: 10000, enableHighAccuracy: false }
    );
  };

  if (!profile) return null;

  const totalEarned = transactions
    .filter((t) => t.amount > 0 && t.type !== 'signup_bonus')
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {toast !== '' && (
        <View style={styles.toast}><Text style={styles.toastText}>{toast}</Text></View>
      )}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Profile header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(profile.full_name || profile.username).charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={styles.fullName}>{profile.full_name || profile.username}</Text>
          <Text style={styles.username}>@{profile.username}</Text>
          {profile.bio && <Text style={styles.bio}>{profile.bio}</Text>}
          <PointsBadge points={profile.points_balance} size="lg" />
        </View>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalEarned}</Text>
            <Text style={styles.statLabel}>Συνολικοί πόντοι</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {transactions.filter((t) => t.type === 'exchange_sell').length}
            </Text>
            <Text style={styles.statLabel}>Ανταλλαγές</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {transactions.filter((t) => ['walk','cycling','recycle','plant','cleanup'].includes(t.type)).length}
            </Text>
            <Text style={styles.statLabel}>Πράξεις</Text>
          </View>
        </View>

        {/* Neighborhood */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Γειτονιά</Text>
          {profile.neighborhood && (
            <View style={styles.neighborhoodRow}>
              <View>
                <Text style={styles.neighborhoodName}>{profile.neighborhood.name}</Text>
                <Text style={styles.neighborhoodCity}>{profile.neighborhood.city}</Text>
              </View>
              <TouchableOpacity
                style={styles.changeBtn}
                onPress={() => setShowNeighborhoodPicker(true)}
              >
                <Text style={styles.changeBtnText}>Αλλαγή</Text>
              </TouchableOpacity>
            </View>
          )}
          {/* GPS suggestion card */}
          {suggestedNeighborhood && (
            <View style={styles.suggestionCard}>
              <Text style={styles.suggestionTitle}>📍 Εντοπίστηκε γειτονιά</Text>
              <Text style={styles.suggestionName}>{suggestedNeighborhood.name}</Text>
              <Text style={styles.suggestionCity}>{suggestedNeighborhood.city}</Text>
              <View style={styles.suggestionBtns}>
                <TouchableOpacity
                  style={styles.suggestionConfirm}
                  onPress={() => createAndJoinNeighborhood(suggestedNeighborhood.name, suggestedNeighborhood.city)}
                  disabled={creatingNeighborhood}
                >
                  {creatingNeighborhood
                    ? <ActivityIndicator color={colors.surface} size="small" />
                    : <Text style={styles.suggestionConfirmText}>✓ Επιβεβαίωση</Text>
                  }
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.suggestionDismiss}
                  onPress={() => { setSuggestedNeighborhood(null); setShowNeighborhoodPicker(true); }}
                >
                  <Text style={styles.suggestionDismissText}>Άλλη επιλογή</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <View style={styles.joinRow}>
            <TouchableOpacity
              style={[styles.joinBtn, { flex: 1 }]}
              onPress={detectAndJoin}
              disabled={gpsLoading}
            >
              {gpsLoading
                ? <ActivityIndicator color={colors.primary} size="small" />
                : <Text style={styles.joinBtnText}>📍 Εντοπισμός GPS</Text>
              }
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.joinBtnSecondary}
              onPress={() => setShowNeighborhoodPicker(true)}
            >
              <Text style={styles.joinBtnSecondaryText}>Χειροκίνητα</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Transaction history */}
        <Text style={styles.historyTitle}>Ιστορικό Πόντων</Text>
        {transactions.length === 0 ? (
          <Text style={styles.emptyText}>Κανένα ιστορικό ακόμα.</Text>
        ) : (
          transactions.map((t) => (
            <View key={t.id} style={styles.txRow}>
              <Text style={styles.txEmoji}>{TRANSACTION_EMOJI[t.type] ?? '•'}</Text>
              <View style={styles.txBody}>
                <Text style={styles.txDesc}>{t.description || t.type}</Text>
                <Text style={styles.txTime}>
                  {formatDistanceToNow(new Date(t.created_at), { addSuffix: true, locale: el })}
                </Text>
              </View>
              <Text style={[styles.txAmount, t.amount < 0 && styles.txAmountNeg]}>
                {t.amount > 0 ? '+' : ''}{t.amount}
              </Text>
            </View>
          ))
        )}

        {/* Sign out */}
        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={() => Alert.alert('Αποσύνδεση;', 'Είσαι σίγουρος;', [
            { text: 'Όχι' },
            { text: 'Ναι', style: 'destructive', onPress: signOut },
          ])}
        >
          <Text style={styles.signOutText}>Αποσύνδεση</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Create neighborhood modal */}
      <Modal visible={showCreateForm} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>📍 Δημιούργησε τη γειτονιά σου</Text>
            <Text style={styles.modalSub}>Δεν βρέθηκε γειτονιά αυτόματα. Γράψε το όνομά της:</Text>
            <TextInput
              style={styles.createInput}
              placeholder="Όνομα γειτονιάς (π.χ. Νέα Σμύρνη)"
              placeholderTextColor={colors.textMuted}
              value={newNeighName}
              onChangeText={setNewNeighName}
              autoFocus
            />
            <TextInput
              style={styles.createInput}
              placeholder="Πόλη (π.χ. Αθήνα)"
              placeholderTextColor={colors.textMuted}
              value={newNeighCity}
              onChangeText={setNewNeighCity}
            />
            <TouchableOpacity
              style={[styles.modalBtn, (!newNeighName.trim() || creatingNeighborhood) && { opacity: 0.5 }]}
              onPress={async () => {
                if (!newNeighName.trim()) return;
                setShowCreateForm(false);
                await createAndJoinNeighborhood(newNeighName.trim(), newNeighCity.trim() || 'Ελλάδα');
              }}
              disabled={!newNeighName.trim() || creatingNeighborhood}
            >
              <Text style={styles.modalBtnText}>✓ Δημιουργία & Εντοπισμός</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowCreateForm(false)}>
              <Text style={styles.modalCancelText}>Ακύρωση</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Neighborhood picker modal */}
      <Modal visible={showNeighborhoodPicker} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Επίλεξε Γειτονιά</Text>
            <FlatList
              data={neighborhoods}
              keyExtractor={(n) => n.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.neighborhoodOption,
                    profile.neighborhood_id === item.id && styles.neighborhoodOptionActive,
                  ]}
                  onPress={() => joinNeighborhood(item.id)}
                >
                  <View>
                    <Text style={styles.optionName}>{item.name}</Text>
                    <Text style={styles.optionCity}>{item.city}</Text>
                  </View>
                  {profile.neighborhood_id === item.id && (
                    <Text style={styles.optionCheck}>✓</Text>
                  )}
                </TouchableOpacity>
              )}
              style={styles.neighborhoodList}
            />
            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setShowNeighborhoodPicker(false)}
            >
              <Text style={styles.modalCancelText}>Κλείσιμο</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.md, paddingBottom: spacing.xxl },
  profileHeader: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginBottom: spacing.md,
    ...shadow.sm,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.ultraLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatarText: { fontSize: 36, fontWeight: '700', color: colors.primary },
  fullName: { ...typography.h2, marginBottom: 2 },
  username: { ...typography.bodySmall, color: colors.secondary, marginBottom: spacing.sm },
  bio: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.md },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    ...shadow.sm,
  },
  statValue: { ...typography.h2, color: colors.primary },
  statLabel: { ...typography.caption, textAlign: 'center' },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  sectionTitle: { ...typography.body, fontWeight: '600', marginBottom: spacing.sm },
  neighborhoodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  neighborhoodName: { ...typography.body, fontWeight: '600', color: colors.primary },
  neighborhoodCity: { ...typography.bodySmall },
  changeBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.ultraLight,
  },
  changeBtnText: { ...typography.caption, color: colors.primary, fontWeight: '600' },
  toast: {
    position: 'absolute', top: 60, left: spacing.md, right: spacing.md,
    backgroundColor: colors.primary, borderRadius: radius.md,
    padding: spacing.md, zIndex: 999,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15, shadowRadius: 6, elevation: 6,
  },
  toastText: { ...typography.body, color: colors.surface, textAlign: 'center', fontWeight: '600' },
  joinRow: { flexDirection: 'row', gap: spacing.sm },
  joinBtn: {
    backgroundColor: colors.ultraLight,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
  },
  joinBtnText: { ...typography.body, color: colors.primary, fontWeight: '600' },
  joinBtnSecondary: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  joinBtnSecondaryText: { ...typography.body, color: colors.textSecondary, fontWeight: '500' },
  suggestionCard: {
    backgroundColor: colors.ultraLight,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.secondary,
  },
  suggestionTitle: { ...typography.caption, color: colors.primary, fontWeight: '600', marginBottom: 4 },
  suggestionName: { ...typography.h3, color: colors.primaryDark },
  suggestionCity: { ...typography.bodySmall, color: colors.textSecondary, marginBottom: spacing.sm },
  suggestionBtns: { flexDirection: 'row', gap: spacing.sm },
  suggestionConfirm: {
    flex: 1, backgroundColor: colors.primary, borderRadius: radius.md,
    padding: spacing.sm, alignItems: 'center',
  },
  suggestionConfirmText: { ...typography.button, color: colors.surface },
  suggestionDismiss: {
    flex: 1, backgroundColor: colors.surface, borderRadius: radius.md,
    padding: spacing.sm, alignItems: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  suggestionDismissText: { ...typography.button, color: colors.textSecondary },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: colors.surface, borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl, padding: spacing.xl,
  },
  modalTitle: { ...typography.h3, marginBottom: spacing.xs },
  modalSub: { ...typography.bodySmall, color: colors.textSecondary, marginBottom: spacing.md },
  createInput: {
    backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, padding: spacing.md, fontSize: 15,
    color: colors.textPrimary, marginBottom: spacing.md,
  },
  modalBtn: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    padding: spacing.md, alignItems: 'center', marginBottom: spacing.sm,
  },
  modalBtnText: { ...typography.button, color: colors.surface },
  modalCancel: { alignItems: 'center', padding: spacing.sm },
  modalCancelText: { ...typography.body, color: colors.textSecondary },
  historyTitle: { ...typography.h3, marginBottom: spacing.md },
  emptyText: { ...typography.bodySmall, color: colors.textMuted, marginBottom: spacing.md },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
    ...shadow.sm,
  },
  txEmoji: { fontSize: 24, marginRight: spacing.sm },
  txBody: { flex: 1 },
  txDesc: { ...typography.bodySmall, fontWeight: '500' },
  txTime: { ...typography.caption },
  txAmount: {
    ...typography.body,
    fontWeight: '700',
    color: colors.primary,
  },
  txAmountNeg: { color: colors.error },
  signOutBtn: {
    marginTop: spacing.xl,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: radius.md,
  },
  signOutText: { ...typography.button, color: colors.error },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    maxHeight: '70%',
  },
  modalTitle: { ...typography.h3, marginBottom: spacing.md },
  neighborhoodList: { marginBottom: spacing.md },
  neighborhoodOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.xs,
    backgroundColor: colors.background,
  },
  neighborhoodOptionActive: { backgroundColor: colors.ultraLight },
  optionName: { ...typography.body, fontWeight: '600' },
  optionCity: { ...typography.caption },
  optionCheck: { fontSize: 18, color: colors.primary, fontWeight: '700' },
  modalCancel: { alignItems: 'center', padding: spacing.sm },
  modalCancelText: { ...typography.body, color: colors.textSecondary },
});
