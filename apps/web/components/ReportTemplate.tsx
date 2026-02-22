'use client';

/**
 * PDF Report template using @react-pdf/renderer for client-side preview.
 * Server-side PDF generation uses ReportLab (backend/app/services/pdf_service.py).
 *
 * Mandatory disclaimer is always rendered in the PDF.
 */
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from '@react-pdf/renderer';

const DISCLAIMER =
  'AVISO IMPORTANTE: Este sistema utiliza inteligência artificial como ferramenta auxiliar de triagem. ' +
  'Os resultados NÃO constituem diagnóstico médico e NÃO substituem a avaliação clínica de profissional ' +
  'habilitado. Decisão diagnóstica e terapêutica é de responsabilidade exclusiva do médico assistente ' +
  '(CFM / Lei 13.787/2018).';

const RISK_COLORS: Record<string, string> = {
  normal: '#16a34a',
  intermediary: '#ca8a04',
  high: '#dc2626',
  inconclusive: '#6b7280',
};

const RISK_LABELS: Record<string, string> = {
  normal: 'NORMAL / BAIXO RISCO',
  intermediary: 'RISCO INTERMEDIÁRIO',
  high: 'ALTO RISCO',
  inconclusive: 'INCONCLUSIVO',
};

const pdfStyles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica', backgroundColor: '#fff' },
  title: { fontSize: 22, fontFamily: 'Helvetica-Bold', color: '#1e3a5f', marginBottom: 4 },
  divider: { borderBottomWidth: 2, borderBottomColor: '#1e3a5f', marginBottom: 16 },
  disclaimer: {
    backgroundColor: '#7f1d1d', padding: 12, marginBottom: 20, borderRadius: 4,
  },
  disclaimerText: { color: '#fff', fontSize: 8, lineHeight: 1.5 },
  sectionTitle: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: '#1e3a5f', marginBottom: 8, marginTop: 16 },
  row: { flexDirection: 'row', marginBottom: 4 },
  label: { fontSize: 9, color: '#6b7280', width: 120 },
  value: { fontSize: 9, color: '#111827', flex: 1 },
  riskBadge: {
    padding: 10, borderRadius: 4, alignItems: 'center', marginBottom: 12,
  },
  riskText: { color: '#fff', fontSize: 16, fontFamily: 'Helvetica-Bold' },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  barLabel: { fontSize: 9, width: 90, color: '#374151' },
  barTrack: { flex: 1, height: 8, backgroundColor: '#f1f5f9', borderRadius: 4 },
  barFill: { height: 8, borderRadius: 4 },
  barValue: { fontSize: 9, width: 36, textAlign: 'right', color: '#374151' },
  footer: { borderTopWidth: 1, borderTopColor: '#e2e8f0', marginTop: 24, paddingTop: 8 },
  footerText: { fontSize: 8, color: '#9ca3af' },
});

interface Props {
  examId: string;
  patientName: string;
  patientCpf: string;
  patientDob: string;
  physicianName: string;
  physicianCrm: string;
  examDate: string;
  riskLevel: string;
  confidenceScore: number;
  classProbs: { normal: number; intermediary: number; high: number };
  clinicalReview?: string;
  notes?: string;
}

export function ReportPdfDocument({
  examId, patientName, patientCpf, patientDob,
  physicianName, physicianCrm, examDate,
  riskLevel, confidenceScore, classProbs,
  clinicalReview, notes,
}: Props) {
  const riskColor = RISK_COLORS[riskLevel] ?? '#6b7280';
  const riskLabel = RISK_LABELS[riskLevel] ?? riskLevel.toUpperCase();

  return (
    <Document title={`CervixAI Laudo ${examId.slice(0, 8)}`}>
      <Page size="A4" style={pdfStyles.page}>
        {/* Header */}
        <Text style={pdfStyles.title}>CervixAI — Laudo de Triagem Cervical</Text>
        <View style={pdfStyles.divider} />

        {/* Mandatory Disclaimer */}
        <View style={pdfStyles.disclaimer}>
          <Text style={pdfStyles.disclaimerText}>{DISCLAIMER}</Text>
        </View>

        {/* Patient Info */}
        <Text style={pdfStyles.sectionTitle}>Dados do Paciente</Text>
        <View style={pdfStyles.row}>
          <Text style={pdfStyles.label}>Nome:</Text>
          <Text style={pdfStyles.value}>{patientName}</Text>
        </View>
        <View style={pdfStyles.row}>
          <Text style={pdfStyles.label}>CPF:</Text>
          <Text style={pdfStyles.value}>{patientCpf}</Text>
        </View>
        <View style={pdfStyles.row}>
          <Text style={pdfStyles.label}>Data de Nascimento:</Text>
          <Text style={pdfStyles.value}>{patientDob}</Text>
        </View>
        <View style={pdfStyles.row}>
          <Text style={pdfStyles.label}>Data do Exame:</Text>
          <Text style={pdfStyles.value}>{examDate}</Text>
        </View>

        {/* AI Result */}
        <Text style={pdfStyles.sectionTitle}>Resultado da Análise por IA</Text>
        <View style={[pdfStyles.riskBadge, { backgroundColor: riskColor }]}>
          <Text style={pdfStyles.riskText}>{riskLabel}</Text>
        </View>

        {/* Probability bars */}
        {Object.entries(classProbs).map(([key, prob]) => (
          <View key={key} style={pdfStyles.barRow}>
            <Text style={pdfStyles.barLabel}>{RISK_LABELS[key] || key}:</Text>
            <View style={pdfStyles.barTrack}>
              <View
                style={[
                  pdfStyles.barFill,
                  {
                    width: `${prob * 100}%`,
                    backgroundColor: key === 'normal' ? '#16a34a' : key === 'intermediary' ? '#ca8a04' : '#dc2626',
                  },
                ]}
              />
            </View>
            <Text style={pdfStyles.barValue}>{(prob * 100).toFixed(1)}%</Text>
          </View>
        ))}

        {/* Notes */}
        {notes && (
          <>
            <Text style={pdfStyles.sectionTitle}>Observações</Text>
            <Text style={{ fontSize: 9, color: '#374151', lineHeight: 1.5 }}>{notes}</Text>
          </>
        )}

        {/* Clinical review */}
        <Text style={pdfStyles.sectionTitle}>Revisão Clínica</Text>
        <Text style={{ fontSize: 9, color: '#374151', lineHeight: 1.5 }}>
          {clinicalReview ?? 'Pendente de revisão clínica pelo médico responsável.'}
        </Text>

        {/* Footer */}
        <View style={pdfStyles.footer}>
          <Text style={pdfStyles.footerText}>
            Profissional: {physicianName} — {physicianCrm}
          </Text>
          <Text style={pdfStyles.footerText}>ID do exame: {examId}</Text>
        </View>
      </Page>
    </Document>
  );
}
