import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Card, Screen } from '../components';
import { useSubscriptions } from '../lib/subscriptions';
import { colors, spacing, typography } from '../theme';

export function SettingsScreen() {
  const { subscriptions, clearSubscriptions } = useSubscriptions();

  const handleClear = () => {
    Alert.alert('Clear data', 'Remove all subscriptions from this device?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearSubscriptions }
    ]);
  };

  return (
    <Screen>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.subtitle}>Manage local data and app preferences.</Text>

      <Card style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.sectionTitle}>Local storage</Text>
          <Badge label={`${subscriptions.length} saved`} tone="neutral" />
        </View>
        <Text style={styles.muted}>Subscriptions are saved locally on this device.</Text>
        <Button label="Clear all data" variant="danger" onPress={handleClear} />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Notifications</Text>
        <Text style={styles.muted}>Push alerts are coming soon for renewal reminders.</Text>
        <Button label="Request access" variant="ghost" onPress={() => {}} disabled />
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
  card: {
    marginBottom: spacing.lg,
    gap: spacing.sm
  },
  sectionTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  muted: {
    color: colors.muted,
    fontSize: typography.fontSizes.sm
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  }
});
