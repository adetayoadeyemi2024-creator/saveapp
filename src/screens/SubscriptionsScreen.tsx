import React, { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, Button, Card, Input, Screen, SubscriptionListItem } from '../components';
import { Subscription, useSubscriptions } from '../lib/subscriptions';
import { addSavingsEvent, getMonthlyEquivalent } from '../lib/savingsHistory';
import { colors, spacing, typography } from '../theme';
import type { RootStackParamList, RootTabParamList } from '../../App';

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

const quickAddTemplates = [
  { label: 'Netflix', amount: 15.99 },
  { label: 'Spotify', amount: 9.99 },
  { label: 'iCloud', amount: 2.99 },
  { label: 'Amazon Prime', amount: 8.99 },
  { label: 'YouTube Premium', amount: 13.99 },
  { label: 'Disney+', amount: 7.99 },
  { label: 'Apple One', amount: 19.95 },
  { label: 'ChatGPT', amount: 19.99 }
];

const formatDateInput = (date: Date) => date.toISOString().slice(0, 10);

const getDatePlusDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return formatDateInput(date);
};

export function SubscriptionsScreen() {
  const { subscriptions, loading, addSubscription, updateSubscription, deleteSubscription } = useSubscriptions();
  const [form, setForm] = useState<FormState>(defaultForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const amountInputRef = useRef<TextInput>(null);
  const amountInputY = useRef<number | null>(null);
  const formCardY = useRef<number | null>(null);
  const rowLayouts = useRef<Record<string, number>>({});
  const navigation = useNavigation<
    CompositeNavigationProp<
      BottomTabNavigationProp<RootTabParamList, 'Subscriptions'>,
      NativeStackNavigationProp<RootStackParamList>
    >
  >();
  const route = useRoute<RouteProp<RootTabParamList, 'Subscriptions'>>();
  const focusId = route.params?.focusId;
  const allCancelled = subscriptions.length > 0 && subscriptions.every((item) => item.cancelled);
  const allPaused =
    subscriptions.length > 0 && subscriptions.every((item) => !item.cancelled && item.paused);

  const resetForm = () => {
    setForm(defaultForm);
    setEditingId(null);
  };

  const focusAmountInput = () => {
    if (typeof amountInputY.current === 'number' && typeof formCardY.current === 'number') {
      const targetY = formCardY.current + amountInputY.current;
      scrollRef.current?.scrollTo({ y: Math.max(targetY - spacing.md, 0), animated: true });
    }
    setTimeout(() => amountInputRef.current?.focus(), 200);
  };

  const handleQuickAdd = (template: (typeof quickAddTemplates)[number]) => {
    setEditingId(null);
    setForm({
      name: template.label,
      amount: template.amount.toString(),
      billingCycle: 'monthly',
      nextRenewal: getDatePlusDays(30),
      isTrial: false,
      trialEnds: '',
      notes: ''
    });
    focusAmountInput();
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
      void addSavingsEvent({
        type: 'edited',
        subscriptionId: editingId,
        nameSnapshot: payload.name,
        monthlyEquivalentSnapshot: getMonthlyEquivalent(payload.amount, payload.billingCycle),
        at: new Date().toISOString()
      });
    } else {
      const newId = addSubscription(payload);
      void addSavingsEvent({
        type: 'created',
        subscriptionId: newId,
        nameSnapshot: payload.name,
        monthlyEquivalentSnapshot: getMonthlyEquivalent(payload.amount, payload.billingCycle),
        at: new Date().toISOString()
      });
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
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteSubscription(item.id);
        }
      }
    ]);
  };

  useEffect(() => {
    if (!focusId) return;

    setHighlightedId(focusId);
    navigation.setParams({ focusId: undefined });

    const scrollToTarget = () => {
      const targetY = rowLayouts.current[focusId];
      if (typeof targetY === 'number') {
        scrollRef.current?.scrollTo({ y: Math.max(targetY - spacing.md, 0), animated: true });
        return true;
      }
      return false;
    };

    const initialScrolled = scrollToTarget();
    const retryTimer = initialScrolled ? null : setTimeout(scrollToTarget, 200);
    const highlightTimer = setTimeout(() => setHighlightedId(null), 2200);

    return () => {
      if (retryTimer) clearTimeout(retryTimer);
      clearTimeout(highlightTimer);
    };
  }, [focusId, navigation]);

  return (
    <Screen scrollRef={scrollRef} contentContainerStyle={{ paddingBottom: 140 }}>
      <Text style={styles.title}>Subscriptions</Text>
      <Text style={styles.subtitle}>Add recurring plans and keep them tidy.</Text>

      <Card style={styles.quickAddCard}>
        <View style={styles.quickAddHeader}>
          <Text style={styles.sectionTitle}>Quick add</Text>
          <View style={styles.quickAddActions}>
            <Button label="Import CSV" variant="secondary" onPress={() => navigation.navigate('PasteCsvImport')} />
            <Button label="Paste receipt" variant="ghost" onPress={() => navigation.navigate('PasteReceipt')} />
          </View>
        </View>
        <View style={styles.quickAddRow}>
          {quickAddTemplates.map((template) => (
            <Button
              key={template.label}
              label={template.label}
              variant="ghost"
              style={styles.quickAddButton}
              onPress={() => handleQuickAdd(template)}
            />
          ))}
        </View>
      </Card>

      <Card
        style={styles.formCard}
        onLayout={(event) => {
          formCardY.current = event.nativeEvent.layout.y;
        }}
      >
        <Text style={styles.sectionTitle}>{editingId ? 'Edit subscription' : 'New subscription'}</Text>
        <Input
          label="Name"
          value={form.name}
          onChangeText={(value) => setForm((prev) => ({ ...prev, name: value }))}
          placeholder="Netflix, Figma, Dropbox"
        />
        <View
          onLayout={(event) => {
            amountInputY.current = event.nativeEvent.layout.y;
          }}
        >
          <Input
            ref={amountInputRef}
            label="Amount"
            value={form.amount}
            onChangeText={(value) => setForm((prev) => ({ ...prev, amount: value }))}
            keyboardType="decimal-pad"
            placeholder="19.99"
          />
        </View>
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
          <Text style={styles.emptyTitle}>No subscriptions yet</Text>
          <Text style={styles.muted}>Import a CSV to detect your recurring plans.</Text>
          <Button label="Import subscriptions" onPress={() => navigation.navigate('PasteCsvImport')} />
        </Card>
      ) : allCancelled ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>All subscriptions are cancelled</Text>
          <Text style={styles.muted}>Restore one to start tracking again.</Text>
        </Card>
      ) : allPaused ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>All subscriptions are paused</Text>
          <Text style={styles.muted}>Resume a subscription to see it here.</Text>
        </Card>
      ) : (
        subscriptions.map((item) => (
          <SubscriptionListItem
            key={item.id}
            item={item}
            highlighted={highlightedId === item.id}
            onLayout={(event) => {
              rowLayouts.current[item.id] = event.nativeEvent.layout.y;
            }}
            onPress={(id) => navigation.navigate('SubscriptionDetails', { id })}
            onDelete={(id) => {
              const target = subscriptions.find((sub) => sub.id === id);
              if (target) handleDelete(target);
            }}
            footer={<Button label="Edit" variant="secondary" onPress={() => handleEdit(item)} />}
          />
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
  quickAddCard: {
    marginBottom: spacing.lg,
    gap: spacing.sm
  },
  quickAddHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  quickAddActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap'
  },
  quickAddRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  quickAddButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md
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
  }
});
