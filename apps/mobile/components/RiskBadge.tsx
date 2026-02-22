import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export type RiskLevel = 'normal' | 'intermediary' | 'high' | 'inconclusive';

interface Props {
  level: RiskLevel;
  size?: 'sm' | 'md' | 'lg';
}

const RISK_CONFIG: Record<RiskLevel, { label: string; bg: string; text: string; border: string }> = {
  normal: {
    label: 'NORMAL / BAIXO RISCO',
    bg: '#f0fdf4',
    text: '#15803d',
    border: '#16a34a',
  },
  intermediary: {
    label: 'RISCO INTERMEDIÁRIO',
    bg: '#fefce8',
    text: '#a16207',
    border: '#ca8a04',
  },
  high: {
    label: 'ALTO RISCO',
    bg: '#fef2f2',
    text: '#b91c1c',
    border: '#dc2626',
  },
  inconclusive: {
    label: 'INCONCLUSIVO',
    bg: '#f9fafb',
    text: '#374151',
    border: '#6b7280',
  },
};

const SIZE_STYLES = {
  sm: { px: 8, py: 4, fontSize: 11 },
  md: { px: 12, py: 6, fontSize: 13 },
  lg: { px: 16, py: 10, fontSize: 16 },
};

export function RiskBadge({ level, size = 'md' }: Props) {
  const config = RISK_CONFIG[level] ?? RISK_CONFIG.inconclusive;
  const sizeStyle = SIZE_STYLES[size];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: config.bg,
          borderColor: config.border,
          paddingHorizontal: sizeStyle.px,
          paddingVertical: sizeStyle.py,
        },
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: config.text, fontSize: sizeStyle.fontSize },
        ]}
      >
        {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 2,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
