import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  ActivityIndicator, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, Alert, Image,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { patientsApi, Patient, Exam } from '../../services/api';
import { RiskBadge, RiskLevel } from '../../components/RiskBadge';

// ── Root: despacha entre cadastro e detalhe ───────────────────
export default function PatientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (id === 'new') return <NewPatientForm />;
  return <PatientDetailScreen id={id!} />;
}

// ── Cadastro de nova paciente ─────────────────────────────────
function NewPatientForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [cpf, setCpf] = useState('');
  const [dob, setDob] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);

  // Formata CPF: 000.000.000-00
  const handleCpf = (text: string) => {
    const d = text.replace(/\D/g, '').slice(0, 11);
    const formatted = d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    setCpf(formatted);
  };

  // Formata data: DD/MM/AAAA
  const handleDob = (text: string) => {
    const d = text.replace(/\D/g, '').slice(0, 8);
    const formatted = d
      .replace(/(\d{2})(\d)/, '$1/$2')
      .replace(/(\d{2})(\d)/, '$1/$2');
    setDob(formatted);
  };

  // Formata telefone: (00) 00000-0000 ou (00) 0000-0000
  const handlePhone = (text: string) => {
    const d = text.replace(/\D/g, '').slice(0, 11);
    let formatted = d;
    if (d.length > 10) {
      formatted = d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
    } else if (d.length > 6) {
      formatted = d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
    } else if (d.length > 2) {
      formatted = d.replace(/(\d{2})(\d{0,5})/, '($1) $2');
    } else if (d.length > 0) {
      formatted = `(${d}`;
    }
    setPhone(formatted);
  };

  // Converte DD/MM/AAAA → YYYY-MM-DD
  const toISO = (display: string): string | null => {
    const parts = display.split('/');
    if (parts.length !== 3 || parts[2].length !== 4) return null;
    const [dd, mm, yyyy] = parts;
    const d = new Date(`${yyyy}-${mm}-${dd}`);
    if (isNaN(d.getTime())) return null;
    return `${yyyy}-${mm}-${dd}`;
  };

  const handleSave = async () => {
    if (!fullName.trim() || !cpf || !dob) {
      Alert.alert('Campos obrigatórios', 'Nome completo, CPF e data de nascimento são obrigatórios.');
      return;
    }
    const cpfDigits = cpf.replace(/\D/g, '');
    if (cpfDigits.length !== 11) {
      Alert.alert('CPF inválido', 'O CPF deve ter 11 dígitos.');
      return;
    }
    const isoDate = toISO(dob);
    if (!isoDate) {
      Alert.alert('Data inválida', 'Informe a data no formato DD/MM/AAAA.');
      return;
    }

    setSaving(true);
    try {
      const patient = await patientsApi.create({
        full_name: fullName.trim(),
        cpf: cpfDigits,
        date_of_birth: isoDate,
        phone: phone.replace(/\D/g, '') || undefined,
        email: email.trim() || undefined,
        medical_history: {},
        risk_factors: {},
      });
      router.replace(`/patient/${patient.id}`);
    } catch (err: any) {
      const status = err?.response?.status;
      const detail = err?.response?.data?.detail ?? 'Erro ao cadastrar paciente.';
      if (status === 409) {
        Alert.alert('CPF já cadastrado', 'Já existe uma paciente com este CPF no sistema.');
      } else {
        Alert.alert('Erro', Array.isArray(detail) ? detail[0]?.msg ?? 'Erro desconhecido' : detail);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#f8fafc' }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView keyboardShouldPersistTaps="handled">
        <View style={newStyles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={newStyles.backText}>‹ Voltar</Text>
          </TouchableOpacity>
          <Text style={newStyles.title}>Nova Paciente</Text>
          <Text style={newStyles.subtitle}>Preencha os dados para cadastrar</Text>
        </View>

        <View style={newStyles.body}>
          <FormField
            label="Nome Completo *"
            value={fullName}
            onChangeText={setFullName}
            placeholder="Ex: Maria da Silva"
            autoCapitalize="words"
          />
          <FormField
            label="CPF *"
            value={cpf}
            onChangeText={handleCpf}
            placeholder="000.000.000-00"
            keyboardType="numeric"
          />
          <FormField
            label="Data de Nascimento *"
            value={dob}
            onChangeText={handleDob}
            placeholder="DD/MM/AAAA"
            keyboardType="numeric"
          />
          <FormField
            label="Telefone"
            value={phone}
            onChangeText={handlePhone}
            placeholder="(00) 00000-0000"
            keyboardType="phone-pad"
          />
          <FormField
            label="E-mail"
            value={email}
            onChangeText={setEmail}
            placeholder="paciente@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <TouchableOpacity
            style={[newStyles.saveBtn, saving && newStyles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving
              ? <ActivityIndicator color="#fff" />
              : <Text style={newStyles.saveBtnText}>Cadastrar Paciente</Text>
            }
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function FormField({
  label, value, onChangeText, placeholder, keyboardType, autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'words' | 'sentences' | 'characters';
}) {
  return (
    <View style={newStyles.fieldWrapper}>
      <Text style={newStyles.fieldLabel}>{label}</Text>
      <TextInput
        style={newStyles.fieldInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9ca3af"
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={autoCapitalize ?? 'sentences'}
      />
    </View>
  );
}

const newStyles = StyleSheet.create({
  header: {
    backgroundColor: '#1e3a5f',
    paddingTop: 56, paddingBottom: 24, paddingHorizontal: 20,
  },
  backText: { color: '#93c5fd', fontSize: 16, marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '800', color: '#fff' },
  subtitle: { fontSize: 13, color: '#93c5fd', marginTop: 4 },
  body: { padding: 20, gap: 4 },
  fieldWrapper: { marginBottom: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  fieldInput: {
    borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10,
    padding: 13, fontSize: 15, backgroundColor: '#fff', color: '#111827',
  },
  saveBtn: {
    marginTop: 8, backgroundColor: '#1e3a5f', borderRadius: 12,
    padding: 16, alignItems: 'center',
  },
  saveBtnDisabled: { backgroundColor: '#93c5fd' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});

// ── Detalhe de paciente existente ─────────────────────────────
function PatientDetailScreen({ id }: { id: string }) {
  const router = useRouter();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    Promise.all([
      patientsApi.get(id),
      patientsApi.exams(id),
    ]).then(([p, e]) => {
      setPatient(p);
      setExams(e);
    }).catch(() => {
      setError(true);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <View style={detailStyles.centered}><ActivityIndicator size="large" color="#1e3a5f" /></View>;
  }

  if (error || !patient) {
    return (
      <View style={detailStyles.centered}>
        <Text style={detailStyles.errorText}>Paciente não encontrada.</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={detailStyles.backLink}>Voltar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleNewExam = () => {
    // Passa o ID da paciente para a tela de captura pré-selecionar
    router.push({ pathname: '/(tabs)/capture', params: { patientId: patient.id } });
  };

  return (
    <ScrollView style={detailStyles.container}>
      {/* Header */}
      <View style={detailStyles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={detailStyles.backText}>‹ Voltar</Text>
        </TouchableOpacity>
        <View style={detailStyles.avatarLarge}>
          <Text style={detailStyles.avatarLargeText}>{patient.full_name.slice(0, 2).toUpperCase()}</Text>
        </View>
        <Text style={detailStyles.patientName}>{patient.full_name}</Text>
        <Text style={detailStyles.patientCpf}>
          CPF: {patient.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}
        </Text>
      </View>

      {/* Dados pessoais */}
      <View style={detailStyles.section}>
        <Text style={detailStyles.sectionTitle}>Dados Pessoais</Text>
        <InfoRow label="Data de Nascimento" value={new Date(patient.date_of_birth).toLocaleDateString('pt-BR')} />
        <InfoRow label="Telefone" value={patient.phone ?? '—'} />
        <InfoRow label="E-mail" value={patient.email ?? '—'} />
      </View>

      {/* Botão novo exame — pré-seleciona a paciente */}
      <TouchableOpacity style={detailStyles.captureBtn} onPress={handleNewExam}>
        <Text style={detailStyles.captureBtnText}>+ Novo Exame</Text>
      </TouchableOpacity>

      {/* Histórico de exames com imagens */}
      <View style={detailStyles.section}>
        <Text style={detailStyles.sectionTitle}>
          Histórico de Exames ({exams.length})
        </Text>
        {exams.length === 0 ? (
          <Text style={detailStyles.noExams}>Nenhum exame registrado para esta paciente.</Text>
        ) : (
          exams.map((exam) => (
            <TouchableOpacity
              key={exam.id}
              style={detailStyles.examCard}
              onPress={() => router.push(`/(tabs)/results?examId=${exam.id}`)}
            >
              {/* Miniatura da imagem */}
              {exam.image_url ? (
                <Image source={{ uri: exam.image_url }} style={detailStyles.examThumb} />
              ) : (
                <View style={detailStyles.examThumbPlaceholder}>
                  <Text style={detailStyles.examThumbIcon}>🔬</Text>
                </View>
              )}

              <View style={detailStyles.examLeft}>
                <Text style={detailStyles.examDate}>
                  {new Date(exam.created_at).toLocaleDateString('pt-BR')}
                </Text>
                <Text style={detailStyles.examTime}>
                  {new Date(exam.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </Text>
                {exam.notes && (
                  <Text style={detailStyles.examNotes} numberOfLines={1}>{exam.notes}</Text>
                )}
              </View>

              <View style={detailStyles.examRight}>
                {exam.ai_result ? (
                  <RiskBadge level={exam.ai_result.risk_level as RiskLevel} size="sm" />
                ) : (
                  <Text style={[detailStyles.examStatus, exam.status === 'failed' && detailStyles.statusFailed]}>
                    {exam.status === 'failed' ? 'Falhou' : 'Processando...'}
                  </Text>
                )}
                <Text style={detailStyles.examChevron}>›</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={detailStyles.infoRow}>
      <Text style={detailStyles.infoLabel}>{label}</Text>
      <Text style={detailStyles.infoValue}>{value}</Text>
    </View>
  );
}

const detailStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  errorText: { fontSize: 15, color: '#b91c1c' },
  backLink: { color: '#1e3a5f', fontWeight: '700' },
  header: {
    backgroundColor: '#1e3a5f', alignItems: 'center',
    paddingTop: 56, paddingBottom: 28, paddingHorizontal: 20,
  },
  backText: { color: '#93c5fd', fontSize: 16, alignSelf: 'flex-start', marginBottom: 16 },
  avatarLarge: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#1d4ed8', alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  avatarLargeText: { fontSize: 28, fontWeight: '800', color: '#fff' },
  patientName: { fontSize: 22, fontWeight: '800', color: '#fff', textAlign: 'center' },
  patientCpf: { fontSize: 13, color: '#93c5fd', marginTop: 4 },
  section: { margin: 16 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1e3a5f', marginBottom: 10 },
  infoRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
  },
  infoLabel: { fontSize: 13, color: '#6b7280', fontWeight: '600' },
  infoValue: { fontSize: 13, color: '#111827', maxWidth: '60%', textAlign: 'right' },
  captureBtn: {
    marginHorizontal: 16, backgroundColor: '#1e3a5f', borderRadius: 12,
    padding: 16, alignItems: 'center',
  },
  captureBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  examCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 3, elevation: 1,
  },
  examThumb: {
    width: 56, height: 44, borderRadius: 6, backgroundColor: '#000',
  },
  examThumbPlaceholder: {
    width: 56, height: 44, borderRadius: 6,
    backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center',
  },
  examThumbIcon: { fontSize: 20 },
  examLeft: { flex: 1 },
  examDate: { fontSize: 14, fontWeight: '700', color: '#111827' },
  examTime: { fontSize: 12, color: '#6b7280' },
  examNotes: { fontSize: 11, color: '#9ca3af', marginTop: 2 },
  examRight: { alignItems: 'flex-end', gap: 4 },
  examStatus: { fontSize: 12, color: '#ca8a04', fontStyle: 'italic' },
  statusFailed: { color: '#dc2626' },
  examChevron: { fontSize: 18, color: '#d1d5db' },
  noExams: { fontSize: 14, color: '#9ca3af', textAlign: 'center', paddingVertical: 20 },
});
