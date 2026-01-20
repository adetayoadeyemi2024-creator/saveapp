import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  cancelAllReminders,
  cancelForSubscription,
  loadNotificationSettings,
  rescheduleAllReminders
} from './notifications';
import { calculateCancelledSavings, getTodayDateString } from './savings';
import { addSavingsEvent, getMonthlyEquivalent } from './savingsHistory';

export type BillingCycle = 'monthly' | 'yearly';

export type Subscription = {
  id: string;
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  nextRenewal: string;
  isTrial: boolean;
  trialEnds?: string;
  notes?: string;
  paused: boolean;
  cancelled: boolean;
  cancelledAt?: string;
  savedSoFar?: number;
};

export type SubscriptionInput = Omit<Subscription, 'id' | 'paused' | 'cancelled' | 'cancelledAt' | 'savedSoFar'> & {
  paused?: boolean;
  cancelled?: boolean;
  cancelledAt?: string;
  savedSoFar?: number;
};

type SubscriptionsContextValue = {
  subscriptions: Subscription[];
  loading: boolean;
  addSubscription: (data: SubscriptionInput) => string;
  updateSubscription: (id: string, updates: Partial<SubscriptionInput>) => void;
  deleteSubscription: (id: string) => void;
  clearSubscriptions: () => void;
};

const STORAGE_KEY = 'saveapp_subscriptions_v1';

const SubscriptionsContext = createContext<SubscriptionsContextValue | undefined>(undefined);

const generateId = () => `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

const persistSubscriptions = async (list: Subscription[]) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (error) {
    console.warn('Failed to persist subscriptions', error);
  }
};

export function SubscriptionsProvider({ children }: { children: React.ReactNode }) {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as Subscription[];
          const today = getTodayDateString();
          setSubscriptions(
            parsed.map((item) => {
              const next = { paused: false, cancelled: false, savedSoFar: 0, ...item };
              if (next.cancelled && !next.cancelledAt) {
                next.cancelledAt = today;
              }
              return next;
            })
          );
        }
      } catch (error) {
        console.warn('Failed to load subscriptions', error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  useEffect(() => {
    const syncNotifications = async () => {
      if (loading) return;
      const settings = await loadNotificationSettings();
      await rescheduleAllReminders(subscriptions, settings);
    };
    void syncNotifications();
  }, [loading, subscriptions]);

  const addSubscription = useCallback((data: SubscriptionInput) => {
    const today = getTodayDateString();
    const isCancelled = data.cancelled ?? false;
    const id = generateId();
    const subscription: Subscription = {
      ...data,
      paused: data.paused ?? false,
      cancelled: isCancelled,
      cancelledAt: isCancelled ? data.cancelledAt ?? today : undefined,
      savedSoFar: data.savedSoFar ?? 0,
      id
    };
    setSubscriptions((prev) => {
      const next = [subscription, ...prev];
      persistSubscriptions(next);
      return next;
    });
    return id;
  }, []);

  const updateSubscription = useCallback((id: string, updates: Partial<SubscriptionInput>) => {
    setSubscriptions((prev) => {
      const today = getTodayDateString();
      const next = prev.map((item) => {
        if (item.id !== id) return item;
        const nextItem: Subscription = { ...item, ...updates };
        const nextMonthlyEquivalent = getMonthlyEquivalent(nextItem.amount, nextItem.billingCycle);
        if (updates.cancelled === true && !item.cancelled) {
          void addSavingsEvent({
            type: 'cancelled',
            subscriptionId: item.id,
            nameSnapshot: nextItem.name,
            monthlyEquivalentSnapshot: nextMonthlyEquivalent,
            at: new Date().toISOString()
          });
        }
        if (updates.paused === true && !item.paused) {
          void addSavingsEvent({
            type: 'paused',
            subscriptionId: item.id,
            nameSnapshot: nextItem.name,
            monthlyEquivalentSnapshot: nextMonthlyEquivalent,
            at: new Date().toISOString()
          });
        }
        if (updates.paused === false && item.paused) {
          void addSavingsEvent({
            type: 'resumed',
            subscriptionId: item.id,
            nameSnapshot: nextItem.name,
            monthlyEquivalentSnapshot: nextMonthlyEquivalent,
            at: new Date().toISOString()
          });
        }
        if (updates.cancelled === true) {
          if (!item.cancelledAt && !updates.cancelledAt) {
            nextItem.cancelledAt = today;
          }
          if (nextItem.savedSoFar === undefined) {
            nextItem.savedSoFar = item.savedSoFar ?? 0;
          }
        }
        if (updates.cancelled === false && item.cancelled) {
          const additionalSavings = calculateCancelledSavings(item, today);
          nextItem.savedSoFar = (item.savedSoFar ?? 0) + additionalSavings;
          nextItem.cancelledAt = undefined;
        }
        return nextItem;
      });
      persistSubscriptions(next);
      return next;
    });
  }, []);

  const deleteSubscription = useCallback((id: string) => {
    setSubscriptions((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistSubscriptions(next);
      return next;
    });
    void cancelForSubscription(id);
  }, []);

  const clearSubscriptions = useCallback(() => {
    setSubscriptions([]);
    persistSubscriptions([]);
    void cancelAllReminders();
  }, []);

  const value = useMemo(
    () => ({ subscriptions, loading, addSubscription, updateSubscription, deleteSubscription, clearSubscriptions }),
    [subscriptions, loading, addSubscription, updateSubscription, deleteSubscription, clearSubscriptions]
  );

  return <SubscriptionsContext.Provider value={value}>{children}</SubscriptionsContext.Provider>;
}

export function useSubscriptions() {
  const context = useContext(SubscriptionsContext);
  if (!context) {
    throw new Error('useSubscriptions must be used within SubscriptionsProvider');
  }
  return context;
}
