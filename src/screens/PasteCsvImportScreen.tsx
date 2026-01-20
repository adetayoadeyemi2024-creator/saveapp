import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, Card, Input, Screen } from '../components';
import { detectSubscriptionCandidates } from '../lib/importCsv';
import { colors, spacing, typography } from '../theme';
import type { RootStackParamList } from '../../App';

const sampleCsv =
  'date,merchant,amount\n2023-11-01,Amazon Prime,95.00\n2024-11-01,AMZNPRIME LONDON GB,95.00\n2024-01-12,NETFLIX LONDON GB CARD *1234,15.99\n2024-02-12,Netflix,15.99';

export function PasteCsvImportScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'PasteCsvImport'>>();
  const [csvText, setCsvText] = useState('');

  const parsedCandidates = useMemo(() => detectSubscriptionCandidates(csvText), [csvText]);

  const handleDetect = () => {
    if (!csvText.trim()) {
      Alert.alert('Paste your CSV', 'Add some CSV data to detect subscriptions.');
      return;
    }

    if (parsedCandidates.length === 0) {
      Alert.alert('No subscriptions found', 'Try a different CSV export or include more rows.');
      return;
    }

    navigation.navigate('ReviewImport', { candidates: parsedCandidates });
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Paste CSV</Text>
      <Text style={styles.subtitle}>Paste your transactions to detect recurring subscriptions.</Text>

      <Card style={styles.instructionsCard}>
        <Text style={styles.sectionTitle}>How it works</Text>
        <Text style={styles.muted}>Include columns for date, merchant name, and amount.</Text>
        <Text style={styles.muted}>Headers are optional, but help detection.</Text>
        <Text style={styles.exampleLabel}>Example</Text>
        <View style={styles.exampleBox}>
          <Text style={styles.exampleText}>{sampleCsv}</Text>
        </View>
      </Card>

      <Input
        label="CSV text"
        value={csvText}
        onChangeText={setCsvText}
        placeholder={sampleCsv}
        multiline
        textAlignVertical="top"
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.csvInput}
      />

      <Button label="Detect subscriptions" onPress={handleDetect} />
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
  sectionTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink,
    marginBottom: spacing.sm
  },
  instructionsCard: {
    marginBottom: spacing.lg,
    gap: spacing.xs
  },
  muted: {
    color: colors.muted,
    fontSize: typography.fontSizes.sm
  },
  exampleLabel: {
    marginTop: spacing.sm,
    fontSize: typography.fontSizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  exampleBox: {
    marginTop: spacing.xs,
    padding: spacing.sm,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border
  },
  exampleText: {
    fontSize: typography.fontSizes.xs,
    color: colors.muted
  },
  csvInput: {
    minHeight: 180
  }
});
