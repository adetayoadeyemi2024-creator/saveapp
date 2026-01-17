import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge, Card, Screen } from '../components';
import { useSubscriptions } from '../lib/subscriptions';
import { colors, spacing, typography } from '../theme';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);

export function InsightsScreen() {
  const { subscriptions, loading } = useSubscriptions();

  const metrics = useMemo(() => {
    const monthlyValue = subscriptions.reduce((sum, item) => {
      return sum + (item.billingCycle === 'monthly' ? item.amount : item.amount / 12);
    }, 0);
    const avgMonthly = subscriptions.length ? monthlyValue / subscriptions.length : 0;
    const top = [...subscriptions].sort((a, b) => b.amount - a.amount).slice(0, 3);
    const yearlyCount = subscriptions.filter((item) => item.billingCycle === 'yearly').length;

    return { monthlyValue, avgMonthly, top, yearlyCount };
  }, [subscriptions]);

  if (loading) {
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
        <Text style={styles.sectionTitle}>Top subscriptions</Text>
        {metrics.top.length === 0 ? (
          <Text style={styles.muted}>No data yet.</Text>
        ) : (
          metrics.top.map((item) => (
            <View key={item.id} style={styles.row}>
              <Text style={styles.rowTitle}>{item.name}</Text>
              <Text style={styles.rowMeta}>{formatCurrency(item.amount)}</Text>
            </View>
          ))
        )}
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
