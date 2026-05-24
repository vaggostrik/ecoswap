import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/authStore';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { NeighborhoodLeaderboardRow } from '@/types';

const RANK_EMOJI = ['🥇', '🥈', '🥉'];

export function LeaderboardScreen() {
  const { profile } = useAuthStore();
  const [rows, setRows] = useState<NeighborhoodLeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('neighborhood_leaderboard')
      .select('*')
      .then(({ data }) => {
        setRows((data as NeighborhoodLeaderboardRow[]) ?? []);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ActivityIndicator style={styles.loader} color={colors.primary} size="large" />
      </SafeAreaView>
    );
  }

  const myRank = rows.findIndex((r) => r.id === profile?.neighborhood_id);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>🏆 Κατάταξη Γειτονιών</Text>
        <Text style={styles.subtitle}>
          {myRank >= 0
            ? `Η γειτονιά σου είναι #${myRank + 1}`
            : 'Επίλεξε γειτονιά από το Προφίλ σου'}
        </Text>
      </View>

      {/* Top 3 podium */}
      {rows.length >= 3 && (
        <View style={styles.podium}>
          {/* 2nd place */}
          <View style={[styles.podiumItem, styles.podium2]}>
            <Text style={styles.podiumEmoji}>🥈</Text>
            <Text style={styles.podiumName} numberOfLines={2}>{rows[1].name}</Text>
            <Text style={styles.podiumPoints}>{rows[1].total_points}</Text>
          </View>
          {/* 1st place */}
          <View style={[styles.podiumItem, styles.podium1]}>
            <Text style={styles.podiumEmoji}>🥇</Text>
            <Text style={styles.podiumName} numberOfLines={2}>{rows[0].name}</Text>
            <Text style={styles.podiumPoints}>{rows[0].total_points}</Text>
          </View>
          {/* 3rd place */}
          <View style={[styles.podiumItem, styles.podium3]}>
            <Text style={styles.podiumEmoji}>🥉</Text>
            <Text style={styles.podiumName} numberOfLines={2}>{rows[2].name}</Text>
            <Text style={styles.podiumPoints}>{rows[2].total_points}</Text>
          </View>
        </View>
      )}

      {/* Full list */}
      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        renderItem={({ item, index }) => {
          const isMe = item.id === profile?.neighborhood_id;
          return (
            <View style={[styles.row, isMe && styles.rowMe]}>
              <Text style={styles.rank}>
                {RANK_EMOJI[index] ?? `#${index + 1}`}
              </Text>
              <View style={styles.rowBody}>
                <Text style={[styles.rowName, isMe && styles.rowNameMe]}>
                  {item.name}
                  {isMe ? '  ← εσύ' : ''}
                </Text>
                <Text style={styles.rowCity}>{item.city} · {item.member_count} μέλη</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowPoints}>{item.total_points}</Text>
                <Text style={styles.rowPointsLabel}>🌿 πόντοι</Text>
              </View>
            </View>
          );
        }}
        contentContainerStyle={styles.list}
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
    paddingBottom: spacing.md,
  },
  title: { ...typography.h2, marginBottom: 4 },
  subtitle: { ...typography.bodySmall },

  // Podium
  podium: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
    gap: spacing.xs,
  },
  podiumItem: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.sm,
    alignItems: 'center',
    ...shadow.sm,
  },
  podium1: { height: 130, justifyContent: 'center', backgroundColor: '#FFFBE6', borderWidth: 2, borderColor: '#F4C430' },
  podium2: { height: 110, justifyContent: 'center' },
  podium3: { height: 90,  justifyContent: 'center' },
  podiumEmoji: { fontSize: 28 },
  podiumName: { ...typography.caption, textAlign: 'center', fontWeight: '600', marginTop: 4 },
  podiumPoints: { ...typography.body, fontWeight: '700', color: colors.primary, marginTop: 2 },

  // List
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.xs,
    ...shadow.sm,
  },
  rowMe: {
    backgroundColor: colors.ultraLight,
    borderWidth: 1,
    borderColor: colors.secondary,
  },
  rank: { fontSize: 20, marginRight: spacing.md, width: 32, textAlign: 'center' },
  rowBody: { flex: 1 },
  rowName: { ...typography.body, fontWeight: '600' },
  rowNameMe: { color: colors.primary },
  rowCity: { ...typography.caption },
  rowRight: { alignItems: 'flex-end' },
  rowPoints: { ...typography.h3, color: colors.primary },
  rowPointsLabel: { ...typography.caption },
});
