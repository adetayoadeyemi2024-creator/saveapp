import type { BillingCycle, Subscription } from './subscriptions';
import { effectiveMonthlyCost } from './money';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const toUtcDate = (value: string) => {
  if (!DATE_PATTERN.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

const toUtcDateString = (date: Date) => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getTodayDateString = () => toUtcDateString(new Date());

export const getEffectiveMonthlyCost = (amount: number, billingCycle: BillingCycle) =>
  effectiveMonthlyCost(amount, billingCycle);

export const getFullMonthsBetween = (startValue: string, endDate: Date = new Date()) => {
  const start = toUtcDate(startValue);
  if (!start) return 1;
  const end = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate()));
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
  if (end.getUTCDate() < start.getUTCDate()) {
    months -= 1;
  }
  return Math.max(1, months);
};

export const monthsSavedSince = (startValue: string, endDate: Date = new Date()) =>
  getFullMonthsBetween(startValue, endDate);

export const savedSoFar = (subscription: Subscription, endDate: Date = new Date()) => {
  if (!subscription.cancelled || !subscription.cancelledAt) return 0;
  const monthlyCost = effectiveMonthlyCost(subscription);
  const monthsSaved = monthsSavedSince(subscription.cancelledAt, endDate);
  return Math.round(monthlyCost * monthsSaved);
};

export const lifetimeSavings = (subscriptions: Subscription[], endDate: Date = new Date()) => {
  const total = subscriptions.reduce((sum, item) => sum + savedSoFar(item, endDate), 0);
  return Math.round(total);
};

export const calculateCancelledSavings = (subscription: Subscription, endDate: Date | string = new Date()) => {
  const monthlyCost = effectiveMonthlyCost(subscription);
  const end = typeof endDate === 'string' ? toUtcDate(endDate) ?? new Date() : endDate;
  const cancelledAt = subscription.cancelledAt ?? toUtcDateString(end);
  const monthsSaved = monthsSavedSince(cancelledAt, end);
  return monthlyCost * monthsSaved;
};

export const calculateSubscriptionSavingsSoFar = (subscription: Subscription, endDate: Date = new Date()) =>
  savedSoFar(subscription, endDate);

export const calculateLifetimeSavings = (subscriptions: Subscription[], endDate: Date = new Date()) =>
  lifetimeSavings(subscriptions, endDate);
