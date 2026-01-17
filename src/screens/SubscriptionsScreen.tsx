import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Card, Input, Screen } from '../components';
import { Subscription, useSubscriptions } from '../lib/subscriptions';
import { colors, spacing, typography } from '../theme';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);

const defaultForm = {
  name: '',
  amount: '',
  billingCycle: 'monthly' as const,
  nextRenewal: '',
  isTrial: false,
  trialEnds: '',
  notes: ''
};

type FormState = typeof defaultForm;

export function SubscriptionsScreen() {
  const { subscriptions, loading, addSubscription, updateSubscription, deleteSubscription } = useSubscriptions();
  const [form, setForm] = useState<FormState>(defaultForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const resetForm = () => {
    setForm(defaultForm);
    setEditingId(null);
  };

  const handleSubmit = () => {
    const amountValue = Number(form.amount);
    if (!form.name.trim() || Number.isNaN(amountValue) || amountValue <= 0) {
      Alert.alert('Missing details', 'Provide a name and a valid amount.');
      return;
    }

    if (!form.nextRenewal) {
      Alert.alert('Missing renewal date', 'Add the next renewal date (YYYY-MM-DD).');
      return;
    }

    if (form.isTrial && !form.trialEnds) {
      Alert.alert('Missing trial end', 'Add the trial end date (YYYY-MM-DD).');
      return;
    }

    const payload = {
      name: form.name.trim(),
      amount: amountValue,
      billingCycle: form.billingCycle,
      nextRenewal: new Date(form.nextRenewal).toISOString(),
      isTrial: form.isTrial,
      trialEnds: form.isTrial ? new Date(form.trialEnds).toISOString() : undefined,
      notes: form.notes.trim() || undefined
    };

    if (editingId) {
      updateSubscription(editingId, payload);
    } else {
      addSubscription(payload);
    }

    resetForm();
  };

  const handleEdit = (item: Subscription) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      amount: item.amount.toString(),
      billingCycle: item.billingCycle,
      nextRenewal: item.nextRenewal.slice(0, 10),
      isTrial: item.isTrial,
      trialEnds: item.trialEnds ? item.trialEnds.slice(0, 10) : '',
      notes: item.notes ?? ''
    });
  };

  const handleDelete = (item: Subscription) => {
    Alert.alert('Remove subscription', `Delete ${item.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteSubscription(item.id) }
    ]);
  };

  return (
    <Screen>
      <Text style={styles.title}>Subscriptions</Text>
      <Text style={styles.subtitle}>Add recurring plans and keep them tidy.</Text>

      <Card style={styles.formCard}>
        <Text style={styles.sectionTitle}>{editingId ? 'Edit subscription' : 'New subscription'}</Text>
        <Input
          label="Name"
          value={form.name}
          onChangeText={(value) => setForm((prev) => ({ ...prev, name: value }))}
          placeholder="Netflix, Figma, Dropbox"
        />
        <Input
          label="Amount"
          value={form.amount}
          onChangeText={(value) => setForm((prev) => ({ ...prev, amount: value }))}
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
          onChangeText={(value) => setForm((prev) => ({ ...prev, nextRenewal: value }))}
          placeholder="2024-07-01"
          autoCapitalize="none"
        />
        <View style={styles.rowButtons}>
          <Button
            label="Trial"
            variant={form.isTrial ? 'secondary' : 'ghost'}
            onPress={() => setForm((prev) => ({ ...prev, isTrial: !prev.isTrial }))}
            style={styles.inlineButton}
          />
          <Badge label={form.isTrial ? 'Trial active' : 'No trial'} tone={form.isTrial ? 'warning' : 'neutral'} />
        </View>
        {form.isTrial ? (
          <Input
            label="Trial ends (YYYY-MM-DD)"
            value={form.trialEnds}
            onChangeText={(value) => setForm((prev) => ({ ...prev, trialEnds: value }))}
            placeholder="2024-06-21"
            autoCapitalize="none"
          />
        ) : null}
        <Input
          label="Notes"
          value={form.notes}
          onChangeText={(value) => setForm((prev) => ({ ...prev, notes: value }))}
          placeholder="Include team size or discounts"
        />
        <View style={styles.rowButtons}>
          <Button label={editingId ? 'Save changes' : 'Add subscription'} onPress={handleSubmit} />
          {editingId ? (
            <Button label="Cancel" variant="ghost" onPress={resetForm} />
          ) : null}
        </View>
      </Card>

      <Text style={styles.sectionTitle}>Active subscriptions</Text>
      {loading ? (
        <Text style={styles.muted}>Syncing your subscriptions...</Text>
      ) : subscriptions.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nothing here yet</Text>
          <Text style={styles.muted}>Add a subscription to start tracking renewals.</Text>
        </Card>
      ) : (
        subscriptions.map((item) => (
          <Card key={item.id} style={styles.subscriptionCard}>
            <View style={styles.subscriptionHeader}>
              <View>
                <Text style={styles.subscriptionName}>{item.name}</Text>
                <Text style={styles.subscriptionMeta}>
                  {formatCurrency(item.amount)} / {item.billingCycle}
                </Text>
              </View>
              {item.isTrial ? <Badge label="Trial" tone="warning" /> : <Badge label="Active" tone="success" />}
            </View>
            <Text style={styles.subscriptionMeta}>Renews {new Date(item.nextRenewal).toDateString()}</Text>
            {item.notes ? <Text style={styles.notes}>{item.notes}</Text> : null}
            <View style={styles.rowButtons}>
              <Button label="Edit" variant="secondary" onPress={() => handleEdit(item)} />
              <Button label="Delete" variant="danger" onPress={() => handleDelete(item)} />
            </View>
          </Card>
        ))
      )}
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
  muted: {
    color: colors.muted,
    fontSize: typography.fontSizes.md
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
  subscriptionCard: {
    marginBottom: spacing.md,
    gap: spacing.xs
  },
  subscriptionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  subscriptionName: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  subscriptionMeta: {
    fontSize: typography.fontSizes.sm,
    color: colors.muted
  },
  notes: {
    color: colors.ink,
    fontSize: typography.fontSizes.sm
  }
});
