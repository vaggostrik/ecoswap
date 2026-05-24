import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/authStore';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { Exchange, ChatStackParamList } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import { el } from 'date-fns/locale';

type Nav = NativeStackNavigationProp<ChatStackParamList, 'ChatList'>;

const STATUS_LABEL: Record<string, string> = {
  pending:   '⏳ Αναμονή',
  accepted:  '✅ Αποδεκτή',
  completed: '🏁 Ολοκληρώθηκε',
  cancelled: '❌ Ακυρώθηκε',
};

const STATUS_COLOR: Record<string, string> = {
  pending:   colors.warning,
  accepted:  colors.primary,
  completed: colors.textMuted,
  cancelled: colors.error,
};

export function ChatListScreen() {
  const { profile } = useAuthStore();
  const navigation = useNavigation<Nav>();
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchExchanges = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('exchanges')
      .select(`
        *,
        listing:listings(id, title, category),
        buyer:profiles!exchanges_buyer_id_fkey(id, username, full_name),
        seller:profiles!exchanges_seller_id_fkey(id, username, full_name)
      `)
      .or(`buyer_id.eq.${profile.id},seller_id.eq.${profile.id}`)
      .order('updated_at', { ascending: false });

    setExchanges((data as Exchange[]) ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    fetchExchanges();

    const channel = supabase
      .channel('exchanges-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'exchanges' }, fetchExchanges)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchExchanges]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ActivityIndicator style={styles.loader} color={colors.primary} size="large" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Μηνύματα</Text>
      </View>

      <FlatList
        data={exchanges}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => {
          const isBuyer = item.buyer_id === profile?.id;
          const otherUser = isBuyer ? item.seller : item.buyer;
          const otherName = otherUser?.full_name || otherUser?.username || 'Χρήστης';

          return (
            <TouchableOpacity
              style={styles.item}
              onPress={() => navigation.navigate('Chat', { exchangeId: item.id, otherUserName: otherName })}
              activeOpacity={0.85}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{otherName.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.itemBody}>
                <Text style={styles.itemName}>{otherName}</Text>
                <Text style={styles.itemListing} numberOfLines={1}>
                  {item.listing?.title}
                </Text>
                <Text style={styles.itemTime}>
                  {formatDistanceToNow(new Date(item.updated_at), { addSuffix: true, locale: el })}
                </Text>
              </View>
              <View style={styles.itemRight}>
                <Text style={[styles.statusChip, { color: STATUS_COLOR[item.status] }]}>
                  {STATUS_LABEL[item.status]}
                </Text>
                <Text style={styles.points}>{item.points_amount} 🌿</Text>
              </View>
            </TouchableOpacity>
          );
        }}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>💬</Text>
            <Text style={styles.emptyText}>Δεν έχεις ανταλλαγές ακόμα</Text>
            <Text style={styles.emptyHint}>Βρες κάτι στην αγορά και ξεκίνα!</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loader: { flex: 1 },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  title: { ...typography.h2 },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadow.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.ultraLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  avatarText: { fontSize: 20, fontWeight: '700', color: colors.primary },
  itemBody: { flex: 1 },
  itemName: { ...typography.body, fontWeight: '600', marginBottom: 2 },
  itemListing: { ...typography.bodySmall, marginBottom: 2 },
  itemTime: { ...typography.caption },
  itemRight: { alignItems: 'flex-end', gap: spacing.xs },
  statusChip: { ...typography.caption, fontWeight: '600' },
  points: { ...typography.caption, fontWeight: '600', color: colors.primary },
  empty: { alignItems: 'center', paddingTop: spacing.xxl },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.md },
  emptyText: { ...typography.body, fontWeight: '600', marginBottom: spacing.xs },
  emptyHint: { ...typography.bodySmall },
});
