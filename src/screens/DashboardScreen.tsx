import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Button, Card, Screen } from '../components';
import { effectiveMonthlyCost, formatCurrency, sumByBillingCycle, sumEffectiveMonthly } from '../lib/money';
import { savedSoFar } from '../lib/savings';
import { loadLifetimeSavings } from '../lib/savingsHistory';
import { useSubscriptions } from '../lib/subscriptions';
import { colors, spacing, typography } from '../theme';
import type { RootStackParamList, RootTabParamList } from '../../App';

const isWithinDays = (dateValue: string | undefined, days: number) => {
  if (!dateValue) return false;
  const now = new Date();
  const target = new Date(dateValue);
  const diff = target.getTime() - now.getTime();
  return diff >= 0 && diff <= days * 24 * 60 * 60 * 1000;
};

const formatCancelledDate = (value?: string) => {
  if (!value) return 'Cancelled date unavailable';
  return new Date(`${value}T00:00:00Z`).toDateString();
};

export function DashboardScreen() {
  const { subscriptions, loading } = useSubscriptions();
  const [eventsLoading, setEventsLoading] = useState(true);
  const [lifetimeSavings, setLifetimeSavings] = useState(0);
  const navigation = useNavigation<
    CompositeNavigationProp<BottomTabNavigationProp<RootTabParamList>, NativeStackNavigationProp<RootStackParamList>>
  >();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const load = async () => {
        const total = await loadLifetimeSavings();
        if (active) {
          setLifetimeSavings(total);
          setEventsLoading(false);
        }
      };
      setEventsLoading(true);
      void load();
      return () => {
        active = false;
      };
    }, [])
  );

  const {
    monthlyTotal,
    yearlyTotal,
    monthlyCount,
    yearlyCount,
    trialsEndingSoon,
    renewalsSoon,
    topSubscriptions,
    potentialSavings,
    potentialSavingsWithPaused,
    savingsCount,
    cancelledSubscriptions
  } = useMemo(() => {
    const activeSubscriptions = subscriptions.filter((item) => !item.paused && !item.cancelled);
    const monthlySubscriptions = activeSubscriptions.filter((item) => item.billingCycle === 'monthly');
    const yearlySubscriptions = activeSubscriptions.filter((item) => item.billingCycle === 'yearly');
    const monthly = sumByBillingCycle(monthlySubscriptions, 'monthly');
    const yearly = sumByBillingCycle(yearlySubscriptions, 'yearly');
    const trials = subscriptions.filter(
      (item) => !item.cancelled && item.isTrial && isWithinDays(item.nextRenewal, 7)
    );
    const renewals = subscriptions.filter((item) => !item.cancelled && isWithinDays(item.nextRenewal, 7));

    const sortedByMonthlyCost = [...activeSubscriptions].sort(
      (a, b) => effectiveMonthlyCost(b) - effectiveMonthlyCost(a)
    );
    const topThree = sortedByMonthlyCost.slice(0, 3);
    const savingsCandidates = sortedByMonthlyCost.slice(0, Math.min(2, sortedByMonthlyCost.length));
    const yearlySavings = Math.round(sumEffectiveMonthly(savingsCandidates) * 12);
    const includingPausedCandidates = subscriptions
      .filter((item) => !item.cancelled)
      .sort((a, b) => effectiveMonthlyCost(b) - effectiveMonthlyCost(a))
      .slice(0, 2);
    const yearlySavingsWithPaused = Math.round(sumEffectiveMonthly(includingPausedCandidates) * 12);
    const cancelledList = subscriptions.filter((item) => item.cancelled);

    return {
      monthlyTotal: monthly,
      yearlyTotal: yearly,
      monthlyCount: monthlySubscriptions.length,
      yearlyCount: yearlySubscriptions.length,
      trialsEndingSoon: trials,
      renewalsSoon: renewals,
      topSubscriptions: topThree,
      potentialSavings: yearlySavings,
      potentialSavingsWithPaused: yearlySavingsWithPaused,
      savingsCount: savingsCandidates.length,
      cancelledSubscriptions: cancelledList
    };
  }, [subscriptions]);

  if (loading || eventsLoading) {
    return (
      <Screen scroll={false} style={styles.center}>
        <Text style={styles.muted}>Loading your portfolio...</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={styles.title}>Overview</Text>
      <Text style={styles.subtitle}>Track cash flow across all recurring plans.</Text>

      {subscriptions.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.sectionTitle}>No subscriptions yet</Text>
          <Text style={styles.muted}>Import a CSV to detect recurring plans instantly.</Text>
          <Button label="Import subscriptions" onPress={() => navigation.navigate('PasteCsvImport')} />
        </Card>
      ) : null}

      <Text style={styles.sectionTitle}>Summary</Text>
      <View style={styles.grid}>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Monthly total</Text>
          <Text style={styles.metricValue}>{formatCurrency(monthlyTotal)}</Text>
          {monthlyCount === 0 ? (
            <Text style={styles.mutedText}>No monthly subscriptions yet.</Text>
          ) : (
            <Badge label={`${monthlyCount} active`} tone="success" />
          )}
        </Card>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Yearly total</Text>
          <Text style={styles.metricValue}>{formatCurrency(yearlyTotal)}</Text>
          {yearlyCount === 0 ? (
            <Text style={styles.mutedText}>No yearly subscriptions yet.</Text>
          ) : (
            <Badge label={`${yearlyCount} active`} tone="warning" />
          )}
        </Card>
      </View>

      <Card style={styles.sectionCard}>
        <Text style={styles.metricLabel}>You've saved</Text>
        <Text style={styles.metricValue}>{formatCurrency(lifetimeSavings)}</Text>
        <Text style={styles.mutedText}>From cancelled subscriptions</Text>
      </Card>

      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Top subscriptions</Text>
          <Badge label={`${topSubscriptions.length} listed`} tone="neutral" />
        </View>
        {topSubscriptions.length === 0 ? (
          <Text style={styles.muted}>No subscriptions to highlight yet.</Text>
        ) : (
          topSubscriptions.map((item) => (
            <Pressable
              key={item.id}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => navigation.navigate('SubscriptionDetails', { id: item.id })}
            >
              <Text style={styles.rowTitle}>{item.name}</Text>
              <Text style={styles.rowMeta}>
                {formatCurrency(effectiveMonthlyCost(item))} / mo | {item.billingCycle}
              </Text>
            </Pressable>
          ))
        )}
        {topSubscriptions.length > 0 && topSubscriptions.length < 3 ? (
          <Text style={styles.mutedText}>
            Add {3 - topSubscriptions.length} more subscription{topSubscriptions.length === 2 ? '' : 's'} to fill this
            list.
          </Text>
        ) : null}
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Potential yearly savings</Text>
        <Text style={styles.metricValue}>{formatCurrency(potentialSavings)}</Text>
        <Text style={styles.mutedText}>If you cancel these subscriptions</Text>
        <Text style={styles.mutedText}>
          Including paused: {formatCurrency(potentialSavingsWithPaused)}/year (If you cancel paused too)
        </Text>
        <Text style={styles.mutedText}>
          Based on your{' '}
          {savingsCount === 0 ? 'top subscriptions' : savingsCount === 1 ? 'top active subscription' : 'top active two'}{' '}
          if canceled.
        </Text>
      </Card>

      <Pressable
        onPress={() => navigation.navigate('Upcoming', { mode: 'trials' })}
        style={({ pressed }) => [pressed && styles.cardPressed]}
      >
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Trials ending soon</Text>
            <Badge label={`${trialsEndingSoon.length} soon`} tone="warning" />
          </View>
          {trialsEndingSoon.length === 0 ? (
            <Text style={styles.muted}>No trials ending in the next week.</Text>
          ) : (
            trialsEndingSoon.map((trial) => (
              <View key={trial.id} style={styles.row}>
                <Text style={styles.rowTitle}>{trial.name}</Text>
                <Text style={styles.rowMeta}>Renews {new Date(trial.nextRenewal).toDateString()}</Text>
              </View>
            ))
          )}
        </Card>
      </Pressable>

      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Cancelled subscriptions</Text>
          <Badge label={`${cancelledSubscriptions.length} listed`} tone="neutral" />
        </View>
        {cancelledSubscriptions.length === 0 ? (
          <Text style={styles.muted}>No cancelled subscriptions yet.</Text>
        ) : (
          cancelledSubscriptions.map((item) => {
            const savingSoFar = savedSoFar(item);
            return (
              <View key={item.id} style={styles.row}>
                <Text style={styles.rowTitle}>{item.name}</Text>
                <Text style={styles.rowMeta}>{formatCurrency(effectiveMonthlyCost(item))} / mo</Text>
                <Text style={styles.rowMeta}>Saving {formatCurrency(savingSoFar)} so far</Text>
                <Text style={styles.rowMeta}>Cancelled {formatCancelledDate(item.cancelledAt)}</Text>
              </View>
            );
          })
        )}
      </Card>

      <Pressable
        onPress={() => navigation.navigate('Upcoming', { mode: 'renewals' })}
        style={({ pressed }) => [pressed && styles.cardPressed]}
      >
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Renewals in next 7 days</Text>
            <Badge label={`${renewalsSoon.length} upcoming`} tone="success" />
          </View>
          {renewalsSoon.length === 0 ? (
            <Text style={styles.muted}>No renewals in the next week.</Text>
          ) : (
            renewalsSoon.map((renewal) => (
              <View key={renewal.id} style={styles.row}>
                <Text style={styles.rowTitle}>{renewal.name}</Text>
                <Text style={styles.rowMeta}>{new Date(renewal.nextRenewal).toDateString()}</Text>
              </View>
            ))
          )}
        </Card>
      </Pressable>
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
  emptyCard: {
    marginBottom: spacing.lg,
    gap: spacing.sm
  },
  muted: {
    color: colors.muted,
    fontSize: typography.fontSizes.md,
    textAlign: 'center'
  },
  mutedText: {
    color: colors.muted,
    fontSize: typography.fontSizes.sm
  },
  grid: {
    flexDirection: 'row',
    gap: spacing.md
  },
  metricCard: {
    flex: 1,
    gap: spacing.sm
  },
  metricLabel: {
    fontSize: typography.fontSizes.sm,
    color: colors.muted
  },
  metricValue: {
    fontSize: typography.fontSizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.ink
  },
  sectionCard: {
    marginTop: spacing.lg,
    gap: spacing.sm
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  sectionTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  row: {
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  },
  rowPressed: {
    backgroundColor: colors.primarySoft
  },
  cardPressed: {
    opacity: 0.9
  },
  rowTitle: {
    fontSize: typography.fontSizes.md,
    color: colors.ink
  },
  rowMeta: {
    fontSize: typography.fontSizes.sm,
    color: colors.muted
  }
});
