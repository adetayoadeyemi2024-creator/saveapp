import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { formatCurrency } from './money';
import { Subscription } from './subscriptions';

const SETTINGS_KEY = 'saveapp_notification_settings_v1';
const IDS_KEY = 'saveapp_notification_ids_v1';
const PERMISSION_KEY = 'saveapp_notification_permission_v1';

export type NotificationSettings = {
  remindersEnabled: boolean;
  reminderDaysBefore: 7 | 3 | 1;
};

export const defaultNotificationSettings: NotificationSettings = {
  remindersEnabled: true,
  reminderDaysBefore: 7
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false
  })
});

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const parseDateString = (value?: string) => {
  if (!value || !DATE_PATTERN.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 9, 0, 0, 0);
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

const addDays = (date: Date, offset: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, date.getHours(), date.getMinutes(), 0, 0);

const getNotificationIdMap = async () => {
  const stored = await AsyncStorage.getItem(IDS_KEY);
  if (!stored) return {} as Record<string, string[]>;
  return JSON.parse(stored) as Record<string, string[]>;
};

const setNotificationIdMap = async (map: Record<string, string[]>) => {
  await AsyncStorage.setItem(IDS_KEY, JSON.stringify(map));
};

export const loadNotificationSettings = async () => {
  try {
    const stored = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!stored) return defaultNotificationSettings;
    const parsed = JSON.parse(stored) as Partial<NotificationSettings> & {
      enabled?: boolean;
      remind7Days?: boolean;
      remind3Days?: boolean;
      remind1Day?: boolean;
      reminderDaysBefore?: number;
    };
    const reminderDaysBefore =
      parsed.reminderDaysBefore === 7 || parsed.reminderDaysBefore === 3 || parsed.reminderDaysBefore === 1
        ? parsed.reminderDaysBefore
        : parsed.remind7Days
          ? 7
          : parsed.remind3Days
            ? 3
            : parsed.remind1Day
              ? 1
              : defaultNotificationSettings.reminderDaysBefore;
    const remindersEnabled =
      typeof parsed.remindersEnabled === 'boolean'
        ? parsed.remindersEnabled
        : typeof parsed.enabled === 'boolean'
          ? parsed.enabled
          : defaultNotificationSettings.remindersEnabled;
    return { remindersEnabled, reminderDaysBefore };
  } catch (error) {
    console.warn('Failed to load notification settings', error);
    return defaultNotificationSettings;
  }
};

export const saveNotificationSettings = async (settings: NotificationSettings) => {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('Failed to save notification settings', error);
  }
};

export const ensureNotificationPermission = async () => {
  try {
    const permissions = await Notifications.getPermissionsAsync();
    if (permissions.granted) return true;
    const requestedFlag = await AsyncStorage.getItem(PERMISSION_KEY);
    if (requestedFlag) return false;
    const requested = await Notifications.requestPermissionsAsync();
    await AsyncStorage.setItem(PERMISSION_KEY, 'true');
    return requested.granted;
  } catch (error) {
    console.warn('Failed to ensure notification permission', error);
    return false;
  }
};

export const cancelForSubscription = async (subscriptionId: string) => {
  try {
    const map = await getNotificationIdMap();
    const ids = map[subscriptionId] ?? [];
    await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
    const { [subscriptionId]: _removed, ...rest } = map;
    await setNotificationIdMap(rest);
  } catch (error) {
    console.warn('Failed to cancel reminders for subscription', error);
  }
};

const hasNotificationPermission = async () => {
  try {
    const permissions = await Notifications.getPermissionsAsync();
    return permissions.granted;
  } catch (error) {
    console.warn('Failed to check notification permission', error);
    return false;
  }
};

export const scheduleForSubscription = async (subscription: Subscription, settings: NotificationSettings) => {
  try {
  if (!settings.remindersEnabled) {
    await cancelForSubscription(subscription.id);
    return [];
  }

  if (subscription.paused || subscription.cancelled) {
    await cancelForSubscription(subscription.id);
    return [];
  }

  const targetDate = subscription.isTrial
    ? parseDateString(subscription.trialEnds)
    : parseDateString(subscription.nextRenewal);
  if (!targetDate) {
    await cancelForSubscription(subscription.id);
    return [];
  }

  const permissionGranted = await hasNotificationPermission();
  if (!permissionGranted) {
    await cancelForSubscription(subscription.id);
    return [];
  }

  await cancelForSubscription(subscription.id);

  const offsets = [settings.reminderDaysBefore];
  if (settings.reminderDaysBefore > 1) offsets.push(1);

  const now = Date.now();
  const title = subscription.isTrial ? 'Trial ending' : 'Renewal upcoming';
  const body = subscription.isTrial
    ? `${subscription.name} trial is ending soon. Upcoming charge: ${formatCurrency(subscription.amount)} / ${subscription.billingCycle}.`
    : `${subscription.name} renews soon. ${formatCurrency(subscription.amount)} / ${subscription.billingCycle}.`;

  const scheduledIds = await Promise.all(
    offsets.map(async (offset) => {
      const triggerDate = addDays(targetDate, -offset);
      if (triggerDate.getTime() <= now) return null;
      return Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: { subscriptionId: subscription.id, offset }
        },
        trigger: triggerDate
      });
    })
  );

  const ids = scheduledIds.filter((id): id is string => Boolean(id));
  const map = await getNotificationIdMap();
  await setNotificationIdMap({ ...map, [subscription.id]: ids });
  return ids;
  } catch (error) {
    console.warn('Failed to schedule reminder', error);
    return [];
  }
};

export const scheduleAllReminders = async (subscriptions: Subscription[], settings: NotificationSettings) => {
  try {
    if (!settings.remindersEnabled) return;
    const granted = await ensureNotificationPermission();
    if (!granted) return;
    await Promise.all(subscriptions.map((subscription) => scheduleForSubscription(subscription, settings)));
  } catch (error) {
    console.warn('Failed to schedule reminders', error);
  }
};

export const cancelAllReminders = async () => {
  try {
    const map = await getNotificationIdMap();
    const ids = Object.values(map).flat();
    await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
    await setNotificationIdMap({});
  } catch (error) {
    console.warn('Failed to cancel reminders', error);
  }
};

export const rescheduleAllReminders = async (subscriptions: Subscription[], settings: NotificationSettings) => {
  try {
    await cancelAllReminders();
    await scheduleAllReminders(subscriptions, settings);
  } catch (error) {
    console.warn('Failed to reschedule reminders', error);
  }
};

export const scheduleTestNotification = async () => {
  try {
    const granted = await ensureNotificationPermission();
    if (!granted) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Test notification',
        body: 'This is a test reminder from Saveapp.'
      },
      trigger: { seconds: 2 }
    });

    return true;
  } catch (error) {
    console.warn('Failed to schedule test notification', error);
    return false;
  }
};
