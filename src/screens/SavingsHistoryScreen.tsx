import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Screen } from '../components';
import { formatCurrency } from '../lib/money';
import { groupEventsByMonth, loadSavingsEvents, SavingsEvent } from '../lib/savingsHistory';
import { colors, spacing, typography } from '../theme';

const formatEventDate = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Date unavailable';
  return parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

const eventLabels: Record<SavingsEvent['type'], string> = {
  cancelled: 'Cancelled',
  paused: 'Paused',
  resumed: 'Resumed',
  created: 'Created',
  edited: 'Edited',
  imported: 'Imported'
};

export function SavingsHistoryScreen() {
  const [events, setEvents] = useState<SavingsEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const load = async () => {
        const stored = await loadSavingsEvents();
        if (active) {
          setEvents(stored);
          setLoading(false);
        }
      };
      setLoading(true);
      void load();
      return () => {
        active = false;
      };
    }, [])
  );

  const grouped = useMemo(() => groupEventsByMonth(events), [events]);

  if (loading) {
    return (
      <Screen scroll={false} style={styles.center}>
        <Text style={styles.muted}>Loading savings history...</Text>
      </Screen>
    );
  }

  return (
    <Screen contentContainerStyle={{ paddingBottom: 140 }}>
      <Text style={styles.title}>Savings history</Text>
      <Text style={styles.subtitle}>Track every subscription change over time.</Text>

      {grouped.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No savings history yet.</Text>
          <Text style={styles.muted}>Cancel a subscription to start tracking savings.</Text>
        </Card>
      ) : (
        grouped.map((group) => (
          <View key={group.title} style={styles.group}>
            <Text style={styles.groupTitle}>{group.title}</Text>
            {group.items.map((event) => {
              const label = eventLabels[event.type];
              return (
                <Card key={event.id} style={styles.eventCard}>
                  <Text style={styles.eventName}>{event.nameSnapshot}</Text>
                  <Text style={styles.eventMeta}>
                    {label} · {formatEventDate(event.at)}
                  </Text>
                  {event.type === 'cancelled' ? (
                    <Text style={styles.eventSavings}>
                      +{formatCurrency(event.monthlyEquivalentSnapshot)} / mo equivalent
                    </Text>
                  ) : null}
                </Card>
              );
            })}
          </View>
        ))
      )}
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
    fontSize: typography.fontSizes.md
  },
  emptyCard: {
    marginTop: spacing.md,
    gap: spacing.sm
  },
  emptyTitle: {
    fontSize: typography.fontSizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  group: {
    marginBottom: spacing.lg,
    gap: spacing.sm
  },
  groupTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  eventCard: {
    gap: spacing.xs
  },
  eventName: {
    fontSize: typography.fontSizes.md,
    color: colors.ink
  },
  eventMeta: {
    fontSize: typography.fontSizes.sm,
    color: colors.muted
  },
  eventSavings: {
    fontSize: typography.fontSizes.sm,
    color: colors.primary
  }
});
