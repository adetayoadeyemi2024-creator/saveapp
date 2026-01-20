import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Button, Card, Screen } from '../components';
import { effectiveMonthlyCost, formatCurrency, sumEffectiveMonthly } from '../lib/money';
import { monthsSavedSince, savedSoFar } from '../lib/savings';
import { loadLifetimeSavings } from '../lib/savingsHistory';
import { useSubscriptions } from '../lib/subscriptions';
import { colors, spacing, typography } from '../theme';
import type { RootStackParamList, RootTabParamList } from '../../App';

const formatCancelledDate = (value?: string) => {
  if (!value) return 'Cancelled date unavailable';
  return new Date(`${value}T00:00:00Z`).toDateString();
};

const getUtcDate = (value?: string) => {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const getCancelledAtTimestamp = (value?: string) => {
  if (!value) return 0;
  const parsed = new Date(`${value}T00:00:00Z`).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

const isWithinLastDays = (value: string | undefined, days: number) => {
  const date = getUtcDate(value);
  if (!date) return false;
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  return diff >= 0 && diff <= days * 24 * 60 * 60 * 1000;
};

const formatMonthLabel = (value: Date) =>
  value.toLocaleString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export function InsightsScreen() {
  const { subscriptions, loading } = useSubscriptions();
  const navigation = useNavigation<
    CompositeNavigationProp<
      BottomTabNavigationProp<RootTabParamList, 'Insights'>,
      NativeStackNavigationProp<RootStackParamList>
    >
  >();
  const [lifetimeSavings, setLifetimeSavings] = useState(0);
  const [eventsLoading, setEventsLoading] = useState(true);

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

  const metrics = useMemo(() => {
    const monthlyValue = sumEffectiveMonthly(subscriptions);
    const avgMonthly = subscriptions.length ? monthlyValue / subscriptions.length : 0;
    const top = [...subscriptions]
      .sort((a, b) => effectiveMonthlyCost(b) - effectiveMonthlyCost(a))
      .slice(0, 3);
    const yearlyCount = subscriptions.filter((item) => item.billingCycle === 'yearly').length;
    const cancelledSubscriptions = [...subscriptions]
      .filter((item) => item.cancelled)
      .sort((a, b) => getCancelledAtTimestamp(b.cancelledAt) - getCancelledAtTimestamp(a.cancelledAt));
    const timelineEvents = cancelledSubscriptions
      .filter((item) => isWithinLastDays(item.cancelledAt, 90))
      .map((item) => ({
        id: item.id,
        name: item.name,
        cancelledAt: getUtcDate(item.cancelledAt) ?? new Date(),
        monthlyEquivalent: effectiveMonthlyCost(item)
      }))
      .sort((a, b) => b.cancelledAt.getTime() - a.cancelledAt.getTime());
    const timelineGroups: Array<{ label: string; events: typeof timelineEvents }> = [];
    timelineEvents.forEach((event) => {
      const label = formatMonthLabel(event.cancelledAt);
      const current = timelineGroups[timelineGroups.length - 1];
      if (!current || current.label !== label) {
        timelineGroups.push({ label, events: [event] });
      } else {
        current.events.push(event);
      }
    });
    const biggestSave = cancelledSubscriptions.reduce<{
      subscription: (typeof cancelledSubscriptions)[number];
      totalSaved: number;
    } | null>((best, item) => {
      const totalSaved = savedSoFar(item);
      if (!best || totalSaved > best.totalSaved) {
        return { subscription: item, totalSaved };
      }
      return best;
    }, null);
    return {
      monthlyValue,
      avgMonthly,
      top,
      yearlyCount,
      cancelledSubscriptions,
      timelineGroups,
      biggestSave,
      lifetimeSavings
    };
  }, [lifetimeSavings, subscriptions]);

  if (loading || eventsLoading) {
    return (
      <Screen scroll={false} style={styles.center}>
        <Text style={styles.muted}>Crunching the numbers...</Text>
      </Screen>
    );
  }

  if (subscriptions.length === 0) {
    return (
      <Screen scroll={false} style={styles.center}>
        <Text style={styles.title}>Insights ready</Text>
        <Text style={styles.muted}>Add subscriptions to unlock trends.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={styles.title}>Insights</Text>
      <Text style={styles.subtitle}>Understand where recurring spend concentrates.</Text>

      <View style={styles.grid}>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Average monthly</Text>
          <Text style={styles.metricValue}>{formatCurrency(metrics.avgMonthly)}</Text>
        </Card>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Yearly plans</Text>
          <Text style={styles.metricValue}>{metrics.yearlyCount}</Text>
          <Badge label="Bundle savings" tone="success" />
        </Card>
      </View>

      <Card style={styles.sectionCard}>
        <Text style={styles.metricLabel}>Lifetime savings</Text>
        <Text style={styles.metricValue}>{formatCurrency(metrics.lifetimeSavings)}</Text>
        <Text style={styles.mutedText}>From cancelled subscriptions</Text>
        <Button label="View savings history" variant="ghost" onPress={() => navigation.navigate('SavingsHistory')} />
      </Card>

      {metrics.biggestSave ? (
        <Card style={styles.sectionCard}>
          <Text style={styles.metricLabel}>Your biggest save</Text>
          <Text style={styles.rowTitle}>{metrics.biggestSave.subscription.name}</Text>
          <Text style={styles.rowMeta}>
            {formatCurrency(effectiveMonthlyCost(metrics.biggestSave.subscription))} / mo
          </Text>
          <Text style={styles.rowMeta}>
            Cancelled: {formatCancelledDate(metrics.biggestSave.subscription.cancelledAt)}
          </Text>
          <Text style={styles.rowMeta}>Total saved: {formatCurrency(metrics.biggestSave.totalSaved)}</Text>
        </Card>
      ) : null}

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Savings timeline</Text>
        <Text style={styles.mutedText}>Last 90 days</Text>
        {metrics.timelineGroups.length === 0 ? (
          <Text style={styles.muted}>No cancellations in the last 90 days.</Text>
        ) : (
          metrics.timelineGroups.map((group) => (
            <View key={group.label} style={styles.timelineGroup}>
              <Text style={styles.rowTitle}>{group.label}</Text>
              {group.events.map((event) => (
                <Text key={event.id} style={styles.rowMeta}>
                  - Cancelled {event.name} -&gt; +{formatCurrency(event.monthlyEquivalent)}
                </Text>
              ))}
            </View>
          ))
        )}
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Cancelled subscriptions</Text>
        {metrics.cancelledSubscriptions.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.sectionTitle}>No savings yet</Text>
            <Text style={styles.emptyStateText}>Cancel a subscription to start tracking savings.</Text>
            <Button label="View subscriptions" onPress={() => navigation.navigate('Subscriptions')} />
          </View>
        ) : (
          metrics.cancelledSubscriptions.map((item) => {
            const savedTotal = savedSoFar(item);
            const monthsSince = monthsSavedSince(item.cancelledAt ?? '');
            return (
              <View key={item.id} style={styles.row}>
                <Text style={styles.rowTitle}>{item.name}</Text>
                <Text style={styles.rowMeta}>
                  {formatCurrency(effectiveMonthlyCost(item))} / mo
                </Text>
                <Text style={styles.rowMeta}>Saved {formatCurrency(savedTotal)} so far</Text>
                <Text style={styles.rowMeta}>
                  ({monthsSince} month{monthsSince === 1 ? '' : 's'} since cancellation)
                </Text>
                <Text style={styles.rowMeta}>Cancelled: {formatCancelledDate(item.cancelledAt)}</Text>
              </View>
            );
          })
        )}
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Most expensive subscriptions (historical)</Text>
        {metrics.top.length === 0 ? (
          <Text style={styles.muted}>No data yet.</Text>
        ) : (
          metrics.top.map((item) => (
            <View key={item.id} style={styles.row}>
              <Text style={styles.rowTitle}>{item.name}</Text>
              <Text style={styles.rowMeta}>{formatCurrency(effectiveMonthlyCost(item))} / mo</Text>
            </View>
          ))
        )}
        {metrics.top.length > 0 && metrics.top.length < 3 ? (
          <Text style={styles.mutedText}>
            Add {3 - metrics.top.length} more subscription{metrics.top.length === 2 ? '' : 's'} to fill this list.
          </Text>
        ) : null}
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Monthly runway</Text>
        <Text style={styles.muted}>
          You are currently committing {formatCurrency(metrics.monthlyValue)} per month across all services.
        </Text>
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
  emptyState: {
    gap: spacing.sm,
    alignItems: 'flex-start'
  },
  emptyStateText: {
    color: colors.muted,
    fontSize: typography.fontSizes.md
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
  rowTitle: {
    fontSize: typography.fontSizes.md,
    color: colors.ink
  },
  rowMeta: {
    fontSize: typography.fontSizes.sm,
    color: colors.muted
  },
  timelineGroup: {
    gap: spacing.xs
  }
});
