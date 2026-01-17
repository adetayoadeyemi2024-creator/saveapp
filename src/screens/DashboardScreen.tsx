import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge, Card, Screen } from '../components';
import { useSubscriptions } from '../lib/subscriptions';
import { colors, spacing, typography } from '../theme';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);

const isWithinDays = (dateValue: string | undefined, days: number) => {
  if (!dateValue) return false;
  const now = new Date();
  const target = new Date(dateValue);
  const diff = target.getTime() - now.getTime();
  return diff >= 0 && diff <= days * 24 * 60 * 60 * 1000;
};

export function DashboardScreen() {
  const { subscriptions, loading } = useSubscriptions();

  const { monthlyTotal, yearlyTotal, trialsEndingSoon, renewalsSoon } = useMemo(() => {
    const monthly = subscriptions.reduce((sum, item) => {
      return sum + (item.billingCycle === 'monthly' ? item.amount : item.amount / 12);
    }, 0);
    const yearly = subscriptions.reduce((sum, item) => {
      return sum + (item.billingCycle === 'yearly' ? item.amount : item.amount * 12);
    }, 0);
    const trials = subscriptions.filter((item) => item.isTrial && isWithinDays(item.trialEnds, 7));
    const renewals = subscriptions.filter((item) => isWithinDays(item.nextRenewal, 7));

    return {
      monthlyTotal: monthly,
      yearlyTotal: yearly,
      trialsEndingSoon: trials,
      renewalsSoon: renewals
    };
  }, [subscriptions]);

  if (loading) {
    return (
      <Screen scroll={false} style={styles.center}>
        <Text style={styles.muted}>Loading your portfolio...</Text>
      </Screen>
    );
  }

  if (subscriptions.length === 0) {
    return (
      <Screen scroll={false} style={styles.center}>
        <Text style={styles.title}>No subscriptions yet</Text>
        <Text style={styles.muted}>Add your first plan to see savings insights.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={styles.title}>Overview</Text>
      <Text style={styles.subtitle}>Track cash flow across all recurring plans.</Text>

      <View style={styles.grid}>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Monthly cost</Text>
          <Text style={styles.metricValue}>{formatCurrency(monthlyTotal)}</Text>
          <Badge label="Live" tone="success" />
        </Card>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Yearly run rate</Text>
          <Text style={styles.metricValue}>{formatCurrency(yearlyTotal)}</Text>
          <Badge label="Projected" tone="warning" />
        </Card>
      </View>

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
              <Text style={styles.rowMeta}>{new Date(trial.trialEnds ?? '').toDateString()}</Text>
            </View>
          ))
        )}
      </Card>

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
  rowTitle: {
    fontSize: typography.fontSizes.md,
    color: colors.ink
  },
  rowMeta: {
    fontSize: typography.fontSizes.sm,
    color: colors.muted
  }
});
