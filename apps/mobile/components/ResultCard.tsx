import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { RiskBadge, RiskLevel } from './RiskBadge';
import type { AIResult } from '../services/api';

interface Props {
  result: AIResult;
}

const DISCLAIMER =
  'Este resultado NÃO constitui diagnóstico médico e NÃO substitui a avaliação ' +
  'clínica de profissional habilitado. (CFM / Lei 13.787/2018)';

export function ResultCard({ result }: Props) {
  const probs = result.class_probabilities;

  return (
    <View style={styles.card}>
      {/* Risk level */}
      <Text style={styles.sectionTitle}>Resultado da Análise</Text>
      <View style={styles.badgeRow}>
        <RiskBadge level={result.risk_level as RiskLevel} size="lg" />
      </View>

      {/* Confidence */}
      <Text style={styles.confidence}>
        Confiança: {(result.confidence_score * 100).toFixed(1)}%
      </Text>

      {/* Probability bars */}
      <Text style={styles.sectionTitle}>Distribuição de Probabilidades</Text>
      <ProbBar label="Normal" value={probs.normal} color="#16a34a" />
      <ProbBar label="Intermediário" value={probs.intermediary} color="#ca8a04" />
      <ProbBar label="Alto Risco" value={probs.high} color="#dc2626" />

      {/* Metadata */}
      <Text style={styles.meta}>
        Modelo: {result.model_version}
        {result.inference_time_ms ? `  ·  Tempo: ${result.inference_time_ms}ms` : ''}
      </Text>

      {/* Mandatory disclaimer banner */}
      <View style={styles.disclaimerBanner}>
        <Text style={styles.disclaimerIcon}>⚠</Text>
        <Text style={styles.disclaimerText}>{DISCLAIMER}</Text>
      </View>
    </View>
  );
}

function ProbBar({ label, value, color }: { label: string; value: number; color: string }) {
  const pct = Math.round(value * 100);
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel}>{label}</Text>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.barValue}>{pct}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#1e3a5f', marginTop: 16, marginBottom: 8 },
  badgeRow: { alignItems: 'flex-start' },
  confidence: { fontSize: 13, color: '#6b7280', marginTop: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  barLabel: { width: 100, fontSize: 12, color: '#374151' },
  barTrack: { flex: 1, height: 10, backgroundColor: '#f1f5f9', borderRadius: 5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
  barValue: { width: 36, fontSize: 12, textAlign: 'right', color: '#374151' },
  meta: { fontSize: 11, color: '#9ca3af', marginTop: 12 },
  disclaimerBanner: {
    flexDirection: 'row',
    backgroundColor: '#fef2f2',
    borderLeftWidth: 4,
    borderLeftColor: '#dc2626',
    borderRadius: 6,
    padding: 12,
    marginTop: 16,
    alignItems: 'flex-start',
  },
  disclaimerIcon: { fontSize: 16, marginRight: 8, marginTop: 1 },
  disclaimerText: { flex: 1, fontSize: 11, color: '#7f1d1d', lineHeight: 16 },
});
