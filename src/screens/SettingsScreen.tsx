import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Badge, Button, Card, Screen } from '../components';
import {
  cancelAllReminders,
  defaultNotificationSettings,
  ensureNotificationPermission,
  loadNotificationSettings,
  NotificationSettings,
  rescheduleAllReminders,
  saveNotificationSettings,
} from '../lib/notifications';
import { useSubscriptions } from '../lib/subscriptions';
import { colors, spacing, typography } from '../theme';

export function SettingsScreen() {
  const { subscriptions, clearSubscriptions } = useSubscriptions();
  const [settings, setSettings] = useState<NotificationSettings>(
    defaultNotificationSettings
  );
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<
    'granted' | 'denied' | 'provisional'
  >('denied');
  const [nextReminder, setNextReminder] = useState<Date | null>(null);

  const handleClear = () => {
    Alert.alert('Clear data', 'Remove all subscriptions from this device?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearSubscriptions },
    ]);
  };

  useEffect(() => {
    const loadSettings = async () => {
      const stored = await loadNotificationSettings();
      setSettings(stored);
      setSettingsLoaded(true);
    };
    void loadSettings();
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;

    const syncNotifications = async () => {
      await saveNotificationSettings(settings);

      if (!settings.remindersEnabled) {
        await cancelAllReminders();
        await refreshNextReminder();
        return;
      }

      await rescheduleAllReminders(subscriptions, settings);
      await refreshNextReminder();
    };

    void syncNotifications();
  }, [settings, settingsLoaded, subscriptions]);

  useEffect(() => {
    if (!settingsLoaded || !settings.remindersEnabled) return;
    void ensureNotificationPermission();
  }, [settingsLoaded, settings.remindersEnabled]);

  useEffect(() => {
    const loadPermissionStatus = async () => {
      const current = await Notifications.getPermissionsAsync();
      let statusLabel: 'granted' | 'denied' | 'provisional' = 'denied';
      if (current.status === 'granted') {
        statusLabel =
          Platform.OS === 'ios' &&
          current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
            ? 'provisional'
            : 'granted';
      }
      setPermissionStatus(statusLabel);
    };

    void loadPermissionStatus();
  }, [settingsLoaded, settings.remindersEnabled]);

  const refreshNextReminder = async () => {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const next = scheduled.reduce<Date | null>((closest, item) => {
      const trigger = item.trigger;
      if (!trigger || typeof trigger !== 'object') return closest;
      let triggerDate: Date | null = null;
      if ('date' in trigger && trigger.date) {
        triggerDate = new Date(trigger.date);
      } else if ('seconds' in trigger && typeof trigger.seconds === 'number') {
        triggerDate = new Date(Date.now() + trigger.seconds * 1000);
      }
      if (!triggerDate || Number.isNaN(triggerDate.getTime())) return closest;
      if (!closest || triggerDate.getTime() < closest.getTime()) {
        return triggerDate;
      }
      return closest;
    }, null);
    setNextReminder(next);
  };

  useEffect(() => {
    if (!settingsLoaded) return;
    void refreshNextReminder();
  }, [settingsLoaded, settings.remindersEnabled, subscriptions]);

  const updateSettings = async (next: NotificationSettings) => {
    if (next.remindersEnabled && !settings.remindersEnabled) {
      const granted = await ensureNotificationPermission();
      if (!granted) {
        Alert.alert(
          'Notifications disabled',
          'Enable notifications in settings to receive reminders.'
        );
        return;
      }
    }
    setSettings(next);
  };

  const handleTestNotification = async () => {
    try {
      const current = await Notifications.getPermissionsAsync();
      let status = current.status;

      if (status !== 'granted') {
        const req = await Notifications.requestPermissionsAsync();
        status = req.status;
      }

      if (status !== 'granted') {
        Alert.alert(
          'Notifications are off',
          'Enable notifications for Expo Go: iPhone Settings → Notifications → Expo Go.'
        );
        return;
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Save',
          body: 'Test notification fired ✅',
          sound: Platform.OS === 'ios' ? 'default' : undefined,
        },
        trigger: {
          type: 'timeInterval',
          seconds: 2,
          repeats: false,
        } as Notifications.NotificationTriggerInput,
      });

      Alert.alert(
        'Scheduled',
        'Lock your phone or background the app to see it.'
      );
    } catch (e: any) {
      Alert.alert('Notification error', e?.message ?? String(e));
    }
  };

  const formattedNextReminder = useMemo(() => {
    if (!nextReminder) return 'None';
    return nextReminder.toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }, [nextReminder]);

  return (
    <Screen>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.subtitle}>Manage local data and app preferences.</Text>

      <Card style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.sectionTitle}>Local storage</Text>
          <Badge label={`${subscriptions.length} saved`} tone="neutral" />
        </View>
        <Text style={styles.muted}>
          Subscriptions are saved locally on this device.
        </Text>
        <Button label="Clear all data" variant="danger" onPress={handleClear} />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Notifications</Text>

        <View style={styles.row}>
          <Text style={styles.muted}>Permission status</Text>
          <Text style={styles.rowValue}>{permissionStatus}</Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.muted}>Next reminder scheduled</Text>
          <Text style={styles.rowValue}>{formattedNextReminder}</Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.muted}>Renewal reminders</Text>
          <Button
            label={settings.remindersEnabled ? 'On' : 'Off'}
            variant={settings.remindersEnabled ? 'primary' : 'ghost'}
            onPress={() =>
              updateSettings({
                ...settings,
                remindersEnabled: !settings.remindersEnabled,
              })
            }
          />
        </View>

        <Text style={styles.muted}>Remind me</Text>

        <View style={styles.rowButtons}>
          <Button
            label="7 days"
            variant={settings.reminderDaysBefore === 7 ? 'secondary' : 'ghost'}
            onPress={() => updateSettings({ ...settings, reminderDaysBefore: 7 })}
            style={styles.inlineButton}
            disabled={!settings.remindersEnabled}
          />
          <Button
            label="3 days"
            variant={settings.reminderDaysBefore === 3 ? 'secondary' : 'ghost'}
            onPress={() => updateSettings({ ...settings, reminderDaysBefore: 3 })}
            style={styles.inlineButton}
            disabled={!settings.remindersEnabled}
          />
          <Button
            label="1 day"
            variant={settings.reminderDaysBefore === 1 ? 'secondary' : 'ghost'}
            onPress={() => updateSettings({ ...settings, reminderDaysBefore: 1 })}
            style={styles.inlineButton}
            disabled={!settings.remindersEnabled}
          />
        </View>

        <Button
          label="Test notification"
          variant="ghost"
          onPress={handleTestNotification}
        />
        <Text style={styles.muted}>Lock your phone or background the app to see it.</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: typography.fontSizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.fontSizes.md,
    color: colors.muted,
    marginBottom: spacing.lg,
  },
  card: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink,
  },
  muted: {
    color: colors.muted,
    fontSize: typography.fontSizes.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  inlineButton: {
    flex: 1,
  },
  rowValue: {
    color: colors.ink,
    fontSize: typography.fontSizes.sm,
  },
});
