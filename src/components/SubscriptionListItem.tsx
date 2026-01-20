import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle, type ViewProps } from 'react-native';
import { RectButton, Swipeable } from 'react-native-gesture-handler';
import { Badge, Card } from './';
import { formatCurrency } from '../lib/money';
import type { Subscription } from '../lib/subscriptions';
import { colors, radius, spacing, typography } from '../theme';

type SubscriptionListItemProps = {
  item: Subscription;
  onPress: (id: string) => void;
  onDelete: (id: string) => void;
  style?: StyleProp<ViewStyle>;
  onLayout?: ViewProps['onLayout'];
  highlighted?: boolean;
  footer?: React.ReactNode;
};

export function SubscriptionListItem({
  item,
  onPress,
  onDelete,
  style,
  onLayout,
  highlighted = false,
  footer
}: SubscriptionListItemProps) {
  const swipeableRef = useRef<Swipeable | null>(null);
  const [isSwiping, setIsSwiping] = useState(false);

  const handleDeletePress = () => {
    swipeableRef.current?.close();
    onDelete(item.id);
  };

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={() => (
        <View style={styles.swipeActions}>
          <RectButton style={styles.swipeDelete} onPress={handleDeletePress}>
            <Text style={styles.swipeDeleteText}>Delete</Text>
          </RectButton>
        </View>
      )}
      rightThreshold={32}
      onSwipeableWillOpen={() => setIsSwiping(true)}
      onSwipeableWillClose={() => setIsSwiping(false)}
    >
      <Card
        style={[
          styles.card,
          highlighted && styles.cardHighlight,
          item.cancelled && styles.cardMuted,
          style
        ]}
        onLayout={onLayout}
      >
        <RectButton
          enabled={!isSwiping}
          onPress={() => {
            if (isSwiping) return;
            onPress(item.id);
          }}
        >
          <View style={styles.header}>
            <View>
              <Text style={[styles.name, item.cancelled && styles.textMuted]}>{item.name}</Text>
              <Text style={[styles.meta, item.cancelled && styles.textMuted]}>
                {formatCurrency(item.amount)} / {item.billingCycle}
              </Text>
            </View>
            {item.cancelled ? (
              <Badge label="Cancelled" tone="neutral" />
            ) : item.paused ? (
              <Badge label="Paused" tone="neutral" />
            ) : item.isTrial ? (
              <Badge label="Trial" tone="warning" />
            ) : (
              <Badge label="Active" tone="success" />
            )}
          </View>
          <Text style={[styles.meta, item.cancelled && styles.textMuted]}>
            Renews {new Date(item.nextRenewal).toDateString()}
          </Text>
          {item.notes ? <Text style={[styles.notes, item.cancelled && styles.textMuted]}>{item.notes}</Text> : null}
        </RectButton>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </Card>
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.md,
    gap: spacing.xs,
    elevation: 0
  },
  cardHighlight: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft
  },
  cardMuted: {
    opacity: 0.6
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  name: {
    fontSize: typography.fontSizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.ink
  },
  meta: {
    fontSize: typography.fontSizes.sm,
    color: colors.muted
  },
  textMuted: {
    color: colors.muted
  },
  notes: {
    color: colors.ink,
    fontSize: typography.fontSizes.sm
  },
  footer: {
    marginTop: spacing.xs
  },
  swipeActions: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-end'
  },
  swipeDelete: {
    backgroundColor: colors.danger,
    width: 96,
    justifyContent: 'center',
    alignItems: 'center',
    borderTopRightRadius: radius.md,
    borderBottomRightRadius: radius.md,
    flex: 1
  },
  swipeDeleteText: {
    color: colors.surface,
    fontSize: typography.fontSizes.md,
    fontWeight: typography.weights.semibold
  }
});
