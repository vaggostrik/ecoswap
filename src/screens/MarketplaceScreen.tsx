import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/authStore';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { ListingCard } from '@/components/ListingCard';
import { PointsBadge } from '@/components/PointsBadge';
import { Listing, ListingCategory } from '@/types';

type CategoryFilter = 'all' | ListingCategory;

export function MarketplaceScreen() {
  const { profile, fetchProfile } = useAuthStore();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchListings = useCallback(async () => {
    setLoading(true);
    let q = supabase
      .from('listings')
      .select('*, profile:profiles(id, username, full_name, avatar_url)')
      .eq('is_available', true)
      .order('created_at', { ascending: false });

    if (category !== 'all') q = q.eq('category', category);
    if (query.trim()) q = q.ilike('title', `%${query.trim()}%`);

    const { data } = await q;
    setListings((data as Listing[]) ?? []);
    setLoading(false);
  }, [category, query]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  const requestExchange = async () => {
    if (!selectedListing || !profile) return;
    setRequesting(true);
    const { data: exchangeId, error } = await supabase.rpc('request_exchange', {
      p_listing_id: selectedListing.id,
      p_buyer_id: profile.id,
    });
    setRequesting(false);
    if (error) {
      showToast('⚠️  ' + error.message, false);
    } else {
      setSelectedListing(null);
      await fetchProfile();
      await fetchListings();
      showToast('✅  Αίτημα στάλθηκε! Δες τα Μηνύματα.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {toast && (
        <View style={[styles.toast, !toast.ok && styles.toastError]}>
          <Text style={styles.toastText}>{toast.msg}</Text>
        </View>
      )}
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Αγορά</Text>
        <PointsBadge points={profile?.points_balance ?? 0} size="sm" />
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="🔍  Αναζήτηση..."
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
        />
      </View>

      {/* Filters */}
      <View style={styles.filters}>
        {(['all', 'item', 'skill'] as CategoryFilter[]).map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[styles.filterChip, category === cat && styles.filterChipActive]}
            onPress={() => setCategory(cat)}
          >
            <Text style={[styles.filterChipText, category === cat && styles.filterChipTextActive]}>
              {cat === 'all' ? 'Όλα' : cat === 'item' ? '📦 Αντικείμενα' : '🎓 Δεξιότητες'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Listings */}
      {loading ? (
        <ActivityIndicator style={styles.loader} color={colors.primary} size="large" />
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(l) => l.id}
          renderItem={({ item }) => (
            <ListingCard
              listing={item}
              onPress={() => {
                if (item.user_id === profile?.id) {
                  showToast('ℹ️  Αυτή είναι δική σου καταχώρηση.', false);
                  return;
                }
                setSelectedListing(item);
              }}
            />
          )}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>🌱</Text>
              <Text style={styles.emptyText}>Δεν βρέθηκαν καταχωρήσεις</Text>
            </View>
          }
        />
      )}

      {/* Listing detail modal */}
      <Modal visible={!!selectedListing} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{selectedListing?.title}</Text>
            {selectedListing?.description && (
              <Text style={styles.modalDesc}>{selectedListing.description}</Text>
            )}

            <View style={styles.modalMeta}>
              <Text style={styles.modalMetaText}>
                👤  {selectedListing?.profile?.username}
              </Text>
              <PointsBadge points={selectedListing?.points_cost ?? 0} size="md" />
            </View>

            {(profile?.points_balance ?? 0) < (selectedListing?.points_cost ?? 0) && (
              <Text style={styles.insufficientText}>
                ⚠️  Δεν έχεις αρκετούς πόντους (χρειάζεσαι {selectedListing?.points_cost}, έχεις {profile?.points_balance})
              </Text>
            )}

            <TouchableOpacity
              style={[
                styles.modalBtn,
                ((profile?.points_balance ?? 0) < (selectedListing?.points_cost ?? 0) || requesting)
                  && styles.modalBtnDisabled,
              ]}
              onPress={requestExchange}
              disabled={(profile?.points_balance ?? 0) < (selectedListing?.points_cost ?? 0) || requesting}
            >
              {requesting
                ? <ActivityIndicator color={colors.surface} />
                : <Text style={styles.modalBtnText}>Αίτημα Ανταλλαγής</Text>
              }
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalCancel} onPress={() => setSelectedListing(null)}>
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
  toast: {
    position: 'absolute', top: 60, left: spacing.md, right: spacing.md,
    backgroundColor: colors.primary, borderRadius: radius.md,
    padding: spacing.md, zIndex: 999,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15, shadowRadius: 6, elevation: 6,
  },
  toastError: { backgroundColor: colors.error },
  toastText: { ...typography.body, color: colors.surface, textAlign: 'center', fontWeight: '600' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  title: { ...typography.h2 },
  searchRow: { paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  searchInput: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: 15,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filters: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterChipText: { ...typography.bodySmall, fontWeight: '500' },
  filterChipTextActive: { color: colors.surface },
  loader: { flex: 1 },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl },
  empty: { alignItems: 'center', paddingTop: spacing.xxl },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.md },
  emptyText: { ...typography.body, color: colors.textSecondary },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
  },
  modalTitle: { ...typography.h2, marginBottom: spacing.sm },
  modalDesc: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.md },
  modalMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  modalMetaText: { ...typography.body },
  insufficientText: {
    ...typography.bodySmall,
    color: colors.error,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  modalBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  modalBtnDisabled: { opacity: 0.4 },
  modalBtnText: { ...typography.button, color: colors.surface },
  modalCancel: { alignItems: 'center', padding: spacing.sm },
  modalCancelText: { ...typography.body, color: colors.textSecondary },
});
