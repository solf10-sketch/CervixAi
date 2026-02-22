/**
 * Capture tab — colposcopic image capture with DisclaimerModal.
 * Supports camera capture and gallery selection.
 * Compresses to 1920px max width, 85% JPEG quality before upload.
 * Shows preview with watermark overlay (patient name + date/time)
 * before confirming upload; backend embeds watermark into image pixels.
 */
import React, { useRef, useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, ScrollView,
  TextInput, Modal, FlatList, Image,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { DisclaimerModal } from '../../components/DisclaimerModal';
import { CameraGuide } from '../../components/CameraGuide';
import { examsApi, patientsApi, Patient } from '../../services/api';

type CaptureMode = 'idle' | 'camera' | 'preview' | 'uploading';

function formatDateTime(date: Date): string {
  const d = date.toLocaleDateString('pt-BR');
  const t = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `${d}  ${t}`;
}

export default function CaptureTab() {
  const router = useRouter();
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [disclaimerTarget, setDisclaimerTarget] = useState<'camera' | 'gallery'>('camera');
  const [mode, setMode] = useState<CaptureMode>('idle');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [notes, setNotes] = useState('');

  // Pré-seleciona paciente se vier de /patient/[id]
  useEffect(() => {
    if (!patientId) return;
    patientsApi.get(patientId).then(setSelectedPatient).catch(() => {});
  }, [patientId]);

  // Preview state
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [capturedAt, setCapturedAt] = useState<Date | null>(null);

  // ── Patient selector modal state ────────────────────────────
  const [selectorVisible, setSelectorVisible] = useState(false);
  const [selectorSearch, setSelectorSearch] = useState('');
  const [selectorPatients, setSelectorPatients] = useState<Patient[]>([]);
  const [selectorLoading, setSelectorLoading] = useState(false);

  const openSelector = async () => {
    setSelectorVisible(true);
    setSelectorSearch('');
    setSelectorLoading(true);
    try {
      const data = await patientsApi.list({ limit: 50 });
      setSelectorPatients(data);
    } catch {
      Alert.alert('Erro', 'Não foi possível carregar a lista de pacientes.');
      setSelectorVisible(false);
    } finally {
      setSelectorLoading(false);
    }
  };

  const handleSearch = async (q: string) => {
    setSelectorSearch(q);
    setSelectorLoading(true);
    try {
      const data = await patientsApi.list({ search: q || undefined, limit: 50 });
      setSelectorPatients(data);
    } finally {
      setSelectorLoading(false);
    }
  };

  const selectPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    setSelectorVisible(false);
  };

  // ── Validation before any capture ───────────────────────────
  const requirePatient = () => {
    if (!selectedPatient) {
      Alert.alert('Paciente obrigatório', 'Selecione uma paciente antes de continuar.');
      return false;
    }
    return true;
  };

  // ── Open preview after capturing ────────────────────────────
  const openPreview = (uri: string, ts: Date) => {
    setPreviewUri(uri);
    setCapturedAt(ts);
    setMode('preview');
  };

  const cancelPreview = () => {
    setPreviewUri(null);
    setCapturedAt(null);
    setMode('idle');
  };

  // ── Upload (only called from preview confirmation) ───────────
  const confirmUpload = async () => {
    if (!previewUri || !selectedPatient || !capturedAt) return;
    setMode('uploading');
    try {
      const compressed = await ImageManipulator.manipulateAsync(
        previewUri,
        [{ resize: { width: 1920 } }],
        { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
      );

      const formData = new FormData();
      formData.append('patient_id', selectedPatient.id);
      formData.append('disclaimer_accepted', 'true');
      formData.append('patient_name', selectedPatient.full_name);
      formData.append('captured_at', capturedAt.toISOString());
      if (notes.trim()) formData.append('notes', notes.trim());
      formData.append('file', {
        uri: compressed.uri,
        name: 'exam.jpg',
        type: 'image/jpeg',
      } as any);

      const exam = await examsApi.upload(formData);
      setPreviewUri(null);
      setCapturedAt(null);
      setMode('idle');
      router.push(`/(tabs)/results?examId=${exam.id}`);
    } catch (err: any) {
      const httpStatus = err?.response?.status;
      let message = 'Tente novamente.';
      if (httpStatus === 413) {
        message = 'Imagem muito grande. Reduza o tamanho e tente novamente.';
      } else if (httpStatus === 401) {
        message = 'Sessão expirada. Faça login novamente.';
      } else if (!httpStatus) {
        message = 'Sem conexão. Verifique sua internet e tente novamente.';
      } else if (err?.response?.data?.detail) {
        message = err.response.data.detail;
      }
      Alert.alert('Erro no upload', message);
      setMode('preview');
    }
  };

  // ── Camera flow ──────────────────────────────────────────────
  const handleStartCamera = () => {
    if (!requirePatient()) return;
    setDisclaimerTarget('camera');
    setShowDisclaimer(true);
  };

  const handleDisclaimerAccept = () => {
    setShowDisclaimer(false);
    if (disclaimerTarget === 'camera') {
      setMode('camera');
    } else {
      openGallery();
    }
  };

  const handleCapture = async () => {
    if (!cameraRef.current || !selectedPatient) return;
    try {
      const ts = new Date();
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
      if (!photo) throw new Error('No photo captured');
      openPreview(photo.uri, ts);
    } catch (err: any) {
      Alert.alert('Erro na captura', err?.message ?? 'Tente novamente.');
      setMode('idle');
    }
  };

  // ── Gallery flow ─────────────────────────────────────────────
  const handleStartGallery = () => {
    if (!requirePatient()) return;
    setDisclaimerTarget('gallery');
    setShowDisclaimer(true);
  };

  const openGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permissão necessária',
        'Autorize o acesso à galeria nas configurações do dispositivo.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaType.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (result.canceled || !result.assets.length) return;
    openPreview(result.assets[0].uri, new Date());
  };

  // ── Camera not granted ───────────────────────────────────────
  if (!permission) return <View style={styles.container} />;

  // ── Preview screen with watermark overlay ────────────────────
  if (mode === 'preview' && previewUri && selectedPatient && capturedAt) {
    return (
      <View style={styles.container}>
        <View style={styles.previewHeader}>
          <Text style={styles.previewHeaderTitle}>Confirmar Imagem</Text>
          <Text style={styles.previewHeaderSub}>Verifique o cabeçalho antes de enviar</Text>
        </View>

        <View style={styles.previewImageWrapper}>
          {/* Watermark overlay — matches what the backend will embed */}
          <View style={styles.watermarkBand}>
            <Text style={styles.watermarkText} numberOfLines={1}>
              CervixAI  |  {selectedPatient.full_name}  |  {formatDateTime(capturedAt)}
            </Text>
          </View>
          <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="cover" />
        </View>

        <View style={styles.previewInfo}>
          <Text style={styles.previewInfoLabel}>Paciente</Text>
          <Text style={styles.previewInfoValue}>{selectedPatient.full_name}</Text>
          <Text style={styles.previewInfoLabel}>Capturado em</Text>
          <Text style={styles.previewInfoValue}>{formatDateTime(capturedAt)}</Text>
          <Text style={styles.previewNote}>
            O cabeçalho acima será incorporado permanentemente na imagem armazenada,
            vinculando-a exclusivamente a esta paciente e data.
          </Text>
        </View>

        <View style={styles.previewActions}>
          <TouchableOpacity style={styles.previewCancelBtn} onPress={cancelPreview}>
            <Text style={styles.previewCancelText}>Descartar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.previewConfirmBtn} onPress={confirmUpload}>
            <Text style={styles.previewConfirmText}>Enviar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Camera viewfinder ────────────────────────────────────────
  if (mode === 'camera') {
    if (!permission.granted) {
      return (
        <View style={styles.centered}>
          <Text style={styles.permText}>Câmera não autorizada</Text>
          <TouchableOpacity style={styles.grantBtn} onPress={requestPermission}>
            <Text style={styles.grantBtnText}>Autorizar Câmera</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <View style={styles.cameraContainer}>
        <CameraView ref={cameraRef} style={styles.camera} facing="back">
          <CameraGuide />
        </CameraView>
        <View style={styles.captureBar}>
          <TouchableOpacity style={styles.cancelBtn} onPress={() => setMode('idle')}>
            <Text style={styles.cancelText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.captureBtn} onPress={handleCapture}>
            <View style={styles.captureDot} />
          </TouchableOpacity>
          <View style={{ width: 80 }} />
        </View>
      </View>
    );
  }

  // ── Uploading overlay ────────────────────────────────────────
  if (mode === 'uploading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1e3a5f" />
        <Text style={styles.uploadingText}>Enviando imagem...</Text>
        <Text style={styles.uploadingSub}>Comprimindo e aplicando identificação</Text>
      </View>
    );
  }

  // ── Setup screen ─────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <ScrollView style={styles.setupScroll} keyboardShouldPersistTaps="handled">
        <View style={styles.setupHeader}>
          <Text style={styles.setupTitle}>Novo Exame</Text>
          <Text style={styles.setupSub}>Captura de imagem colposcópica</Text>
        </View>

        {/* Patient selector */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Paciente *</Text>
          <TouchableOpacity style={styles.patientSelector} onPress={openSelector}>
            <Text style={selectedPatient ? styles.patientSelected : styles.patientPlaceholder}>
              {selectedPatient?.full_name ?? 'Toque para selecionar'}
            </Text>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Notes */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Observações (opcional)</Text>
          <TextInput
            style={styles.notesInput}
            value={notes}
            onChangeText={setNotes}
            placeholder="Ex: ácido acético aplicado, leucoplasia observada..."
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>
            A imagem será identificada com o nome da paciente e o horário da captura,
            impedindo atribuição indevida a outro exame.
          </Text>
        </View>

        {/* Capture options */}
        <View style={styles.captureOptions}>
          <TouchableOpacity
            style={[styles.captureOptionBtn, styles.cameraOptionBtn]}
            onPress={handleStartCamera}
          >
            <Text style={styles.captureOptionIcon}>📷</Text>
            <Text style={styles.captureOptionTitle}>Câmera</Text>
            <Text style={styles.captureOptionSub}>Fotografar agora</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.captureOptionBtn, styles.galleryOptionBtn]}
            onPress={handleStartGallery}
          >
            <Text style={styles.captureOptionIcon}>🖼️</Text>
            <Text style={styles.captureOptionTitleGallery}>Galeria</Text>
            <Text style={styles.captureOptionSubGallery}>Selecionar imagem</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Disclaimer */}
      <DisclaimerModal
        visible={showDisclaimer}
        onAccept={handleDisclaimerAccept}
        onDecline={() => setShowDisclaimer(false)}
      />

      {/* Patient selector modal */}
      <Modal
        visible={selectorVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectorVisible(false)}
      >
        <View style={modalStyles.container}>
          <View style={modalStyles.header}>
            <Text style={modalStyles.title}>Selecionar Paciente</Text>
            <TouchableOpacity onPress={() => setSelectorVisible(false)}>
              <Text style={modalStyles.closeText}>Fechar</Text>
            </TouchableOpacity>
          </View>

          <View style={modalStyles.searchRow}>
            <TextInput
              style={modalStyles.searchInput}
              value={selectorSearch}
              onChangeText={handleSearch}
              placeholder="Buscar por nome..."
              placeholderTextColor="#9ca3af"
              clearButtonMode="while-editing"
              autoFocus
            />
          </View>

          {selectorLoading ? (
            <View style={modalStyles.centered}>
              <ActivityIndicator size="large" color="#1e3a5f" />
            </View>
          ) : (
            <FlatList
              data={selectorPatients}
              keyExtractor={(p) => p.id}
              contentContainerStyle={modalStyles.list}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <View style={modalStyles.centered}>
                  <Text style={modalStyles.emptyText}>Nenhuma paciente encontrada</Text>
                </View>
              }
              renderItem={({ item }) => (
                <TouchableOpacity style={modalStyles.patientRow} onPress={() => selectPatient(item)}>
                  <View style={modalStyles.avatar}>
                    <Text style={modalStyles.avatarText}>{item.full_name.slice(0, 2).toUpperCase()}</Text>
                  </View>
                  <View style={modalStyles.patientInfo}>
                    <Text style={modalStyles.patientName}>{item.full_name}</Text>
                    <Text style={modalStyles.patientCpf}>
                      CPF: {item.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}
                    </Text>
                  </View>
                  <Text style={modalStyles.arrow}>›</Text>
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  permText: { fontSize: 16, color: '#374151' },
  grantBtn: { backgroundColor: '#1e3a5f', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12 },
  grantBtnText: { color: '#fff', fontWeight: '700' },
  uploadingText: { fontSize: 18, fontWeight: '600', color: '#1e3a5f', textAlign: 'center' },
  uploadingSub: { fontSize: 13, color: '#64748b', textAlign: 'center' },

  // ── Preview ──────────────────────────────────────────────────
  previewHeader: {
    backgroundColor: '#1e3a5f', paddingHorizontal: 20,
    paddingTop: 56, paddingBottom: 16,
  },
  previewHeaderTitle: { fontSize: 22, fontWeight: '800', color: '#fff' },
  previewHeaderSub: { fontSize: 13, color: '#93c5fd', marginTop: 4 },
  previewImageWrapper: {
    width: '100%', aspectRatio: 4 / 3,
    backgroundColor: '#000',
  },
  watermarkBand: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10,
    backgroundColor: 'rgba(30, 58, 95, 0.92)',
    paddingVertical: 6, paddingHorizontal: 10,
  },
  watermarkText: {
    color: '#fff', fontSize: 11, fontWeight: '600',
    letterSpacing: 0.3, textAlign: 'center',
  },
  previewImage: { width: '100%', height: '100%' },
  previewInfo: {
    padding: 20, gap: 2,
  },
  previewInfoLabel: { fontSize: 11, fontWeight: '700', color: '#9ca3af', marginTop: 10, textTransform: 'uppercase' },
  previewInfoValue: { fontSize: 15, fontWeight: '600', color: '#111827' },
  previewNote: {
    marginTop: 14, fontSize: 12, color: '#64748b', lineHeight: 18,
    backgroundColor: '#eff6ff', borderRadius: 8, padding: 12,
    borderLeftWidth: 3, borderLeftColor: '#3b82f6',
  },
  previewActions: {
    flexDirection: 'row', gap: 12,
    paddingHorizontal: 20, paddingBottom: 32, paddingTop: 8,
    marginTop: 'auto',
  },
  previewCancelBtn: {
    flex: 1, borderWidth: 2, borderColor: '#1e3a5f',
    borderRadius: 12, paddingVertical: 14, alignItems: 'center',
  },
  previewCancelText: { color: '#1e3a5f', fontWeight: '700', fontSize: 15 },
  previewConfirmBtn: {
    flex: 2, backgroundColor: '#1e3a5f',
    borderRadius: 12, paddingVertical: 14, alignItems: 'center',
  },
  previewConfirmText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  // ── Camera ───────────────────────────────────────────────────
  cameraContainer: { flex: 1 },
  camera: { flex: 1 },
  captureBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#000', paddingVertical: 24, paddingHorizontal: 32,
  },
  cancelBtn: { width: 80 },
  cancelText: { color: '#fff', fontSize: 15 },
  captureBtn: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#93c5fd',
  },
  captureDot: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff' },

  // ── Setup ────────────────────────────────────────────────────
  setupScroll: { flex: 1 },
  setupHeader: {
    backgroundColor: '#1e3a5f', paddingHorizontal: 20,
    paddingTop: 56, paddingBottom: 20,
  },
  setupTitle: { fontSize: 24, fontWeight: '800', color: '#fff' },
  setupSub: { fontSize: 13, color: '#93c5fd', marginTop: 4 },
  section: { paddingHorizontal: 20, marginTop: 20 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 8 },
  patientSelector: {
    borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10,
    padding: 14, backgroundColor: '#fff',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  patientSelected: { fontSize: 15, color: '#111827', fontWeight: '600', flex: 1 },
  patientPlaceholder: { fontSize: 15, color: '#9ca3af', flex: 1 },
  chevron: { fontSize: 20, color: '#d1d5db', marginLeft: 8 },
  notesInput: {
    borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10,
    padding: 14, backgroundColor: '#fff', minHeight: 88,
    fontSize: 14, color: '#111827',
  },
  infoBox: {
    marginHorizontal: 20, marginTop: 20,
    backgroundColor: '#eff6ff', borderRadius: 10, padding: 14,
    borderLeftWidth: 3, borderLeftColor: '#3b82f6',
  },
  infoText: { fontSize: 13, color: '#1d4ed8', lineHeight: 18 },
  captureOptions: {
    flexDirection: 'row', gap: 12,
    paddingHorizontal: 20, marginTop: 20, marginBottom: 40,
  },
  captureOptionBtn: {
    flex: 1, borderRadius: 14, padding: 20,
    alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  cameraOptionBtn: { backgroundColor: '#1e3a5f' },
  galleryOptionBtn: { backgroundColor: '#fff', borderWidth: 2, borderColor: '#1e3a5f' },
  captureOptionIcon: { fontSize: 32 },
  captureOptionTitle: { fontSize: 16, fontWeight: '800', color: '#fff' },
  captureOptionTitleGallery: { fontSize: 16, fontWeight: '800', color: '#1e3a5f' },
  captureOptionSub: { fontSize: 12, color: '#93c5fd' },
  captureOptionSubGallery: { fontSize: 12, color: '#64748b' },
});

const modalStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#1e3a5f', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16,
  },
  title: { fontSize: 18, fontWeight: '800', color: '#fff' },
  closeText: { color: '#93c5fd', fontSize: 15, fontWeight: '600' },
  searchRow: { padding: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  searchInput: {
    borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: '#111827',
    backgroundColor: '#f8fafc',
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  emptyText: { color: '#9ca3af', fontSize: 15 },
  list: { padding: 12 },
  patientRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    borderRadius: 12, padding: 14, marginBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1,
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#dbeafe',
    alignItems: 'center', justifyContent: 'center', marginRight: 14,
  },
  avatarText: { fontSize: 16, fontWeight: '700', color: '#1e3a5f' },
  patientInfo: { flex: 1 },
  patientName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  patientCpf: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  arrow: { fontSize: 22, color: '#d1d5db' },
});
