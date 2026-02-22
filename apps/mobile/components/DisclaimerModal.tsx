/**
 * MANDATORY disclaimer modal — must be accepted before every capture.
 * Compliant with CFM Resolution and Lei 13.787/2018.
 */
import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from 'react-native';

const DISCLAIMER_TEXT =
  'Este sistema utiliza inteligência artificial como ferramenta auxiliar de triagem. ' +
  'Os resultados NÃO constituem diagnóstico médico e NÃO substituem a avaliação clínica ' +
  'de profissional habilitado. Decisão diagnóstica e terapêutica é de responsabilidade ' +
  'exclusiva do médico assistente (CFM / Lei 13.787/2018).';

interface Props {
  visible: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function DisclaimerModal({ visible, onAccept, onDecline }: Props) {
  const [scrolledToBottom, setScrolledToBottom] = useState(false);

  const handleScroll = ({ nativeEvent }: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
    const isAtBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 20;
    if (isAtBottom) setScrolledToBottom(true);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent>
      <SafeAreaView style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.warningIcon}>
              <Text style={styles.warningIconText}>⚠</Text>
            </View>
            <Text style={styles.title}>Aviso Médico Obrigatório</Text>
          </View>

          {/* Scrollable content */}
          <ScrollView
            style={styles.scrollView}
            onScroll={handleScroll}
            scrollEventThrottle={100}
            showsVerticalScrollIndicator
          >
            <View style={styles.warningBox}>
              <Text style={styles.warningTitle}>FERRAMENTA AUXILIAR DE TRIAGEM</Text>
              <Text style={styles.warningText}>{DISCLAIMER_TEXT}</Text>
            </View>

            <View style={styles.infoSection}>
              <Text style={styles.infoTitle}>O que este aplicativo faz:</Text>
              <Text style={styles.infoItem}>• Analisa imagens colposcópicas com IA</Text>
              <Text style={styles.infoItem}>• Classifica o nível de risco (normal / intermediário / alto)</Text>
              <Text style={styles.infoItem}>• Auxilia na triagem — não substitui diagnóstico clínico</Text>
            </View>

            <View style={styles.infoSection}>
              <Text style={styles.infoTitle}>Responsabilidade do profissional:</Text>
              <Text style={styles.infoItem}>• Toda decisão clínica é de responsabilidade do médico</Text>
              <Text style={styles.infoItem}>• Os resultados devem ser interpretados em contexto clínico</Text>
              <Text style={styles.infoItem}>• Dados são armazenados de forma segura (LGPD)</Text>
            </View>

            <Text style={styles.scrollHint}>
              {scrolledToBottom ? '' : '▼ Role para baixo para continuar'}
            </Text>
          </ScrollView>

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.declineButton} onPress={onDecline}>
              <Text style={styles.declineText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.acceptButton, !scrolledToBottom && styles.acceptButtonDisabled]}
              onPress={onAccept}
              disabled={!scrolledToBottom}
            >
              <Text style={styles.acceptText}>
                {scrolledToBottom ? 'Li e Aceito' : 'Role para aceitar'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  container: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    paddingBottom: 8,
  },
  header: { alignItems: 'center', paddingTop: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  warningIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#fef2f2', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  warningIconText: { fontSize: 24 },
  title: { fontSize: 18, fontWeight: '700', color: '#1e3a5f' },
  scrollView: { maxHeight: 400, paddingHorizontal: 20 },
  warningBox: { backgroundColor: '#7f1d1d', borderRadius: 10, padding: 16, marginVertical: 16 },
  warningTitle: { color: '#fef2f2', fontWeight: '700', fontSize: 13, marginBottom: 8, letterSpacing: 0.5 },
  warningText: { color: '#fee2e2', fontSize: 13, lineHeight: 20 },
  infoSection: { marginBottom: 16 },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#1e3a5f', marginBottom: 6 },
  infoItem: { fontSize: 13, color: '#374151', lineHeight: 20, marginBottom: 2 },
  scrollHint: { textAlign: 'center', color: '#6b7280', fontSize: 12, paddingVertical: 8 },
  actions: { flexDirection: 'row', padding: 16, gap: 12 },
  declineButton: { flex: 1, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: '#d1d5db', alignItems: 'center' },
  declineText: { color: '#374151', fontWeight: '600' },
  acceptButton: { flex: 2, padding: 14, borderRadius: 10, backgroundColor: '#1e3a5f', alignItems: 'center' },
  acceptButtonDisabled: { backgroundColor: '#93c5fd' },
  acceptText: { color: '#fff', fontWeight: '700' },
});
