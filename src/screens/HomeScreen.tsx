import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, Modal, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuthStore } from '@/stores/authStore';
import { supabase } from '@/lib/supabase';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { PointsBadge } from '@/components/PointsBadge';
import { ActionType, HomeStackParamList } from '@/types';

type Props = NativeStackScreenProps<HomeStackParamList, 'HomeScreen'>;

const ECO_ACTIONS: { type: ActionType; label: string; emoji: string; unit: string; hint: string }[] = [
  { type: 'walk',    label: 'Περπάτημα',     emoji: '🚶', unit: 'km',          hint: '5 πόντοι/km' },
  { type: 'cycling', label: 'Ποδήλατο',      emoji: '🚲', unit: 'km',          hint: '8 πόντοι/km' },
  { type: 'recycle', label: 'Ανακύκλωση',    emoji: '♻️', unit: 'αντικείμενα', hint: '2 πόντοι/τεμ.' },
  { type: 'plant',   label: 'Δενδροφύτευση', emoji: '🌳', unit: 'δέντρα',      hint: '100 πόντοι/δέντρο' },
  { type: 'cleanup', label: 'Καθαρισμός',    emoji: '🧹', unit: 'ώρες',        hint: '20 πόντοι/ώρα' },
];

export function HomeScreen({ navigation }: Props) {
  const { profile, fetchProfile } = useAuthStore();
  const [modalAction, setModalAction] = useState<typeof ECO_ACTIONS[0] | null>(null);
  const [value, setValue] = useState('');
  const [logging, setLogging] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [error, setError] = useState('');

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const logAction = async () => {
    if (!modalAction || !profile) return;
    const numVal = parseFloat(value.replace(',', '.'));
    if (isNaN(numVal) || numVal <= 0) {
      setError('Βάλε μια έγκυρη τιμή μεγαλύτερη από 0.');
      return;
    }
    setLogging(true);
    setError('');
    const { data, error: rpcError } = await supabase.rpc('log_green_action', {
      p_user_id: profile.id,
      p_action:  modalAction.type,
      p_value:   numVal,
    });
    setLogging(false);
    if (rpcError) {
      setError(rpcError.message);
    } else {
      setModalAction(null);
      setValue('');
      await fetchProfile();
      showToast(`+${data} πόντοι! Μπράβο 🌿`);
    }
  };

  if (!profile) return null;

  const daysUntilDecay = (() => {
    const last = new Date(profile.last_decay_at);
    const next = new Date(last.getTime() + 60 * 24 * 60 * 60 * 1000);
    return Math.max(0, Math.ceil((next.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  })();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Toast */}
      {toast && (
        <View style={[styles.toast, toast.type === 'error' && styles.toastError]}>
          <Text style={styles.toastText}>{toast.msg}</Text>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Γεια, {profile.full_name?.split(' ')[0] || profile.username}! 👋</Text>
            <Text style={styles.subGreeting}>Τι πράσινο έκανες σήμερα;</Text>
          </View>
          <PointsBadge points={profile.points_balance} size="lg" />
        </View>

        {daysUntilDecay <= 14 && (
          <View style={styles.decayWarning}>
            <Text style={styles.decayText}>
              ⚠️  Αποσβέση πόντων σε {daysUntilDecay} μέρες! Χρησιμοποίησέ τους ή κέρδισε περισσότερους.
            </Text>
          </View>
        )}

        {/* Points card */}
        <View style={styles.pointsCard}>
          <Text style={styles.pointsCardTitle}>Οι πόντοι σου</Text>
          <Text style={styles.pointsCardValue}>{profile.points_balance}</Text>
          <Text style={styles.pointsCardSub}>🌿 EcoPoints</Text>
          <TouchableOpacity style={styles.leaderboardBtn} onPress={() => navigation.navigate('Leaderboard')}>
            <Text style={styles.leaderboardBtnText}>🏆 Κατάταξη γειτονιών</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Καταγραφή Πράξης</Text>
        <Text style={styles.sectionSub}>Πες μας τι έκανες και κέρδισε πόντους</Text>

        <View style={styles.actionsGrid}>
          {ECO_ACTIONS.map((action) => (
            <TouchableOpacity
              key={action.type}
              style={styles.actionCard}
              onPress={() => { setModalAction(action); setValue(''); setError(''); }}
              activeOpacity={0.8}
            >
              <Text style={styles.actionEmoji}>{action.emoji}</Text>
              <Text style={styles.actionLabel}>{action.label}</Text>
              <Text style={styles.actionHint}>{action.hint}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Log action modal */}
      <Modal visible={!!modalAction} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEmoji}>{modalAction?.emoji}</Text>
            <Text style={styles.modalTitle}>{modalAction?.label}</Text>
            <Text style={styles.modalHint}>{modalAction?.hint}</Text>

            {error !== '' && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <TextInput
              style={styles.modalInput}
              placeholder={`Τιμή σε ${modalAction?.unit}`}
              placeholderTextColor={colors.textMuted}
              value={value}
              onChangeText={(v) => { setValue(v); setError(''); }}
              keyboardType="decimal-pad"
              autoFocus
            />

            <TouchableOpacity
              style={[styles.modalBtn, (logging || !value) && { opacity: 0.6 }]}
              onPress={logAction}
              disabled={logging || !value}
            >
              {logging
                ? <ActivityIndicator color={colors.surface} />
                : <Text style={styles.modalBtnText}>Καταγραφή ✓</Text>
              }
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalCancel} onPress={() => { setModalAction(null); setError(''); }}>
              <Text style={styles.modalCancelText}>Ακύρωση</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  toast: {
    position: 'absolute',
    top: 60,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    zIndex: 999,
    ...shadow.md,
  },
  toastError: { backgroundColor: colors.error },
  toastText: { ...typography.body, color: colors.surface, textAlign: 'center', fontWeight: '600' },
  scroll: { padding: spacing.md, paddingBottom: spacing.xxl },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.lg,
  },
  greeting: { ...typography.h2, marginBottom: 2 },
  subGreeting: { ...typography.bodySmall },
  decayWarning: {
    backgroundColor: '#FFF3E0',
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.warning,
  },
  decayText: { ...typography.bodySmall, color: '#7C4D00' },
  pointsCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
    ...shadow.md,
  },
  pointsCardTitle: { ...typography.bodySmall, color: colors.accent, marginBottom: spacing.xs },
  pointsCardValue: { fontSize: 56, fontWeight: '800', color: colors.surface },
  pointsCardSub: { ...typography.body, color: colors.light, marginBottom: spacing.lg },
  leaderboardBtn: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  leaderboardBtnText: { ...typography.button, color: colors.surface },
  sectionTitle: { ...typography.h3, marginBottom: 2 },
  sectionSub: { ...typography.bodySmall, marginBottom: spacing.md },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionCard: {
    width: '47%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: 'center',
    ...shadow.sm,
  },
  actionEmoji: { fontSize: 36, marginBottom: spacing.xs },
  actionLabel: { ...typography.body, fontWeight: '600', marginBottom: 2 },
  actionHint: { ...typography.caption, color: colors.secondary },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
  },
  modalEmoji: { fontSize: 48, marginBottom: spacing.sm },
  modalTitle: { ...typography.h2, marginBottom: spacing.xs },
  modalHint: { ...typography.bodySmall, color: colors.secondary, marginBottom: spacing.md },
  errorBox: {
    backgroundColor: '#FFEBEE',
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
    width: '100%',
    borderLeftWidth: 3,
    borderLeftColor: colors.error,
  },
  errorText: { ...typography.bodySmall, color: colors.error },
  modalInput: {
    width: '100%',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: 18,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalBtn: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  modalBtnText: { ...typography.button, color: colors.surface },
  modalCancel: { padding: spacing.sm },
  modalCancelText: { ...typography.body, color: colors.textSecondary },
});
