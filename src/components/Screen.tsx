import React from 'react';
import { ScrollView, StyleSheet, View, ViewProps, type ScrollViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Edge } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme';

type ScreenProps = ViewProps & {
  scroll?: boolean;
  scrollRef?: React.Ref<ScrollView>;
  safeAreaEdges?: Edge[];
  contentContainerStyle?: ViewProps['style'];
  keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
};

export function Screen({
  scroll = true,
  scrollRef,
  style,
  contentContainerStyle,
  safeAreaEdges = ['top', 'left', 'right'],
  keyboardShouldPersistTaps,
  children,
  ...props
}: ScreenProps) {
  if (!scroll) {
    return (
      <SafeAreaView style={styles.safe} edges={safeAreaEdges}>
        <View style={[styles.container, style]} {...props}>
          {children}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={safeAreaEdges}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        contentContainerStyle={[styles.container, style, contentContainerStyle]}
        {...props}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background
  },
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    backgroundColor: colors.background
  }
});
