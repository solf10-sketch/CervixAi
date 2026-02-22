'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { examsApi, reportsApi, Exam } from '../../../../lib/api';

const DISCLAIMER =
  'Este sistema utiliza inteligência artificial como ferramenta auxiliar de triagem. ' +
  'Os resultados NÃO constituem diagnóstico médico e NÃO substituem a avaliação clínica ' +
  'de profissional habilitado. Decisão diagnóstica e terapêutica é de responsabilidade ' +
  'exclusiva do médico assistente (CFM / Lei 13.787/2018).';

const RISK_CLASSES: Record<string, string> = {
  normal: 'bg-green-50 border-green-500 text-green-800',
  intermediary: 'bg-yellow-50 border-yellow-500 text-yellow-800',
  high: 'bg-red-50 border-red-500 text-red-800',
  inconclusive: 'bg-gray-50 border-gray-400 text-gray-700',
};
const RISK_LABELS: Record<string, string> = {
  normal: 'NORMAL / BAIXO RISCO',
  intermediary: 'RISCO INTERMEDIÁRIO',
  high: 'ALTO RISCO',
  inconclusive: 'INCONCLUSIVO',
};

export default function ReportPage({ params }: { params: { examId: string } }) {
  const { examId } = params;
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [review, setReview] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    examsApi.get(examId)
      .then((e) => {
        setExam(e);
        if (e.ai_result?.clinical_review) setReview(e.ai_result.clinical_review);
      })
      .finally(() => setLoading(false));
  }, [examId]);

  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      const blob = await reportsApi.download(examId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cervixai_laudo_${examId.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Erro ao baixar o laudo.');
    } finally {
      setDownloading(false);
    }
  };

  const handleSaveReview = async () => {
    if (!review.trim()) return;
    setSaving(true);
    try {
      const updated = await examsApi.review(examId, review);
      setExam(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      alert('Erro ao salvar revisão clínica.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 max-w-4xl">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-100 rounded w-64" />
          <div className="h-48 bg-slate-100 rounded" />
          <div className="h-64 bg-slate-100 rounded" />
        </div>
      </div>
    );
  }

  if (!exam || !exam.ai_result) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-400">Exame não encontrado ou resultado ainda não disponível.</p>
        <Link href="/exams" className="text-[#1e3a5f] hover:underline mt-2 inline-block">← Voltar aos exames</Link>
      </div>
    );
  }

  const riskLevel = exam.ai_result.risk_level;
  const probs = exam.ai_result.class_probabilities;
  const alreadyReviewed = !!exam.ai_result.clinical_review;

  return (
    <div className="p-8 max-w-4xl">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
        <div>
          <nav className="flex items-center gap-2 text-sm text-slate-500 mb-2">
            <Link href="/exams" className="hover:text-[#1e3a5f]">Exames</Link>
            <span>›</span>
            <span className="text-[#1e3a5f] font-semibold font-mono">#{examId.slice(0, 8)}</span>
          </nav>
          <h2 className="text-3xl font-extrabold text-[#1e3a5f]">Laudo do Exame</h2>
          <p className="text-slate-500 mt-1 font-mono text-xs">{examId}</p>
        </div>
        <button
          onClick={handleDownloadPDF}
          disabled={downloading}
          className="btn-primary flex items-center gap-2 disabled:opacity-60"
        >
          {downloading ? '⏳ Gerando...' : '⬇ Baixar PDF'}
        </button>
      </div>

      {/* Mandatory disclaimer */}
      <div className="mb-6 bg-red-900 text-red-50 rounded-xl p-5 flex items-start gap-4">
        <span className="text-2xl mt-0.5">⚠</span>
        <div>
          <p className="font-bold text-sm uppercase tracking-wide mb-1">Aviso Médico Obrigatório</p>
          <p className="text-sm leading-relaxed text-red-100">{DISCLAIMER}</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Exam info */}
        <div className="card">
          <h3 className="text-base font-bold text-[#1e3a5f] mb-4">Dados do Exame</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <InfoRow label="Data do Exame" value={new Date(exam.created_at).toLocaleString('pt-BR')} />
            <InfoRow label="Status" value={exam.status === 'completed' ? 'Concluído' : exam.status} />
            {exam.notes && <InfoRow label="Observações" value={exam.notes} />}
          </div>
        </div>

        {/* AI Result */}
        <div className="card">
          <h3 className="text-base font-bold text-[#1e3a5f] mb-4">Resultado da Análise por IA</h3>

          <div className={`p-5 rounded-xl border-2 text-center mb-6 ${RISK_CLASSES[riskLevel]}`}>
            <p className="text-2xl font-extrabold">{RISK_LABELS[riskLevel]}</p>
            <p className="text-sm mt-1 opacity-75">
              Confiança: {(exam.ai_result.confidence_score * 100).toFixed(1)}% · Modelo {exam.ai_result.model_version}
              {exam.ai_result.inference_time_ms && ` · ${exam.ai_result.inference_time_ms}ms`}
            </p>
          </div>

          <h4 className="text-sm font-bold text-slate-600 mb-3">Distribuição de Probabilidades</h4>
          <div className="space-y-3">
            {Object.entries(probs).map(([key, prob]) => (
              <div key={key}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-600 font-medium">{RISK_LABELS[key] || key}</span>
                  <span className="text-slate-500">{(prob * 100).toFixed(1)}%</span>
                </div>
                <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${prob * 100}%`,
                      backgroundColor: key === 'normal' ? '#16a34a' : key === 'intermediary' ? '#ca8a04' : '#dc2626',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Clinical review */}
        <div className="card">
          <h3 className="text-base font-bold text-[#1e3a5f] mb-3">Revisão Clínica do Médico</h3>
          {alreadyReviewed ? (
            <div className="bg-green-50 rounded-lg p-4 text-sm text-green-800 leading-relaxed">
              <p className="text-xs text-green-600 font-semibold mb-2">
                ✓ Revisado em {exam.ai_result.reviewed_at ? new Date(exam.ai_result.reviewed_at).toLocaleString('pt-BR') : '—'}
              </p>
              {exam.ai_result.clinical_review}
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                value={review}
                onChange={(e) => setReview(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
                rows={4}
                placeholder="Adicione a revisão clínica e conduta proposta..."
              />
              <div className="flex items-center gap-3">
                <button
                  onClick={handleSaveReview}
                  disabled={saving || !review.trim()}
                  className="btn-primary text-sm disabled:opacity-60"
                >
                  {saving ? 'Salvando...' : 'Salvar Revisão Clínica'}
                </button>
                {saved && <span className="text-green-600 text-sm">✓ Salvo com sucesso!</span>}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 pt-4 text-xs text-slate-400">
          <p>ID do exame: <span className="font-mono">{examId}</span></p>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">{label}</p>
      <p className="text-slate-800 mt-0.5">{value}</p>
    </div>
  );
}
