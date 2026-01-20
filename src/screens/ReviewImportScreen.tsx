import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Button, Card, Input, Screen } from '../components';
import { ImportCandidate } from '../lib/importCsv';
import { DetectedSubscription } from '../lib/receiptParser';
import { formatCurrency } from '../lib/money';
import { getCanonicalMerchantKey } from '../lib/importNormalization';
import { useSubscriptions } from '../lib/subscriptions';
import { addSavingsEvent, getMonthlyEquivalent } from '../lib/savingsHistory';
import { colors, spacing, typography } from '../theme';
import type { RootStackParamList } from '../../App';

type ReviewImportRouteProp = RouteProp<RootStackParamList, 'ReviewImport'>;

const isValidDateString = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const toIsoDateTime = (value: string) => new Date(`${value}T00:00:00Z`).toISOString();

export function ReviewImportScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'ReviewImport'>>();
  const route = useRoute<ReviewImportRouteProp>();
  const { addSubscription, subscriptions } = useSubscriptions();
  const candidates = route.params?.candidates ?? [];
  const detected = route.params?.detected as DetectedSubscription | undefined;
  const [detectedForm, setDetectedForm] = useState(() => ({
    name: detected?.name ?? 'Unknown subscription',
    amount: detected?.amount ? detected.amount.toString() : '',
    billingCycle: detected?.billingCycle ?? 'monthly',
    renewalDate: detected?.renewalDate ?? '',
    trialEndDate: detected?.trialEndDate ?? '',
    isTrial: Boolean(detected?.trialEndDate)
  }));

  const existingNames = useMemo(
    () =>
      new Set(
        subscriptions
          .map((item) => getCanonicalMerchantKey(item.name))
          .filter((key) => key.length > 0)
      ),
    [subscriptions]
  );

  if (detected) {
    const form = detectedForm;
    const setForm = setDetectedForm;
    const confidencePoints = detected.confidence;
    const lowOrMediumConfidence = confidencePoints <= 2;
    const amountValue = Number(form.amount);
    const dateValue = form.isTrial ? form.trialEndDate : form.renewalDate;
    const missingRenewalDate = !form.isTrial && !detected.renewalDate;
    const isFormValid =
      form.name.trim().length > 0 &&
      !Number.isNaN(amountValue) &&
      amountValue > 0 &&
      isValidDateString(dateValue);

    const handleSave = () => {
      if (!isFormValid) return;
      const nextRenewalValue = form.isTrial ? form.trialEndDate : form.renewalDate;
      const newId = addSubscription({
        name: form.name.trim(),
        amount: amountValue,
        billingCycle: form.billingCycle,
        nextRenewal: toIsoDateTime(nextRenewalValue),
        isTrial: form.isTrial,
        trialEnds: form.isTrial ? toIsoDateTime(form.trialEndDate) : undefined,
        notes: 'Imported from receipt'
      });
      void addSavingsEvent({
        type: 'imported',
        subscriptionId: newId,
        nameSnapshot: form.name.trim(),
        monthlyEquivalentSnapshot: getMonthlyEquivalent(amountValue, form.billingCycle),
        at: new Date().toISOString()
      });
      Alert.alert('Subscription added', `${form.name.trim()} has been added.`);
      navigation.navigate('Tabs', { screen: 'Subscriptions' });
    };

    return (
      <Screen keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Review detection</Text>
        <Text style={styles.subtitle}>We made a best guess — review before saving.</Text>
        {lowOrMediumConfidence ? (
          <Text style={styles.helperText}>We made a best guess — please review before saving.</Text>
        ) : null}

        <Card style={styles.candidateCard}>
          <Text style={styles.sectionTitle}>Detected fields</Text>
          <Text style={styles.muted}>Detection works best with receipt or renewal emails.</Text>

          <Input
            label="Name"
            value={form.name}
            onChangeText={(value) => setForm((prev) => ({ ...prev, name: value }))}
            placeholder="Subscription name"
          />
          {lowOrMediumConfidence ? <Text style={styles.lowConfidence}>Low confidence</Text> : null}

          <Input
            label="Amount"
            value={form.amount}
            onChangeText={(value) => setForm((prev) => ({ ...prev, amount: value }))}
            keyboardType="decimal-pad"
            placeholder="9.99"
          />
          {lowOrMediumConfidence ? <Text style={styles.lowConfidence}>Low confidence</Text> : null}

          <View style={styles.rowButtons}>
            <Button
              label="Monthly"
              variant={form.billingCycle === 'monthly' ? 'primary' : 'ghost'}
              onPress={() => setForm((prev) => ({ ...prev, billingCycle: 'monthly' }))}
              style={styles.inlineButton}
            />
            <Button
              label="Yearly"
              variant={form.billingCycle === 'yearly' ? 'primary' : 'ghost'}
              onPress={() => setForm((prev) => ({ ...prev, billingCycle: 'yearly' }))}
              style={styles.inlineButton}
            />
          </View>
          {lowOrMediumConfidence ? <Text style={styles.lowConfidence}>Low confidence</Text> : null}

          <View style={styles.rowButtons}>
            <Button
              label="Trial"
              variant={form.isTrial ? 'secondary' : 'ghost'}
              onPress={() =>
                setForm((prev) => ({
                  ...prev,
                  isTrial: !prev.isTrial,
                  trialEndDate: prev.isTrial ? '' : prev.trialEndDate
                }))
              }
              style={styles.inlineButton}
            />
            <Badge label={form.isTrial ? 'Trial detected' : 'No trial'} tone={form.isTrial ? 'warning' : 'neutral'} />
          </View>

          <Input
            label={form.isTrial ? 'Trial ends (YYYY-MM-DD)' : 'Renewal date (YYYY-MM-DD)'}
            value={dateValue}
            onChangeText={(value) =>
              setForm((prev) =>
                prev.isTrial ? { ...prev, trialEndDate: value } : { ...prev, renewalDate: value }
              )
            }
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
          />
          {missingRenewalDate ? (
            <Text style={styles.helperText}>Couldn’t detect renewal date — add it manually.</Text>
          ) : null}
          {lowOrMediumConfidence ? <Text style={styles.lowConfidence}>Low confidence</Text> : null}
        </Card>

        <Button label="Save subscription" onPress={handleSave} disabled={!isFormValid} />
      </Screen>
    );
  }

  const [selections, setSelections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    candidates.forEach((candidate) => {
      initial[candidate.id] = !existingNames.has(getCanonicalMerchantKey(candidate.name));
    });
    return initial;
  });

  const isCandidateValid = (candidate: ImportCandidate) => {
    const nameValid = candidate.name.trim().length > 0;
    const amountValid = typeof candidate.typicalAmount === 'number' && candidate.typicalAmount > 0;
    const billingValid = candidate.billingCycle === 'monthly' || candidate.billingCycle === 'yearly';
    const dateValid = isValidDateString(candidate.nextRenewalDate);
    return nameValid && amountValid && billingValid && dateValid;
  };

  const selectableCount = candidates.filter(
    (candidate) => selections[candidate.id] && !existingNames.has(getCanonicalMerchantKey(candidate.name))
  ).length;
  const allSelectedValid = candidates
    .filter((candidate) => selections[candidate.id] && !existingNames.has(getCanonicalMerchantKey(candidate.name)))
    .every(isCandidateValid);

  const handleImport = () => {
    const toImport = candidates.filter(
      (candidate) => selections[candidate.id] && !existingNames.has(getCanonicalMerchantKey(candidate.name))
    );

    if (toImport.length === 0) {
      Alert.alert('Nothing to import', 'Select at least one new subscription.');
      return;
    }

    toImport.forEach((candidate) => {
      const newId = addSubscription({
        name: candidate.name.trim(),
        amount: candidate.typicalAmount,
        billingCycle: candidate.billingCycle,
        nextRenewal: new Date(candidate.nextRenewalDate).toISOString(),
        isTrial: false,
        trialEnds: undefined,
        notes: candidate.notes
      });
      void addSavingsEvent({
        type: 'imported',
        subscriptionId: newId,
        nameSnapshot: candidate.name.trim(),
        monthlyEquivalentSnapshot: getMonthlyEquivalent(candidate.typicalAmount, candidate.billingCycle),
        at: new Date().toISOString()
      });
    });

    Alert.alert('Import complete', `${toImport.length} subscription${toImport.length === 1 ? '' : 's'} added.`);
    navigation.navigate('Tabs', { screen: 'Subscriptions' });
  };

  return (
    <Screen>
      <Text style={styles.title}>Review import</Text>
      <Text style={styles.subtitle}>Confirm which subscriptions to add.</Text>

      {candidates.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No candidates detected</Text>
          <Text style={styles.muted}>Go back and paste a larger CSV export.</Text>
        </Card>
      ) : (
        candidates.map((candidate: ImportCandidate) => {
          const exists = existingNames.has(getCanonicalMerchantKey(candidate.name));
          const selected = selections[candidate.id] ?? false;
          const cycleLabel = candidate.billingCycle === 'yearly' ? 'year' : 'month';
          return (
            <Card key={candidate.id} style={styles.candidateCard}>
              <View style={styles.candidateHeader}>
                <View style={styles.candidateInfo}>
                  <Text style={styles.candidateName}>{candidate.name}</Text>
                  <Text style={styles.candidateMeta}>
                    {formatCurrency(candidate.typicalAmount)} per {cycleLabel} · {candidate.billingCycle}
                  </Text>
                </View>
                {exists ? <Badge label="Already exists" tone="neutral" /> : null}
              </View>
              <View style={styles.candidateDates}>
                <Text style={styles.candidateMeta}>Last charge: {candidate.lastChargeDate}</Text>
                <Text style={styles.candidateMeta}>Next renewal: {candidate.nextRenewalDate}</Text>
              </View>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Import</Text>
                <Switch
                  value={selected && !exists}
                  onValueChange={(value) => {
                    if (exists) return;
                    setSelections((prev) => ({ ...prev, [candidate.id]: value }));
                  }}
                  disabled={exists}
                />
              </View>
            </Card>
          );
        })
      )}

      {candidates.length > 0 ? (
        <Button
          label={`Import selected (${selectableCount})`}
          onPress={handleImport}
          disabled={selectableCount === 0 || !allSelectedValid}
        />
      ) : null}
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
  helperText: {
    color: colors.muted,
    fontSize: typography.fontSizes.sm,
    marginBottom: spacing.md
  },
  candidateCard: {
    marginBottom: spacing.md,
    gap: spacing.sm
  },
  candidateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  candidateInfo: {
    flex: 1
  },
  candidateName: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  candidateMeta: {
    fontSize: typography.fontSizes.sm,
    color: colors.muted
  },
  candidateDates: {
    gap: spacing.xs
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  toggleLabel: {
    fontSize: typography.fontSizes.md,
    color: colors.ink
  },
  emptyCard: {
    alignItems: 'center'
  },
  emptyTitle: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.ink,
    marginBottom: spacing.xs
  },
  muted: {
    color: colors.muted,
    fontSize: typography.fontSizes.md
  },
  sectionTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  rowButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    flexWrap: 'wrap'
  },
  inlineButton: {
    flex: 1
  },
  lowConfidence: {
    color: colors.warning,
    fontSize: typography.fontSizes.xs,
    marginTop: -spacing.sm,
    marginBottom: spacing.sm
  }
});
