import React, { useMemo } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { Badge, Button, Card, Screen } from '../components';
import { effectiveMonthlyCost, formatCurrency } from '../lib/money';
import { Subscription, useSubscriptions } from '../lib/subscriptions';
import { colors, spacing, typography } from '../theme';
import type { RootStackParamList } from '../../App';

type UpcomingRouteProp = RouteProp<RootStackParamList, 'Upcoming'>;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const parseDate = (value?: string) => {
  if (!value) return null;
  const direct = new Date(value);
  if (!Number.isNaN(direct.getTime())) return direct;
  if (DATE_PATTERN.test(value)) {
    const parsed = new Date(`${value}T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
};

const isWithinDays = (dateValue: string | undefined, days: number) => {
  const target = parseDate(dateValue);
  if (!target) return false;
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  return diff >= 0 && diff <= days * 24 * 60 * 60 * 1000;
};

const formatDate = (value?: string) => {
  const parsed = parseDate(value);
  if (!parsed) return 'Date unavailable';
  return parsed.toDateString();
};

const getStatus = (subscription: Subscription) => {
  if (subscription.cancelled) return { label: 'Cancelled', tone: 'neutral' as const };
  if (subscription.paused) return { label: 'Paused', tone: 'neutral' as const };
  return { label: 'Active', tone: 'success' as const };
};

export function UpcomingScreen() {
  const route = useRoute<UpcomingRouteProp>();
  const { subscriptions, updateSubscription } = useSubscriptions();
  const mode = route.params.mode;
  const title = mode === 'trials' ? 'Trials ending soon' : 'Renewals in next 7 days';
  const emptyText =
    mode === 'trials' ? 'No trials ending in the next week.' : 'No renewals in the next week.';

  const filtered = useMemo(() => {
    const active = subscriptions.filter((item) => !item.paused && !item.cancelled);
    if (mode === 'trials') {
      return active
        .filter((item) => item.isTrial && isWithinDays(item.trialEnds, 7))
        .sort((a, b) => (parseDate(a.trialEnds)?.getTime() ?? 0) - (parseDate(b.trialEnds)?.getTime() ?? 0));
    }
    return active
      .filter((item) => !item.isTrial && isWithinDays(item.nextRenewal, 7))
      .sort((a, b) => (parseDate(a.nextRenewal)?.getTime() ?? 0) - (parseDate(b.nextRenewal)?.getTime() ?? 0));
  }, [mode, subscriptions]);

  const handleCancel = (subscription: Subscription) => {
    Alert.alert('Cancel subscription?', `Cancel ${subscription.name}?`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel',
        style: 'destructive',
        onPress: () => {
          updateSubscription(subscription.id, { cancelled: true });
          Alert.alert('Cancelled', `${subscription.name} has been cancelled.`);
        }
      }
    ]);
  };

  return (
    <Screen>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>Review upcoming dates and take action.</Text>

      <Card style={styles.sectionCard}>
        {filtered.length === 0 ? (
          <Text style={styles.muted}>{emptyText}</Text>
        ) : (
          filtered.map((item) => {
            const status = getStatus(item);
            const dateLabel = mode === 'trials' ? 'Trial ends' : 'Renews';
            const dateValue = mode === 'trials' ? item.trialEnds : item.nextRenewal;
            const isActive = !item.paused && !item.cancelled;
            return (
              <View key={item.id} style={styles.row}>
                <View style={styles.rowHeader}>
                  <Text style={styles.rowTitle}>{item.name}</Text>
                  <Badge label={status.label} tone={status.tone} />
                </View>
                <Text style={styles.rowMeta}>{formatCurrency(effectiveMonthlyCost(item))} / mo</Text>
                <Text style={styles.rowMeta}>
                  {dateLabel}: {formatDate(dateValue)}
                </Text>
                <View style={styles.actions}>
                  {item.paused ? (
                    <Button
                      label="Resume"
                      variant="secondary"
                      onPress={() => {
                        updateSubscription(item.id, { paused: false });
                        Alert.alert('Resumed', `${item.name} is active again.`);
                      }}
                    />
                  ) : null}
                  {isActive ? (
                    <>
                      <Button
                        label="Pause"
                        variant="ghost"
                        onPress={() => {
                          updateSubscription(item.id, { paused: true });
                          Alert.alert('Paused', `${item.name} has been paused.`);
                        }}
                      />
                      <Button label="Cancel" variant="danger" onPress={() => handleCancel(item)} />
                    </>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </Card>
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
  sectionCard: {
    marginBottom: spacing.lg,
    gap: spacing.sm
  },
  muted: {
    color: colors.muted,
    fontSize: typography.fontSizes.md
  },
  row: {
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.xs
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm
  },
  rowTitle: {
    fontSize: typography.fontSizes.md,
    color: colors.ink
  },
  rowMeta: {
    fontSize: typography.fontSizes.sm,
    color: colors.muted
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap'
  }
});
