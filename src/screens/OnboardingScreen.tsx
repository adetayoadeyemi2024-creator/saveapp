import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, Card, Screen } from '../components';
import { colors, spacing, typography } from '../theme';
import type { RootStackParamList } from '../../App';

const ONBOARDING_KEY = 'saveapp_has_seen_onboarding';

type StepKey = 'intro' | 'benefits' | 'import';

const steps: Record<StepKey, { title?: string; subtitle?: string; bullets?: string[] }> = {
  intro: {
    title: 'Stop paying for subscriptions you forgot about',
    subtitle: 'Track renewals, trials, and yearly savings so you can cut waste fast.'
  },
  benefits: {
    subtitle: 'Here is what Saveapp will do for you:'
  },
  import: {
    title: 'Import in seconds',
    subtitle: 'Paste a CSV and let Saveapp detect your recurring plans.'
  }
};

const benefitBullets = [
  'Import subscriptions from a CSV',
  'Get reminders before renewals & trials',
  'See how much you could save yearly'
];

export function OnboardingScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [step, setStep] = useState<StepKey>('intro');

  const handleComplete = async (destination: 'import' | 'manual') => {
    await AsyncStorage.setItem(ONBOARDING_KEY, 'true');

    if (destination === 'import') {
      navigation.reset({
        index: 1,
        routes: [{ name: 'Tabs' }, { name: 'PasteCsvImport' }]
      });
      return;
    }

    navigation.reset({
      index: 0,
      routes: [{ name: 'Tabs', params: { screen: 'Subscriptions' } }]
    });
  };

  const current = steps[step];

  return (
    <Screen scroll={false} style={styles.screen}>
      <View style={styles.content}>
        <Card style={styles.card}>
          {current.title ? <Text style={styles.title}>{current.title}</Text> : null}
          {current.subtitle ? <Text style={styles.subtitle}>{current.subtitle}</Text> : null}
          {step === 'benefits' ? (
            <View style={styles.bullets}>
              {benefitBullets.map((item) => (
                <Text key={item} style={styles.bulletText}>{`- ${item}`}</Text>
              ))}
            </View>
          ) : null}
        </Card>
      </View>

      <View style={styles.footer}>
        {step === 'intro' ? (
          <Button label="Continue" onPress={() => setStep('benefits')} />
        ) : step === 'benefits' ? (
          <Button label="Find my subscriptions" onPress={() => setStep('import')} />
        ) : (
          <View style={styles.footerButtons}>
            <Button label="Import subscriptions" onPress={() => handleComplete('import')} />
            <Button label="I'll add them manually" variant="ghost" onPress={() => handleComplete('manual')} />
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    justifyContent: 'space-between'
  },
  content: {
    flex: 1,
    justifyContent: 'center'
  },
  card: {
    gap: spacing.sm
  },
  title: {
    fontSize: typography.fontSizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.ink
  },
  subtitle: {
    fontSize: typography.fontSizes.md,
    color: colors.muted
  },
  bullets: {
    marginTop: spacing.sm,
    gap: spacing.xs
  },
  bulletText: {
    fontSize: typography.fontSizes.md,
    color: colors.ink
  },
  footer: {
    paddingTop: spacing.lg
  },
  footerButtons: {
    gap: spacing.sm
  }
});
