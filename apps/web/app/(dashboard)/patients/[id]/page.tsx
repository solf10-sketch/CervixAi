'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { patientsApi, Patient, Exam } from '../../../../lib/api';

const RISK_CLASSES: Record<string, string> = {
  normal: 'risk-badge risk-normal',
  intermediary: 'risk-badge risk-intermediary',
  high: 'risk-badge risk-high',
  inconclusive: 'risk-badge risk-inconclusive',
};
const RISK_LABELS: Record<string, string> = {
  normal: 'Normal',
  intermediary: 'Intermediário',
  high: 'Alto Risco',
  inconclusive: 'Inconclusivo',
};

export default function PatientDetailPage({ params }: { params: { id: string } }) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    Promise.all([
      patientsApi.get(params.id),
      patientsApi.exams(params.id),
    ]).then(([p, e]) => {
      setPatient(p);
      setExams(e);
    }).catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return (
      <div className="p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-100 rounded w-48" />
          <div className="h-48 bg-slate-100 rounded" />
        </div>
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="p-8 text-center">
        <p className="text-red-600">Paciente não encontrado.</p>
        <Link href="/patients" className="text-[#1e3a5f] hover:underline mt-2 inline-block">Voltar</Link>
      </div>
    );
  }

  return (
    <div className="p-8">
      <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6">
        <Link href="/patients" className="hover:text-[#1e3a5f]">Pacientes</Link>
        <span>›</span>
        <span className="text-[#1e3a5f] font-semibold">{patient.full_name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Patient card */}
        <div className="card">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-2xl font-bold text-[#1e3a5f]">
              {patient.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#1e3a5f]">{patient.full_name}</h2>
              <p className="text-sm text-slate-500">CPF: {patient.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}</p>
            </div>
          </div>
          <div className="space-y-1 text-sm">
            <InfoRow label="Nascimento" value={new Date(patient.date_of_birth).toLocaleDateString('pt-BR')} />
            <InfoRow label="Telefone" value={patient.phone ?? '—'} />
            <InfoRow label="E-mail" value={patient.email ?? '—'} />
          </div>
        </div>

        {/* Exam timeline */}
        <div className="lg:col-span-2 card">
          <h3 className="text-lg font-bold text-[#1e3a5f] mb-6">
            Histórico de Exames ({exams.length})
          </h3>

          {exams.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <p className="text-4xl mb-3">🔬</p>
              <p>Nenhum exame registrado para este paciente.</p>
            </div>
          ) : (
            <div className="relative">
              <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-slate-200" />
              <div className="space-y-6 pl-12">
                {exams.map((exam) => (
                  <div key={exam.id} className="relative">
                    <div className={`absolute -left-8 w-4 h-4 rounded-full border-2 border-white ${
                      exam.ai_result?.risk_level === 'high' ? 'bg-red-500' :
                      exam.ai_result?.risk_level === 'intermediary' ? 'bg-yellow-500' :
                      exam.ai_result?.risk_level === 'normal' ? 'bg-green-500' : 'bg-slate-400'
                    }`} />
                    <div className="bg-slate-50 rounded-lg p-4 border border-slate-100">
                      <div className="flex items-start justify-between flex-wrap gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-700">
                            {new Date(exam.created_at).toLocaleDateString('pt-BR')} às{' '}
                            {new Date(exam.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                          {exam.notes && <p className="text-xs text-slate-500 mt-1">{exam.notes}</p>}
                        </div>
                        <div className="flex items-center gap-2">
                          {exam.ai_result && (
                            <span className={RISK_CLASSES[exam.ai_result.risk_level]}>
                              {RISK_LABELS[exam.ai_result.risk_level]}
                            </span>
                          )}
                          {exam.status === 'completed' && (
                            <Link href={`/reports/${exam.id}`} className="text-xs btn-secondary py-1">
                              Ver Laudo
                            </Link>
                          )}
                        </div>
                      </div>
                      {exam.ai_result && (
                        <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                          <span>Confiança: {(exam.ai_result.confidence_score * 100).toFixed(1)}%</span>
                          <span>Modelo: {exam.ai_result.model_version}</span>
                          {exam.ai_result.reviewed_at && <span className="text-green-600 font-medium">✓ Revisado</span>}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-2 border-b border-slate-100 last:border-0">
      <span className="text-slate-500 font-medium">{label}</span>
      <span className="text-slate-800">{value}</span>
    </div>
  );
}
