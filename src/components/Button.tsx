import React from 'react';
import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  style?: ViewStyle;
  disabled?: boolean;
};

export function Button({ label, onPress, variant = 'primary', style, disabled }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && !disabled ? styles.pressed : null,
        disabled ? styles.disabled : null,
        style
      ]}
      disabled={disabled}
    >
      <Text style={[styles.label, styles[`${variant}Label`]]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1
  },
  pressed: {
    transform: [{ scale: 0.98 }]
  },
  disabled: {
    opacity: 0.5
  },
  label: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.weights.semibold
  },
  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  primaryLabel: {
    color: colors.surface
  },
  secondary: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primarySoft
  },
  secondaryLabel: {
    color: colors.primary
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: colors.border
  },
  ghostLabel: {
    color: colors.ink
  },
  danger: {
    backgroundColor: colors.danger,
    borderColor: colors.danger
  },
  dangerLabel: {
    color: colors.surface
  }
});
