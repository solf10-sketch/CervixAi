/**
 * Results screen — polls exam status until completed, then shows AI result.
 * Displays the exam image and provides PDF report download.
 * DisclaimerBanner is always visible (non-hideable) per medical compliance.
 */
import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  ActivityIndicator, TouchableOpacity, Image, Alert,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { examsApi, reportsApi, Exam } from '../../services/api';
import { ResultCard } from '../../components/ResultCard';

const POLL_INTERVAL_MS = 2000;
const MAX_POLLS = 30;

export default function ResultsScreen() {
  const { examId } = useLocalSearchParams<{ examId: string }>();
  const router = useRouter();
  const [exam, setExam] = useState<Exam | null>(null);
  const [pollCount, setPollCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!examId) return;

    let timer: ReturnType<typeof setTimeout>;
    let count = 0;

    const poll = async () => {
      try {
        const data = await examsApi.get(examId);
        setExam(data);

        if (data.status === 'completed' || data.status === 'failed') return;
        if (count >= MAX_POLLS) {
          setError('Tempo de processamento excedido. Tente novamente mais tarde.');
          return;
        }
        count++;
        setPollCount(count);
        timer = setTimeout(poll, POLL_INTERVAL_MS);
      } catch {
        setError('Erro ao buscar resultado. Verifique sua conexão.');
      }
    };

    poll();
    return () => clearTimeout(timer);
  }, [examId]);

  const handleDownloadReport = async () => {
    if (!examId) return;
    setDownloading(true);
    try {
      const buffer = await reportsApi.download(examId);
      const uint8 = new Uint8Array(buffer);
      const base64 = btoa(String.fromCharCode(...uint8));
      const path = `${FileSystem.cacheDirectory}cervixai_laudo_${examId.slice(0, 8)}.pdf`;
      await FileSystem.writeAsStringAsync(path, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(path, {
          mimeType: 'application/pdf',
          dialogTitle: 'Laudo CervixAI',
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert('Laudo salvo', `Arquivo salvo em:\n${path}`);
      }
    } catch {
      Alert.alert('Erro', 'Não foi possível baixar o laudo. Tente novamente.');
    } finally {
      setDownloading(false);
    }
  };

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Voltar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!exam || exam.status === 'processing' || exam.status === 'pending') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1e3a5f" />
        <Text style={styles.processingText}>Analisando imagem com IA...</Text>
        <Text style={styles.processingSubtext}>
          {pollCount > 0 ? `Aguardando... (${pollCount}/${MAX_POLLS})` : 'Enviando imagem'}
        </Text>
      </View>
    );
  }

  if (exam.status === 'failed') {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>A análise falhou. Por favor, capture uma nova imagem.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Tentar novamente</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backArrow}>
          <Text style={styles.backArrowText}>‹ Voltar</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Resultado do Exame</Text>
        <Text style={styles.examId}>ID: {exam.id.slice(0, 8)}...</Text>
      </View>

      {/* Exam image */}
      {exam.image_url ? (
        <View style={styles.imageSection}>
          <Text style={styles.sectionLabel}>Imagem do Exame</Text>
          <Image
            source={{ uri: exam.image_url }}
            style={styles.examImage}
            resizeMode="contain"
          />
        </View>
      ) : null}

      {/* AI result */}
      {exam.ai_result && <ResultCard result={exam.ai_result} />}

      <View style={styles.dateRow}>
        <Text style={styles.dateText}>
          Realizado em: {new Date(exam.created_at).toLocaleString('pt-BR')}
        </Text>
      </View>

      {/* Download report */}
      <TouchableOpacity
        style={[styles.downloadBtn, downloading && styles.downloadBtnDisabled]}
        onPress={handleDownloadReport}
        disabled={downloading}
      >
        {downloading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.downloadBtnText}>Baixar Laudo PDF</Text>
        }
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { paddingBottom: 40 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  header: { backgroundColor: '#1e3a5f', padding: 20, paddingTop: 56 },
  backArrow: { marginBottom: 8 },
  backArrowText: { color: '#93c5fd', fontSize: 16 },
  title: { fontSize: 22, fontWeight: '800', color: '#fff' },
  examId: { fontSize: 12, color: '#7dd3fc', marginTop: 4 },

  imageSection: {
    backgroundColor: '#fff',
    marginHorizontal: 16, marginTop: 16,
    borderRadius: 12, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  sectionLabel: {
    fontSize: 12, fontWeight: '700', color: '#6b7280',
    textTransform: 'uppercase', letterSpacing: 0.5,
    paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8,
  },
  examImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#000',
  },

  processingText: { fontSize: 18, fontWeight: '600', color: '#1e3a5f', textAlign: 'center' },
  processingSubtext: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  errorText: { fontSize: 16, color: '#b91c1c', textAlign: 'center', lineHeight: 22 },
  backBtn: { backgroundColor: '#1e3a5f', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12 },
  backBtnText: { color: '#fff', fontWeight: '700' },
  dateRow: { paddingHorizontal: 16, paddingTop: 12 },
  dateText: { fontSize: 12, color: '#9ca3af' },

  downloadBtn: {
    margin: 16, marginTop: 20,
    backgroundColor: '#1e3a5f', borderRadius: 12,
    paddingVertical: 15, alignItems: 'center',
  },
  downloadBtnDisabled: { backgroundColor: '#93c5fd' },
  downloadBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
