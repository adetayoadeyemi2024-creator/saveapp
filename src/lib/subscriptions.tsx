import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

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
};

export type SubscriptionInput = Omit<Subscription, 'id'>;

type SubscriptionsContextValue = {
  subscriptions: Subscription[];
  loading: boolean;
  addSubscription: (data: SubscriptionInput) => void;
  updateSubscription: (id: string, updates: Partial<SubscriptionInput>) => void;
  deleteSubscription: (id: string) => void;
  clearSubscriptions: () => void;
};

const STORAGE_KEY = 'saveapp_subscriptions_v1';

const SubscriptionsContext = createContext<SubscriptionsContextValue | undefined>(undefined);

const generateId = () => `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

const persistSubscriptions = async (list: Subscription[]) => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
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
          setSubscriptions(parsed);
        }
      } catch (error) {
        console.warn('Failed to load subscriptions', error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const addSubscription = useCallback((data: SubscriptionInput) => {
    setSubscriptions((prev) => {
      const next = [{ ...data, id: generateId() }, ...prev];
      persistSubscriptions(next);
      return next;
    });
  }, []);

  const updateSubscription = useCallback((id: string, updates: Partial<SubscriptionInput>) => {
    setSubscriptions((prev) => {
      const next = prev.map((item) => (item.id === id ? { ...item, ...updates } : item));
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
  }, []);

  const clearSubscriptions = useCallback(() => {
    setSubscriptions([]);
    persistSubscriptions([]);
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
