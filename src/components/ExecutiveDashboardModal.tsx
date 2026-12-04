import React, { useEffect, useState } from 'react';
import {
  X,
  TrendingUp,
  Users,
  HeartHandshake,
  ShieldCheck,
  Printer,
  Award,
  Loader2,
  Dog,
  Cat
} from 'lucide-react';
import { MunicipalStats } from '../types';
import { fetchMunicipalStats } from '../services/petService';
import { formatInt } from '../../src/utils/masks';

interface ExecutiveDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExecutiveDashboardModal: React.FC<ExecutiveDashboardModalProps> = ({
  isOpen,
  onClose
}) => {
  const [stats, setStats] = useState<MunicipalStats | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetchMunicipalStats();
        if (active) setStats(res);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const total = stats?.total || 0;
  const caninos = stats?.caninos || 0;
  const felinos = stats?.felinos || 0;
  const femeas = stats?.femeas || 0;
  const machos = stats?.machos || 0;

  const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
  const caesPct = pct(caninos, total);
  const gatosPct = pct(felinos, total);
  const femeasPct = pct(femeas, total);
  const machosPct = pct(machos, total);
  const economiaSocialTotal = total * 550;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-[#FAF8F5] rounded-2xl overflow-hidden border border-slate-200 shadow-2xl my-auto max-h-[92vh] flex flex-col">
        {/* Cabeçalho limpo */}
        <div className="bg-[#0D6838] px-5 sm:px-6 py-4 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/brasao_itaiopolis.png"
              alt="Brasão de Itaiópolis"
              className="h-10 w-auto object-contain bg-white rounded-xl p-1 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wider font-semibold text-emerald-200 truncate">
                Prefeitura de Itaiópolis • Zoonoses
              </p>
              <h2 className="text-base sm:text-xl font-extrabold text-white truncate">
                Indicadores Municipais
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar indicadores"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-5 sm:p-7 space-y-5 overflow-y-auto">
          {loading || !stats ? (
            <div className="py-16 flex flex-col items-center justify-center text-slate-600 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#0D6838]" />
              <p className="text-sm font-bold">Calculando indicadores oficiais...</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Animais Registrados
                    </span>
                    <Award className="w-5 h-5 text-[#0D6838] shrink-0" />
                  </div>
                  <div className="mt-3">
                    <span className="text-2xl sm:text-3xl font-black text-slate-900">
                      {formatInt(total)}
                    </span>
                    <span className="text-xs text-[#0D6838] font-semibold block mt-1">
                      {formatInt(stats.microchipados)} microchipados
                    </span>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Economia Social
                    </span>
                    <HeartHandshake className="w-5 h-5 text-amber-600 shrink-0" />
                  </div>
                  <div className="mt-3">
                    <span className="text-lg sm:text-xl font-black text-[#0D6838] block break-words">
                      {economiaSocialTotal.toLocaleString('pt-BR', {
                        style: 'currency',
                        currency: 'BRL',
                        maximumFractionDigits: 0
                      })}
                    </span>
                    <span className="text-xs text-slate-500 font-medium block mt-1">
                      Economia estimada às famílias
                    </span>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Espécies
                    </span>
                    <TrendingUp className="w-5 h-5 text-[#0B4F8A] shrink-0" />
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700 flex items-center gap-1">
                        <Dog className="w-3.5 h-3.5 text-[#0B4F8A]" /> Cães:
                      </span>
                      <span className="text-slate-900">
                        {formatInt(caninos)} ({caesPct}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden flex">
                      <div className="bg-[#0B4F8A] h-full" style={{ width: `${caesPct}%` }} />
                      <div className="bg-amber-400 h-full" style={{ width: `${gatosPct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700 flex items-center gap-1">
                        <Cat className="w-3.5 h-3.5 text-amber-600" /> Gatos:
                      </span>
                      <span className="text-amber-700">
                        {formatInt(felinos)} ({gatosPct}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Controle Populacional
                    </span>
                    <ShieldCheck className="w-5 h-5 text-[#0D6838] shrink-0" />
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-rose-700">Fêmeas:</span>
                      <span className="text-slate-900">
                        {formatInt(femeas)} ({femeasPct}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden flex">
                      <div className="bg-rose-500 h-full" style={{ width: `${femeasPct}%` }} />
                      <div className="bg-slate-400 h-full" style={{ width: `${machosPct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">Machos:</span>
                      <span className="text-slate-900">
                        {formatInt(machos)} ({machosPct}%)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-4">
                    <Users className="w-4 h-4 text-[#0D6838]" />
                    <span>Comunidades com Maior Atendimento</span>
                  </h4>
                  <div className="space-y-3">
                    {stats.topBairros.map((item) => {
                      const bPct = pct(item.total, total);
                      return (
                        <div key={item.bairro}>
                          <div className="flex justify-between gap-2 text-xs font-semibold mb-1">
                            <span className="text-slate-700 truncate">{item.bairro}</span>
                            <span className="text-slate-600 font-bold shrink-0">
                              {formatInt(item.total)} pets ({bPct}%)
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                            <div
                              className="bg-[#0D6838] h-full rounded-full"
                              style={{ width: `${Math.max(bPct, 4)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-emerald-50/70 p-6 rounded-2xl border border-emerald-200 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#0D6838]">
                      Saúde Única (One Health)
                    </span>
                    <h4 className="text-base font-extrabold text-slate-900 mt-1">
                      Metas de Bem-Estar Animal
                    </h4>
                    <ul className="text-xs sm:text-sm text-slate-700 mt-3 space-y-2 leading-relaxed">
                      <li className="flex items-start gap-2">
                        <span className="text-[#0D6838] font-bold">•</span>
                        <span>Identificação por microchip alinhada ao SinPatinhas.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-[#0D6838] font-bold">•</span>
                        <span>Prevenção de zoonoses e redução do abandono em vias públicas.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-[#0D6838] font-bold">•</span>
                        <span>Triagem prioritária para famílias inscritas no CadÚnico/NIS.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-5 pt-4 border-t border-emerald-200 flex items-center justify-between gap-2">
                    <span className="text-xs text-emerald-900 font-semibold">Prefeitura de Itaiópolis</span>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0D6838] hover:bg-[#084725] transition-colors flex items-center gap-1.5"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Imprimir Relatório</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
