'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { patientsApi, Patient } from '../../../lib/api';

export default function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    patientsApi.list({ limit: 100 }).then(setPatients).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      patientsApi.list({ search: search || undefined, limit: 100 }).then(setPatients);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <div className="p-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-extrabold text-[#1e3a5f]">Pacientes</h2>
          <p className="text-slate-500 mt-1">{patients.length} paciente{patients.length !== 1 ? 's' : ''} encontrado{patients.length !== 1 ? 's' : ''}</p>
        </div>
      </div>

      <div className="mb-6">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome..."
          className="w-full max-w-md border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => <div key={i} className="card animate-pulse h-28 bg-slate-100" />)}
        </div>
      ) : patients.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-5xl mb-4">👤</p>
          <p className="text-slate-400 text-lg">Nenhum paciente {search ? 'encontrado' : 'cadastrado ainda'}.</p>
          {!search && <p className="text-slate-400 text-sm mt-2">Use o aplicativo mobile para cadastrar pacientes.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {patients.map((p) => (
            <Link key={p.id} href={`/patients/${p.id}`}>
              <div className="card hover:shadow-md transition-shadow cursor-pointer">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-sm font-bold text-[#1e3a5f] flex-shrink-0">
                    {p.full_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{p.full_name}</p>
                    <p className="text-xs text-slate-400">{p.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Nasc.: {new Date(p.date_of_birth).toLocaleDateString('pt-BR')}
                </p>
                {p.phone && <p className="text-xs text-slate-400 mt-1">{p.phone}</p>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
