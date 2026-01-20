import type { BillingCycle, Subscription } from './subscriptions';

export const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(value);

export const effectiveMonthlyCost = (
  input: Pick<Subscription, 'amount' | 'billingCycle'> | number,
  billingCycle?: BillingCycle
) => {
  const amount = typeof input === 'number' ? input : input.amount;
  const cycle = typeof input === 'number' ? billingCycle : input.billingCycle;
  return cycle === 'yearly' ? amount / 12 : amount;
};

export const sumByBillingCycle = (subscriptions: Subscription[], cycle: BillingCycle) =>
  subscriptions.filter((item) => item.billingCycle === cycle).reduce((sum, item) => sum + item.amount, 0);

export const sumEffectiveMonthly = (subscriptions: Array<Pick<Subscription, 'amount' | 'billingCycle'>>) =>
  subscriptions.reduce((sum, item) => sum + effectiveMonthlyCost(item), 0);
