import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { CompositeNavigationProp, RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Button, Card, Screen } from '../components';
import { formatCurrency } from '../lib/money';
import { useSubscriptions } from '../lib/subscriptions';
import { colors, spacing, typography } from '../theme';
import type { RootStackParamList, RootTabParamList } from '../../App';

const formatCycleLabel = (cycle: 'monthly' | 'yearly') => (cycle === 'monthly' ? 'Monthly' : 'Yearly');

const formatDate = (value?: string) => {
  if (!value) return 'Not set';
  return new Date(value).toDateString();
};

type DetailsRouteProp = RouteProp<RootStackParamList, 'SubscriptionDetails'>;
type DetailsNavigationProp = CompositeNavigationProp<
  NativeStackNavigationProp<RootStackParamList, 'SubscriptionDetails'>,
  BottomTabNavigationProp<RootTabParamList>
>;

export function SubscriptionDetailsScreen() {
  const { subscriptions, loading, updateSubscription } = useSubscriptions();
  const route = useRoute<DetailsRouteProp>();
  const navigation = useNavigation<DetailsNavigationProp>();
  const subscription = subscriptions.find((item) => item.id === route.params.id);

  if (loading) {
    return (
      <Screen scroll={false} style={styles.center}>
        <Text style={styles.muted}>Loading subscription details...</Text>
      </Screen>
    );
  }

  if (!subscription) {
    return (
      <Screen>
        <Text style={styles.title}>Subscription details</Text>
        <Text style={styles.subtitle}>Review plan information and status.</Text>
        <Card style={styles.sectionCard}>
          <Text style={styles.emptyTitle}>Subscription not found</Text>
          <Text style={styles.muted}>This subscription may have been removed.</Text>
          <View style={styles.actions}>
            <Button label="Back to subscriptions" variant="ghost" onPress={() => navigation.navigate('Subscriptions')} />
          </View>
        </Card>
      </Screen>
    );
  }

  const statusLabel = subscription.cancelled
    ? 'Cancelled'
    : subscription.paused
    ? 'Paused'
    : subscription.isTrial
    ? 'Trial'
    : 'Active';
  const statusTone = subscription.cancelled
    ? 'neutral'
    : subscription.paused
    ? 'neutral'
    : subscription.isTrial
    ? 'warning'
    : 'success';
  const trialStatus = subscription.isTrial
    ? subscription.trialEnds
      ? `Trial ends ${formatDate(subscription.trialEnds)}`
      : 'Trial active'
    : 'No active trial';
  const effectiveMonthly = subscription.billingCycle === 'yearly' ? subscription.amount / 12 : subscription.amount;
  const estimatedYearlySavings = Math.round(effectiveMonthly * 12);

  const handleCancelToggle = () => {
    if (subscription.cancelled) {
      updateSubscription(subscription.id, { cancelled: false });
      return;
    }

    Alert.alert(
      'Cancel subscription?',
      `Estimated yearly savings: ${formatCurrency(estimatedYearlySavings)}.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Cancel subscription',
          style: 'destructive',
          onPress: () => {
            updateSubscription(subscription.id, { cancelled: true });
            Alert.alert('Cancelled', `${subscription.name} has been cancelled.`);
          }
        }
      ]
    );
  };

  return (
    <Screen>
      <Text style={styles.title}>Subscription details</Text>
      <Text style={styles.subtitle}>Review plan information and status.</Text>

      <Card style={styles.sectionCard}>
        <View style={styles.header}>
          <Text style={styles.name}>{subscription.name}</Text>
          <Badge label={statusLabel} tone={statusTone} />
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Amount</Text>
          <Text style={styles.infoValue}>{formatCurrency(subscription.amount)}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Billing cycle</Text>
          <Text style={styles.infoValue}>{formatCycleLabel(subscription.billingCycle)}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Next renewal</Text>
          <Text style={styles.infoValue}>{formatDate(subscription.nextRenewal)}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Trial status</Text>
          <Text style={styles.infoValue}>{trialStatus}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Notes</Text>
          <Text style={styles.infoValue}>{subscription.notes ? subscription.notes : 'No notes added.'}</Text>
        </View>
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Actions</Text>
        <View style={styles.actions}>
          <Button
            label="Edit"
            variant="secondary"
            onPress={() => navigation.navigate('EditSubscription', { subscriptionId: subscription.id })}
          />
          <Button
            label={subscription.paused ? 'Resume' : 'Pause'}
            variant="ghost"
            onPress={() => {
              const nextPaused = !subscription.paused;
              updateSubscription(subscription.id, { paused: nextPaused });
              Alert.alert(
                nextPaused ? 'Paused' : 'Resumed',
                `${subscription.name} is ${nextPaused ? 'paused' : 'active'} now.`
              );
            }}
          />
          <Button label={subscription.cancelled ? 'Restore' : 'Cancel'} variant="danger" onPress={handleCancelToggle} />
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
  sectionCard: {
    marginBottom: spacing.lg,
    gap: spacing.sm
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  name: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  infoRow: {
    gap: spacing.xs
  },
  infoLabel: {
    fontSize: typography.fontSizes.sm,
    color: colors.muted
  },
  infoValue: {
    fontSize: typography.fontSizes.md,
    color: colors.ink
  },
  sectionTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap'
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
