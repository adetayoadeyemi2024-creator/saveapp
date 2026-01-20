import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Button, Card, Input, Screen } from '../components';
import { useSubscriptions } from '../lib/subscriptions';
import type { BillingCycle } from '../lib/subscriptions'; // <-- adjust path if needed
import { addSavingsEvent, getMonthlyEquivalent } from '../lib/savingsHistory';
import { colors, spacing, typography } from '../theme';
import type { RootStackParamList } from '../../App';

type FormState = {
  name: string;
  amount: string;
  billingCycle: BillingCycle;
  nextRenewal: string; // YYYY-MM-DD
  isTrial: boolean;
  trialEnds: string; // YYYY-MM-DD
  notes: string;
};

const defaultForm: FormState = {
  name: '',
  amount: '',
  billingCycle: 'monthly',
  nextRenewal: '',
  isTrial: false,
  trialEnds: '',
  notes: ''
};

const isValidDateString = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

// Convert YYYY-MM-DD -> ISO at 00:00:00.000Z (avoids timezone drift)
const ymdToIsoUtc = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toISOString();
};

type EditRouteProp = RouteProp<RootStackParamList, 'EditSubscription'>;
type EditNavigationProp = NativeStackNavigationProp<RootStackParamList, 'EditSubscription'>;

export function EditSubscriptionScreen() {
  const { subscriptions, loading, updateSubscription } = useSubscriptions();
  const route = useRoute<EditRouteProp>();
  const navigation = useNavigation<EditNavigationProp>();

  const subscription = subscriptions.find((item) => item.id === route.params.subscriptionId);
  const [form, setForm] = useState<FormState>(defaultForm);

  useEffect(() => {
    if (!subscription) return;

    setForm({
      name: subscription.name,
      amount: subscription.amount.toString(),
      billingCycle: subscription.billingCycle, // union-safe
      nextRenewal: subscription.nextRenewal.slice(0, 10),
      isTrial: subscription.isTrial,
      trialEnds: subscription.trialEnds ? subscription.trialEnds.slice(0, 10) : '',
      notes: subscription.notes ?? ''
    });
  }, [subscription]);

  const amountValue = Number(form.amount);

  const isFormValid = useMemo(() => {
    const isNameValid = Boolean(form.name.trim());
    const isAmountValid = !Number.isNaN(amountValue) && amountValue > 0;
    const isDateValid = isValidDateString(form.nextRenewal);
    const isTrialValid = !form.isTrial || isValidDateString(form.trialEnds);
    return isNameValid && isAmountValid && isDateValid && isTrialValid;
  }, [form.name, form.nextRenewal, form.isTrial, form.trialEnds, amountValue]);

  const handleSave = () => {
    if (!subscription || !isFormValid) return;

    updateSubscription(subscription.id, {
      name: form.name.trim(),
      amount: amountValue,
      billingCycle: form.billingCycle,
      nextRenewal: ymdToIsoUtc(form.nextRenewal),
      isTrial: form.isTrial,
      trialEnds: form.isTrial && form.trialEnds ? ymdToIsoUtc(form.trialEnds) : undefined,
      notes: form.notes.trim() || undefined
    });

    void addSavingsEvent({
      type: 'edited',
      subscriptionId: subscription.id,
      nameSnapshot: form.name.trim(),
      monthlyEquivalentSnapshot: getMonthlyEquivalent(amountValue, form.billingCycle),
      at: new Date().toISOString()
    });

    navigation.navigate('SubscriptionDetails', { id: subscription.id });
  };

  if (loading) {
    return (
      <Screen scroll={false} style={styles.center}>
        <Text style={styles.muted}>Loading subscription...</Text>
      </Screen>
    );
  }

  if (!subscription) {
    return (
      <Screen>
        <Text style={styles.title}>Edit subscription</Text>
        <Text style={styles.subtitle}>Update plan information and renewals.</Text>

        <Card style={styles.sectionCard}>
          <Text style={styles.emptyTitle}>Subscription not found</Text>
          <Text style={styles.muted}>This subscription may have been removed.</Text>

          <View style={styles.rowButtons}>
            <Button
              label="Back to subscriptions"
              variant="ghost"
              onPress={() => navigation.navigate('Subscriptions' as never)}
            />
          </View>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 140 }}>
      <Text style={styles.title}>Edit subscription</Text>
      <Text style={styles.subtitle}>Update plan information and renewals.</Text>

      <Card style={styles.formCard}>
        <Text style={styles.sectionTitle}>Plan details</Text>

        <Input
          label="Name"
          value={form.name}
          onChangeText={(value: string) => setForm((prev) => ({ ...prev, name: value }))}
          placeholder="Netflix, Figma, Dropbox"
        />

        <Input
          label="Amount"
          value={form.amount}
          onChangeText={(value: string) => setForm((prev) => ({ ...prev, amount: value }))}
          keyboardType="decimal-pad"
          placeholder="19.99"
        />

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

        <Input
          label="Next renewal (YYYY-MM-DD)"
          value={form.nextRenewal}
          onChangeText={(value: string) => setForm((prev) => ({ ...prev, nextRenewal: value }))}
          placeholder="2024-07-01"
          autoCapitalize="none"
        />

        <View style={styles.rowButtons}>
          <Button
            label="Trial"
            variant={form.isTrial ? 'secondary' : 'ghost'}
            onPress={() =>
              setForm((prev) => ({
                ...prev,
                isTrial: !prev.isTrial,
                trialEnds: prev.isTrial ? '' : prev.trialEnds
              }))
            }
            style={styles.inlineButton}
          />
          <Badge label={form.isTrial ? 'Trial active' : 'No trial'} tone={form.isTrial ? 'warning' : 'neutral'} />
        </View>

        {form.isTrial ? (
          <Input
            label="Trial ends (YYYY-MM-DD)"
            value={form.trialEnds}
            onChangeText={(value: string) => setForm((prev) => ({ ...prev, trialEnds: value }))}
            placeholder="2024-06-21"
            autoCapitalize="none"
          />
        ) : null}

        <Input
          label="Notes"
          value={form.notes}
          onChangeText={(value: string) => setForm((prev) => ({ ...prev, notes: value }))}
          placeholder="Include team size or discounts"
        />

        <View style={styles.rowButtons}>
          <Button label="Save changes" onPress={handleSave} disabled={!isFormValid} />
          <Button label="Cancel" variant="ghost" onPress={() => navigation.goBack()} />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center'
  },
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
  formCard: {
    marginBottom: spacing.lg,
    gap: spacing.sm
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
  sectionCard: {
    marginBottom: spacing.lg,
    gap: spacing.sm
  },
  muted: {
    color: colors.muted,
    fontSize: typography.fontSizes.md
  },
  emptyTitle: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  }
});
