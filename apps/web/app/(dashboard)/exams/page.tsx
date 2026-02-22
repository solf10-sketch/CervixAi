'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { examsApi, Exam } from '../../../lib/api';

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
const STATUS_CLASSES: Record<string, string> = {
  completed: 'text-green-600 bg-green-50',
  processing: 'text-yellow-600 bg-yellow-50',
  pending: 'text-slate-600 bg-slate-100',
  failed: 'text-red-600 bg-red-50',
};
const STATUS_LABELS: Record<string, string> = {
  completed: 'Concluído',
  processing: 'Processando',
  pending: 'Pendente',
  failed: 'Falhou',
};

export default function ExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    examsApi.list({ limit: 100 }).then(setExams).finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-8">
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold text-[#1e3a5f]">Exames</h2>
        <p className="text-slate-500 mt-1">Todos os exames colposcópicos registrados</p>
      </div>

      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-6 py-3 font-semibold text-slate-600">Data</th>
                <th className="text-left px-6 py-3 font-semibold text-slate-600">Paciente</th>
                <th className="text-left px-6 py-3 font-semibold text-slate-600">Status</th>
                <th className="text-left px-6 py-3 font-semibold text-slate-600">Risco</th>
                <th className="text-left px-6 py-3 font-semibold text-slate-600">Confiança</th>
                <th className="text-left px-6 py-3 font-semibold text-slate-600">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}>
                    {[...Array(6)].map((_, j) => (
                      <td key={j} className="px-6 py-4"><div className="animate-pulse h-4 bg-slate-100 rounded" /></td>
                    ))}
                  </tr>
                ))
              ) : exams.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-slate-400">
                    Nenhum exame registrado ainda
                  </td>
                </tr>
              ) : (
                exams.map((exam) => (
                  <tr key={exam.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-medium">{new Date(exam.created_at).toLocaleDateString('pt-BR')}</p>
                      <p className="text-slate-400 text-xs">{new Date(exam.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
                    </td>
                    <td className="px-6 py-4">
                      <Link href={`/patients/${exam.patient_id}`} className="font-medium text-[#1e3a5f] hover:underline font-mono text-xs">
                        {exam.patient_id.slice(0, 8)}…
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_CLASSES[exam.status]}`}>
                        {STATUS_LABELS[exam.status] ?? exam.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {exam.ai_result
                        ? <span className={RISK_CLASSES[exam.ai_result.risk_level]}>{RISK_LABELS[exam.ai_result.risk_level]}</span>
                        : <span className="text-slate-400">—</span>
                      }
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      {exam.ai_result ? `${(exam.ai_result.confidence_score * 100).toFixed(1)}%` : '—'}
                    </td>
                    <td className="px-6 py-4">
                      {exam.status === 'completed' && (
                        <Link href={`/reports/${exam.id}`} className="text-[#1e3a5f] hover:underline font-medium text-xs">
                          Ver Laudo
                        </Link>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
