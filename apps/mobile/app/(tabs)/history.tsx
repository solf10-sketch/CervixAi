import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, RefreshControl, Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { patientsApi, examsApi, Exam, Patient } from '../../services/api';
import { RiskBadge, RiskLevel } from '../../components/RiskBadge';

export default function HistoryTab() {
  const router = useRouter();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [exams, setExams] = useState<Record<string, Exam[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedPatient, setExpandedPatient] = useState<string | null>(null);
  const [examErrors, setExamErrors] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    try {
      const pts = await patientsApi.list({ limit: 20 });
      setPatients(pts);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, []);

  const loadPatientExams = async (patientId: string) => {
    if (exams[patientId]) return;
    try {
      const data = await patientsApi.exams(patientId);
      setExams((prev) => ({ ...prev, [patientId]: data }));
    } catch {
      setExamErrors((prev) => ({ ...prev, [patientId]: 'Erro ao carregar exames. Tente novamente.' }));
    }
  };

  const togglePatient = async (patientId: string) => {
    if (expandedPatient === patientId) {
      setExpandedPatient(null);
    } else {
      setExpandedPatient(patientId);
      setExamErrors((prev) => { const next = { ...prev }; delete next[patientId]; return next; });
      await loadPatientExams(patientId);
    }
  };

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#1e3a5f" /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Histórico de Exames</Text>
      </View>
      <FlatList
        data={patients}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
        renderItem={({ item: patient }) => (
          <View style={styles.patientGroup}>
            <TouchableOpacity
              style={styles.patientRow}
              onPress={() => togglePatient(patient.id)}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{patient.full_name.slice(0, 2).toUpperCase()}</Text>
              </View>
              <View style={styles.patientInfo}>
                <Text style={styles.patientName}>{patient.full_name}</Text>
                <Text style={styles.patientCpf}>CPF: {patient.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}</Text>
              </View>
              <Text style={[styles.chevron, expandedPatient === patient.id && styles.chevronDown]}>›</Text>
            </TouchableOpacity>

            {expandedPatient === patient.id && (
              <View style={styles.examsContainer}>
                {examErrors[patient.id] ? (
                  <Text style={styles.errorText}>{examErrors[patient.id]}</Text>
                ) : !exams[patient.id] ? (
                  <ActivityIndicator size="small" color="#1e3a5f" style={{ padding: 12 }} />
                ) : exams[patient.id].length === 0 ? (
                  <Text style={styles.noExams}>Nenhum exame registrado</Text>
                ) : (
                  exams[patient.id].map((exam) => (
                    <TouchableOpacity
                      key={exam.id}
                      style={styles.examRow}
                      onPress={() => router.push(`/(tabs)/results?examId=${exam.id}`)}
                    >
                      {exam.image_url ? (
                        <Image source={{ uri: exam.image_url }} style={styles.examThumb} />
                      ) : (
                        <View style={styles.examThumbPlaceholder}>
                          <Text style={styles.examThumbIcon}>🔬</Text>
                        </View>
                      )}
                      <View style={styles.examInfo}>
                        <Text style={styles.examDate}>
                          {new Date(exam.created_at).toLocaleDateString('pt-BR')}
                        </Text>
                        <Text style={styles.examStatus}>{exam.status}</Text>
                      </View>
                      {exam.ai_result ? (
                        <RiskBadge level={exam.ai_result.risk_level as RiskLevel} size="sm" />
                      ) : (
                        <Text style={styles.pending}>Pendente</Text>
                      )}
                    </TouchableOpacity>
                  ))
                )}
              </View>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    backgroundColor: '#1e3a5f', paddingHorizontal: 20,
    paddingTop: 56, paddingBottom: 20,
  },
  title: { fontSize: 22, fontWeight: '800', color: '#fff' },
  list: { padding: 16, gap: 10 },
  patientGroup: { backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  patientRow: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#dbeafe', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarText: { fontSize: 14, fontWeight: '700', color: '#1e3a5f' },
  patientInfo: { flex: 1 },
  patientName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  patientCpf: { fontSize: 12, color: '#6b7280' },
  chevron: { fontSize: 22, color: '#d1d5db' },
  chevronDown: { transform: [{ rotate: '90deg' }] },
  examsContainer: { borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingHorizontal: 14 },
  examRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f8fafc' },
  examThumb: { width: 52, height: 40, borderRadius: 6, backgroundColor: '#000' },
  examThumbPlaceholder: { width: 52, height: 40, borderRadius: 6, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  examThumbIcon: { fontSize: 18 },
  examInfo: { flex: 1 },
  examDate: { fontSize: 13, fontWeight: '600', color: '#374151' },
  examStatus: { fontSize: 11, color: '#9ca3af', textTransform: 'capitalize' },
  noExams: { fontSize: 13, color: '#9ca3af', padding: 14, textAlign: 'center' },
  pending: { fontSize: 12, color: '#9ca3af', fontStyle: 'italic' },
  errorText: { fontSize: 13, color: '#ef4444', padding: 14, textAlign: 'center' },
});
