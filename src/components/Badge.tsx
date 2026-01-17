import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

type BadgeProps = {
  label: string;
  tone?: 'neutral' | 'success' | 'warning';
};

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  return (
    <View style={[styles.badge, styles[`${tone}Badge`]]}>
      <Text style={[styles.text, styles[`${tone}Text`]]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.lg,
    alignSelf: 'flex-start'
  },
  text: {
    fontSize: typography.fontSizes.xs,
    fontWeight: typography.weights.semibold
  },
  neutralBadge: {
    backgroundColor: colors.border
  },
  neutralText: {
    color: colors.ink
  },
  successBadge: {
    backgroundColor: '#D1FADF'
  },
  successText: {
    color: colors.success
  },
  warningBadge: {
    backgroundColor: '#FEE4E2'
  },
  warningText: {
    color: colors.warning
  }
});
