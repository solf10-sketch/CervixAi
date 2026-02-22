'use client';

import { useEffect, useState } from 'react';
import { patientsApi, examsApi, Exam } from '../../lib/api';
import { RiskTrendChart } from '../../components/RiskTrendChart';

const RISK_LABELS: Record<string, string> = {
  normal: 'Normal',
  intermediary: 'Intermediário',
  high: 'Alto Risco',
  inconclusive: 'Inconclusivo',
};
const RISK_COLORS: Record<string, string> = {
  normal: '#16a34a',
  intermediary: '#ca8a04',
  high: '#dc2626',
  inconclusive: '#6b7280',
};

function buildTrend(exams: Exam[]) {
  const months: Record<string, { normal: number; intermediary: number; high: number }> = {};
  exams.forEach((e) => {
    if (!e.ai_result) return;
    const d = new Date(e.created_at);
    const key = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
    if (!months[key]) months[key] = { normal: 0, intermediary: 0, high: 0 };
    const rl = e.ai_result.risk_level;
    if (rl === 'normal') months[key].normal++;
    else if (rl === 'intermediary') months[key].intermediary++;
    else if (rl === 'high') months[key].high++;
  });
  return Object.entries(months)
    .slice(-6)
    .map(([month, v]) => ({ month, ...v }));
}

export default function DashboardPage() {
  const [patientCount, setPatientCount] = useState(0);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      patientsApi.list({ limit: 100 }),
      examsApi.list({ limit: 100 }),
    ]).then(([pts, exs]) => {
      setPatientCount(pts.length);
      setExams(exs);
    }).finally(() => setLoading(false));
  }, []);

  const completed = exams.filter((e) => e.status === 'completed');
  const pending = exams.filter((e) => e.status === 'processing' || e.status === 'pending');

  const riskCounts = { normal: 0, intermediary: 0, high: 0, inconclusive: 0 };
  completed.forEach((e) => {
    const rl = e.ai_result?.risk_level;
    if (rl) riskCounts[rl]++;
  });

  const riskDistribution = Object.entries(riskCounts).map(([key, value]) => ({
    name: RISK_LABELS[key],
    value,
    color: RISK_COLORS[key],
  }));

  const trend = buildTrend(exams);

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-3xl font-extrabold text-[#1e3a5f]">Dashboard</h2>
        <p className="text-slate-500 mt-1">Visão geral do sistema de triagem cervical</p>
      </div>

      {/* Disclaimer Banner */}
      <div className="mb-6 bg-red-50 border-l-4 border-red-600 rounded-lg p-4 flex items-start gap-3">
        <span className="text-red-600 text-xl mt-0.5">⚠</span>
        <p className="text-sm text-red-800">
          <strong>Aviso Médico:</strong> Este sistema utiliza IA como ferramenta auxiliar de triagem.
          Os resultados NÃO constituem diagnóstico médico e NÃO substituem avaliação clínica de
          profissional habilitado. (CFM / Lei 13.787/2018)
        </p>
      </div>

      {/* KPI Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card animate-pulse h-24 bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <KpiCard title="Total de Pacientes" value={patientCount} icon="👤" color="bg-blue-50 text-blue-700" />
          <KpiCard title="Total de Exames" value={exams.length} icon="🔬" color="bg-indigo-50 text-indigo-700" />
          <KpiCard title="Em Processamento" value={pending.length} icon="⏳" color="bg-amber-50 text-amber-700" />
          <KpiCard title="Alto Risco" value={riskCounts.high} icon="🚨" color="bg-red-50 text-red-700" />
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card">
          <h3 className="text-lg font-bold text-[#1e3a5f] mb-4">
            Tendência de Risco {trend.length > 0 ? `(${trend.length} meses)` : ''}
          </h3>
          {trend.length > 0 ? (
            <RiskTrendChart data={trend} />
          ) : (
            <div className="flex items-center justify-center h-48 text-slate-400 text-sm">
              Nenhum exame com resultado ainda.
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="text-lg font-bold text-[#1e3a5f] mb-4">Distribuição de Risco</h3>
          {completed.length === 0 ? (
            <div className="text-center text-slate-400 text-sm pt-8">Sem dados ainda.</div>
          ) : (
            <div className="space-y-3">
              {riskDistribution.map((item) => {
                const pct = completed.length > 0 ? Math.round((item.value / completed.length) * 100) : 0;
                return (
                  <div key={item.name}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium text-slate-700">{item.name}</span>
                      <span className="text-slate-500">{item.value} ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: item.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, icon, color }: { title: string; value: number; icon: string; color: string }) {
  return (
    <div className="card flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${color}`}>{icon}</div>
      <div>
        <p className="text-2xl font-extrabold text-slate-800">{value.toLocaleString('pt-BR')}</p>
        <p className="text-sm text-slate-500">{title}</p>
      </div>
    </div>
  );
}
