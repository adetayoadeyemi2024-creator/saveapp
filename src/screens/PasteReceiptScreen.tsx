import React, { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, Input, Screen } from '../components';
import { parseReceipt } from '../lib/receiptParser';
import { colors, spacing, typography } from '../theme';
import type { RootStackParamList } from '../../App';

export function PasteReceiptScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'PasteReceipt'>>();
  const [receiptText, setReceiptText] = useState('');

  const handleDetect = () => {
    if (!receiptText.trim()) {
      Alert.alert('Paste receipt text', 'Add a receipt or email snippet to detect a subscription.');
      return;
    }

    const detected = parseReceipt(receiptText);
    navigation.navigate('ReviewImport', { detected });
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Paste receipt</Text>
      <Text style={styles.subtitle}>Paste a receipt or email snippet to detect a subscription.</Text>

      <Input
        label="Receipt text"
        value={receiptText}
        onChangeText={setReceiptText}
        placeholder="Paste receipt text here..."
        multiline
        textAlignVertical="top"
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.receiptInput}
      />

      <Text style={styles.helper}>Paste a subscription or trial email. We don’t read or store your emails.</Text>

      <Button label="Detect subscription" onPress={handleDetect} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: typography.fontSizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.xs
  },
  subtitle: {
    fontSize: typography.fontSizes.md,
    color: colors.muted,
    marginBottom: spacing.lg
  },
  receiptInput: {
    minHeight: 180
  },
  helper: {
    color: colors.muted,
    fontSize: typography.fontSizes.sm,
    marginBottom: spacing.md
  }
});
