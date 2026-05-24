import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  points: number;
  size?: 'sm' | 'md' | 'lg';
}

export function PointsBadge({ points, size = 'md' }: Props) {
  const styles = getStyles(size);
  return (
    <View style={styles.badge}>
      <Text style={styles.leaf}>🌿</Text>
      <Text style={styles.text}>{points}</Text>
    </View>
  );
}

function getStyles(size: 'sm' | 'md' | 'lg') {
  const configs = {
    sm: { padding: spacing.xs, fontSize: 12, leafSize: 12 },
    md: { padding: spacing.sm, fontSize: 15, leafSize: 15 },
    lg: { padding: spacing.md, fontSize: 22, leafSize: 22 },
  };
  const cfg = configs[size];

  return StyleSheet.create({
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.ultraLight,
      paddingHorizontal: cfg.padding + 2,
      paddingVertical: cfg.padding - 2,
      borderRadius: radius.full,
      gap: 4,
    },
    leaf: { fontSize: cfg.leafSize },
    text: {
      fontSize: cfg.fontSize,
      fontWeight: '700',
      color: colors.primaryDark,
    },
  });
}
