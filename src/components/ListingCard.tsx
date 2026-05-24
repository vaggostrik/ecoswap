import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { Listing } from '@/types';
import { PointsBadge } from './PointsBadge';

interface Props {
  listing: Listing;
  onPress: () => void;
}

export function ListingCard({ listing, onPress }: Props) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      {listing.image_url ? (
        <Image source={{ uri: listing.image_url }} style={styles.image} />
      ) : (
        <View style={[styles.image, styles.imagePlaceholder]}>
          <Text style={styles.imagePlaceholderText}>
            {listing.category === 'skill' ? '🎓' : '📦'}
          </Text>
        </View>
      )}
      <View style={styles.body}>
        <View style={styles.categoryRow}>
          <View style={[
            styles.categoryBadge,
            listing.category === 'skill' ? styles.categorySkill : styles.categoryItem
          ]}>
            <Text style={styles.categoryText}>
              {listing.category === 'skill' ? 'Δεξιότητα' : 'Αντικείμενο'}
            </Text>
          </View>
        </View>
        <Text style={styles.title} numberOfLines={2}>{listing.title}</Text>
        {listing.description && (
          <Text style={styles.description} numberOfLines={2}>{listing.description}</Text>
        )}
        <View style={styles.footer}>
          {listing.profile && (
            <Text style={styles.username}>@{listing.profile.username}</Text>
          )}
          <PointsBadge points={listing.points_cost} size="sm" />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: spacing.md,
    ...shadow.sm,
  },
  image: {
    width: '100%',
    height: 160,
  },
  imagePlaceholder: {
    backgroundColor: colors.ultraLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePlaceholderText: {
    fontSize: 48,
  },
  body: {
    padding: spacing.md,
  },
  categoryRow: {
    marginBottom: spacing.xs,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  categoryItem: {
    backgroundColor: '#E8F4FD',
  },
  categorySkill: {
    backgroundColor: colors.ultraLight,
  },
  categoryText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  title: {
    ...typography.h3,
    marginBottom: spacing.xs,
  },
  description: {
    ...typography.bodySmall,
    marginBottom: spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  username: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
