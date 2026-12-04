import React, { useState, useEffect, useCallback } from 'react';
import {
  fetchAdminPetsPaginated,
  exportFilteredPetsForCsv,
  updatePetStatus
} from '../services/petService';
import {
  fetchCastrationRequests,
  updateCastrationStatus
} from '../services/castrationService';
import { PetRegistration, CastrationRequest } from '../types';
import { BAIRROS_ITAIOPOLIS } from '../constants/bairros';
import { useToast } from '../contexts/ToastContext';
import { PetCategoryBadge } from './PetCategoryBadge';
import { formatInt } from '../utils/masks';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { ActionInputModal } from './common/ActionInputModal';
import { PetAdminEditModal } from './vet/PetAdminEditModal';
import { VaccineEntryModal } from './vet/VaccineEntryModal';
import { MuralModerationPanel } from './vet/MuralModerationPanel';
import { VetTeamApprovalPanel } from './vet/VetTeamApprovalPanel';
import { fetchAdminMuralNotices } from '../services/muralService';
import { useAuth } from '../contexts/AuthContext';
import {
  Search,
  CheckCircle2,
  XCircle,
  Syringe,
  PawPrint,
  Eye,
  FileSpreadsheet,
  Phone,
  Calendar,
  Flame,
  Check,
  Camera,
  Pencil,
  ShieldCheck,
  AlertTriangle,
  Landmark,
  Smartphone,
  Megaphone,
  Stethoscope
} from 'lucide-react';

interface AdminDashboardProps {
  onOpenPetCard: (pet: PetRegistration) => void;
}

type PromptActionState =
  | { type: 'reject-pet'; pet: PetRegistration }
  | { type: 'schedule-castration'; req: CastrationRequest }
  | { type: 'reject-castration'; req: CastrationRequest }
  | null;

const STATUS_BADGE_MAP: Record<PetRegistration['status'], { label: string; className: string }> = {
  concluido: {
    label: 'Concluído',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200'
  },
  aprovado: {
    label: 'Aprovado',
    className: 'bg-teal-50 text-teal-800 border-teal-200'
  },
  rejeitado: {
    label: 'Retificação',
    className: 'bg-rose-50 text-rose-800 border-rose-200'
  },
  pendente: {
    label: 'Pendente',
    className: 'bg-amber-50 text-amber-800 border-amber-200'
  }
};

const CASTRATION_STATUS_MAP: Record<CastrationRequest['status'], { label: string; className: string }> = {
  pendente: {
    label: 'Em Análise',
    className: 'bg-amber-50 text-amber-800 border-amber-200'
  },
  aprovado: {
    label: 'Aprovado',
    className: 'bg-sky-50 text-sky-800 border-sky-200'
  },
  agendado: {
    label: 'Agendado',
    className: 'bg-teal-50 text-teal-800 border-teal-200'
  },
  concluido: {
    label: 'Concluído',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200'
  },
  rejeitado: {
    label: 'Pendência',
    className: 'bg-rose-50 text-rose-800 border-rose-200'
  }
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onOpenPetCard }) => {
  const { showToast } = useToast();
  const { fetchPendingVetRequests } = useAuth();

  const [activeTab, setActiveTab] = useState<'animais' | 'castracoes' | 'mural' | 'equipe'>('animais');
  const [pendingMuralCount, setPendingMuralCount] = useState(0);
  const [pendingVetCount, setPendingVetCount] = useState(0);

  // Base de Animais (Paginada no Servidor)
  const [pets, setPets] = useState<PetRegistration[]>([]);
  const [totalFilteredPets, setTotalFilteredPets] = useState(0);
  const [metrics, setMetrics] = useState({ total: 0, pendentes: 0, microchipados: 0, alertas: 0 });
  const [loading, setLoading] = useState(true);

  // Filtros de Animais
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBairro, setSelectedBairro] = useState('Todos');
  const [selectedStatus, setSelectedStatus] = useState('Todos');
  const [selectedEspecie, setSelectedEspecie] = useState<'Todos' | 'Canino' | 'Felino'>('Todos');
  const [selectedOrigem, setSelectedOrigem] = useState<'Todos' | 'mutirao' | 'online'>('Todos');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  // Solicitações de Castração
  const [castrationRequests, setCastrationRequests] = useState<CastrationRequest[]>([]);
  const [loadingCastrations, setLoadingCastrations] = useState(false);
  const [castrationSearch, setCastrationSearch] = useState('');
  const [castrationFilterNis, setCastrationFilterNis] = useState<'todos' | 'cadunico' | 'sem_nis'>('todos');
  const [castrationFilterStatus, setCastrationFilterStatus] = useState<string>('todos');

  // Scanner e modais compartilhados
  const [isSearchScannerOpen, setIsSearchScannerOpen] = useState(false);
  const [vaccineModalPet, setVaccineModalPet] = useState<PetRegistration | null>(null);
  const [editPetModal, setEditPetModal] = useState<PetRegistration | null>(null);

  // Modal de Ação (substitui prompt)
  const [promptAction, setPromptAction] = useState<PromptActionState>(null);

  const loadAllPets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminPetsPaginated({
        search: searchTerm,
        bairro: selectedBairro,
        status: selectedStatus,
        especie: selectedEspecie,
        origem: selectedOrigem,
        page: currentPage,
        pageSize: itemsPerPage
      });
      setPets(res.items);
      setTotalFilteredPets(res.totalCount);
      setMetrics(res.metrics);
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Erro ao carregar animais.', 'error');
    } finally {
      setLoading(false);
    }
  }, [
    searchTerm,
    selectedBairro,
    selectedStatus,
    selectedEspecie,
    selectedOrigem,
    currentPage,
    showToast
  ]);

  const loadCastrations = useCallback(async () => {
    setLoadingCastrations(true);
    try {
      const data = await fetchCastrationRequests();
      setCastrationRequests(data);
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Erro ao carregar solicitações.', 'error');
    } finally {
      setLoadingCastrations(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAllPets();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadAllPets]);

  useEffect(() => {
    void loadCastrations();
    void fetchAdminMuralNotices()
      .then((list) => setPendingMuralCount(list.filter((n) => n.statusAprovacao === 'pendente').length))
      .catch(() => {});
    void fetchPendingVetRequests()
      .then((list) => setPendingVetCount(list.filter((v) => v.vetStatus === 'pendente').length))
      .catch(() => {});
  }, [loadCastrations, fetchPendingVetRequests]);

  const totalPages = Math.max(1, Math.ceil(totalFilteredPets / itemsPerPage));

  // Métricas de Castração
  const totalCastracoes = castrationRequests.length;
  const cadUnicoCount = castrationRequests.filter((r) => r.prioridadeCadUnico).length;
  const pendentesCastracoesCount = castrationRequests.filter((r) => r.status === 'pendente').length;
  const agendadasCastracoesCount = castrationRequests.filter((r) => r.status === 'agendado').length;

  const filteredCastrations = castrationRequests.filter((req) => {
    const term = castrationSearch.toLowerCase();
    const matchSearch =
      !term ||
      req.id.toLowerCase().includes(term) ||
      req.nomeAnimal.toLowerCase().includes(term) ||
      (req.nomeTutor || '').toLowerCase().includes(term) ||
      (req.bairro || '').toLowerCase().includes(term) ||
      (req.nis || '').includes(term);

    const matchNis =
      castrationFilterNis === 'todos' ||
      (castrationFilterNis === 'cadunico' && req.prioridadeCadUnico) ||
      (castrationFilterNis === 'sem_nis' && !req.prioridadeCadUnico);

    const matchStatus = castrationFilterStatus === 'todos' || req.status === castrationFilterStatus;
    return matchSearch && matchNis && matchStatus;
  });

  const handleApprove = async (pet: PetRegistration) => {
    try {
      await updatePetStatus(pet.id, 'aprovado');
      showToast(`${pet.nomeAnimal} homologado com sucesso!`, 'success');
      await loadAllPets();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao homologar pet.', 'error');
    }
  };

  const handleCompleteCastration = async (req: CastrationRequest) => {
    try {
      await updateCastrationStatus(req.id, 'concluido');
      showToast(`Castração ${req.id} (${req.nomeAnimal}) marcada como concluída!`, 'success');
      await loadCastrations();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao atualizar solicitação.', 'error');
    }
  };

  const handlePromptConfirm = async (val: string) => {
    if (!promptAction) return;
    try {
      if (promptAction.type === 'reject-pet') {
        await updatePetStatus(promptAction.pet.id, 'rejeitado', val);
        showToast(`Retificação solicitada para ${promptAction.pet.nomeAnimal}.`, 'info');
        await loadAllPets();
      } else if (promptAction.type === 'schedule-castration') {
        const formatted = val.includes('T')
          ? new Date(val).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
          : val;
        await updateCastrationStatus(promptAction.req.id, 'agendado', {
          dataAgendamento: formatted
        });
        showToast(`Mutirão agendado para ${formatted}!`, 'success');
        await loadCastrations();
      } else if (promptAction.type === 'reject-castration') {
        await updateCastrationStatus(promptAction.req.id, 'rejeitado', { motivo: val });
        showToast(`Solicitação ${promptAction.req.id} atualizada com pendência.`, 'info');
        await loadCastrations();
      }
      setPromptAction(null);
    } catch (err: any) {
      showToast(err?.message || 'Não foi possível concluir a ação.', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      if (activeTab === 'animais') {
        const list = await exportFilteredPetsForCsv({
          search: searchTerm,
          bairro: selectedBairro,
          status: selectedStatus,
          especie: selectedEspecie,
          origem: selectedOrigem
        });
        const csvBody = list
          .map((p) =>
            [p.id, p.nomeAnimal, p.especie, p.microchip || '', p.nomeTutor, p.bairro, p.status]
              .map(esc)
              .join(',')
          )
          .join('\n');
        const blob = new Blob([`"ID","Animal","Espécie","Microchip","Tutor","Bairro","Status"\n${csvBody}`], {
          type: 'text/csv;charset=utf-8;'
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `relatorio_itapet_animais_${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const csvBody = filteredCastrations
          .map((r) =>
            [
              r.id,
              r.nomeAnimal,
              r.especie,
              r.sexo,
              r.nomeTutor || '',
              r.nis || 'Não informado',
              r.prioridadeCadUnico ? 'SIM' : 'NÃO',
              r.bairro,
              r.status,
              r.dataAgendamento || ''
            ]
              .map(esc)
              .join(',')
          )
          .join('\n');
        const blob = new Blob(
          [`"Ticket","Animal","Espécie","Sexo","Tutor","NIS","Prioridade CadÚnico","Bairro","Status","Agendamento"\n${csvBody}`],
          { type: 'text/csv;charset=utf-8;' }
        );
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `relatorio_itapet_castracoes_${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }
      showToast('Relatório CSV exportado!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Erro ao exportar CSV.', 'error');
    }
  };

  return (
    <div className="space-y-6 py-5 sm:py-6 font-sans">
      {/* Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0B4F8A] via-[#0B5A7A] to-[#0D6838] text-white p-5 sm:p-7 shadow-sm border border-slate-200/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div className="p-1.5 rounded-xl bg-white shadow-xs shrink-0">
              <img src="/logo.png" alt="ItaPet Itaiópolis" className="w-11 h-11 sm:w-12 sm:h-12 object-contain" />
            </div>
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-emerald-100 text-xs font-semibold border border-white/20 uppercase tracking-wide">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                <span>Painel Técnico Veterinário</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Gestão Animal e Zoonoses
              </h1>
              <p className="text-xs sm:text-sm text-sky-100 max-w-xl leading-relaxed">
                Base unificada com <strong>{formatInt(metrics.total)} registros</strong>, implantação de microchip, triagem CadÚnico/NIS e averbação clínica.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 transition-colors shadow-xs flex items-center justify-center gap-2 shrink-0 self-start sm:self-auto"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#0D6838]" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* Abas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 p-1.5 bg-white border border-slate-200 rounded-2xl shadow-xs">
        <button
          type="button"
          onClick={() => {
            setActiveTab('animais');
            setCurrentPage(1);
          }}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${
            activeTab === 'animais'
              ? 'bg-[#0D6838] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <PawPrint className="w-4 h-4 shrink-0" />
          <span className="truncate">Animais ({formatInt(metrics.total)})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('castracoes')}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${
            activeTab === 'castracoes'
              ? 'bg-[#0B4F8A] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Flame className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="truncate">Castrações ({formatInt(totalCastracoes)})</span>
          {cadUnicoCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-300 text-slate-950 shrink-0">
              {cadUnicoCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('mural')}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${
            activeTab === 'mural'
              ? 'bg-rose-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Megaphone className="w-4 h-4 shrink-0" />
          <span className="truncate">Mural Perdidos</span>
          {pendingMuralCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-300 text-slate-950 shrink-0">
              {pendingMuralCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('equipe')}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${
            activeTab === 'equipe'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Stethoscope className="w-4 h-4 shrink-0" />
          <span className="truncate">Equipe & ONGs</span>
          {pendingVetCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-sky-200 text-sky-950 shrink-0">
              {pendingVetCount}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'mural' ? (
        <MuralModerationPanel onPendingCountChange={setPendingMuralCount} />
      ) : activeTab === 'equipe' ? (
        <VetTeamApprovalPanel onPendingCountChange={setPendingVetCount} />
      ) : activeTab === 'animais' ? (
        <>
          {/* Cards de Métricas + Clique para Filtrar Fila */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => {
                setSelectedStatus('Todos');
                setSelectedOrigem('Todos');
                setCurrentPage(1);
              }}
              className={`p-4 sm:p-5 rounded-2xl bg-white border shadow-sm text-left transition-all ${
                selectedStatus === 'Todos' && selectedOrigem === 'Todos'
                  ? 'border-[#0B4F8A] ring-1 ring-[#0B4F8A]'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Total de Animais</p>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{formatInt(metrics.total)}</p>
              <p className="text-xs text-slate-500 mt-0.5">Toque para ver todos</p>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedOrigem('online');
                setSelectedStatus('Todos');
                setCurrentPage(1);
              }}
              className={`p-4 sm:p-5 rounded-2xl bg-white border shadow-sm text-left transition-all ${
                selectedOrigem === 'online'
                  ? 'border-[#0D6838] ring-1 ring-[#0D6838]'
                  : 'border-emerald-200 hover:border-emerald-300'
              }`}
            >
              <p className="text-xs font-bold text-emerald-700 uppercase tracking-wide">Microchipados</p>
              <p className="text-2xl sm:text-3xl font-bold text-[#0D6838] mt-1">{formatInt(metrics.microchipados)}</p>
              <p className="text-xs text-emerald-700 mt-0.5">Filtrar cadastros online</p>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedStatus('pendente');
                setSelectedOrigem('Todos');
                setCurrentPage(1);
              }}
              className={`p-4 sm:p-5 rounded-2xl bg-white border shadow-sm text-left transition-all ${
                selectedStatus === 'pendente'
                  ? 'border-amber-500 ring-1 ring-amber-500 bg-amber-50/40'
                  : 'border-amber-200 hover:border-amber-300'
              }`}
            >
              <p className="text-xs font-bold text-amber-700 uppercase tracking-wide">Aguardando Revisão</p>
              <p className="text-2xl sm:text-3xl font-bold text-amber-800 mt-1">{formatInt(metrics.pendentes)}</p>
              <p className="text-xs text-amber-700 mt-0.5">Toque para abrir a fila</p>
            </button>

            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-rose-200 shadow-sm">
              <p className="text-xs font-bold text-rose-700 uppercase tracking-wide">Alertas Auditoria</p>
              <p className="text-2xl sm:text-3xl font-bold text-rose-800 mt-1">{formatInt(metrics.alertas)}</p>
              <p className="text-xs text-rose-700 mt-0.5">Chips duplicados</p>
            </div>
          </div>

          {/* Barra de Filtros */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="flex flex-1 gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Buscar chip, pet ou tutor..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 text-base focus:border-[#0D6838] focus:bg-white outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsSearchScannerOpen(true)}
                  title="Ler etiqueta ou QR Code pela câmera"
                  className="min-h-[44px] px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#0D6838] font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  <span className="hidden sm:inline text-xs">Ler Código</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={selectedBairro}
                  onChange={(e) => {
                    setSelectedBairro(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-800 focus:bg-white focus:border-[#0D6838] outline-none"
                >
                  <option value="Todos">Bairro: Todos</option>
                  {BAIRROS_ITAIOPOLIS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedStatus}
                  onChange={(e) => {
                    setSelectedStatus(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-800 focus:bg-white focus:border-[#0D6838] outline-none"
                >
                  <option value="Todos">Status: Todos</option>
                  <option value="pendente">Pendentes</option>
                  <option value="aprovado">Aprovados</option>
                  <option value="concluido">Concluídos / Mutirão</option>
                  <option value="rejeitado">Retificação / Rejeitados</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase mb-1.5">Espécie</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'Todos', label: 'Todos' },
                    { key: 'Canino', label: 'Cães' },
                    { key: 'Felino', label: 'Gatos' }
                  ].map((esp) => (
                    <button
                      type="button"
                      key={esp.key}
                      onClick={() => {
                        setSelectedEspecie(esp.key as 'Todos' | 'Canino' | 'Felino');
                        setCurrentPage(1);
                      }}
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                        selectedEspecie === esp.key
                          ? 'bg-[#0D6838] text-white border-[#0D6838]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {esp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-slate-500 uppercase mb-1.5">Origem</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'Todos', label: 'Todos', Icon: PawPrint },
                    { key: 'mutirao', label: 'Mutirão', Icon: Landmark },
                    { key: 'online', label: 'Online', Icon: Smartphone }
                  ].map(({ key, label, Icon }) => (
                    <button
                      type="button"
                      key={key}
                      onClick={() => {
                        setSelectedOrigem(key as 'Todos' | 'mutirao' | 'online');
                        setCurrentPage(1);
                      }}
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors inline-flex items-center justify-center gap-1.5 ${
                        selectedOrigem === key
                          ? 'bg-[#0B4F8A] text-white border-[#0B4F8A]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-medium text-slate-500 pt-2 border-t border-slate-100">
              <span>
                <strong className="text-slate-800">{formatInt(totalFilteredPets)}</strong> animais encontrados
              </span>
              <span>
                Página {currentPage} de {totalPages}
              </span>
            </div>
          </div>

          {/* VISÃO MOBILE (Cards Verticais) */}
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 font-semibold text-slate-500">
                Carregando animais...
              </div>
            ) : pets.length > 0 ? (
              pets.map((pet) => {
                const statusBadge = STATUS_BADGE_MAP[pet.status];
                return (
                  <div
                    key={pet.id}
                    className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0D6838] flex items-center justify-center shrink-0">
                          <PawPrint className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-base text-slate-900 truncate">{pet.nomeAnimal}</h3>
                          <p className="text-xs text-slate-500 truncate">
                            {pet.especie} • {pet.raca || 'SRD'} • {pet.nomeTutor || 'Sem tutor'}
                          </p>
                        </div>
                      </div>
                      <PetCategoryBadge pet={pet} size="sm" />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                      <span className="font-mono font-semibold text-slate-900">
                        Chip: {pet.microchip || 'Pendente'}
                      </span>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold border ${statusBadge.className}`}>
                        {statusBadge.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {pet.status === 'pendente' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleApprove(pet)}
                            className="min-h-[44px] rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 font-semibold text-xs flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Aprovar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPromptAction({ type: 'reject-pet', pet })}
                            className="min-h-[44px] rounded-xl bg-rose-50 text-rose-900 border border-rose-200 font-semibold text-xs flex items-center justify-center gap-1.5"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Retificar</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditPetModal(pet)}
                        className="min-h-[44px] rounded-xl bg-sky-50 text-[#0B4F8A] border border-sky-200 font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <Pencil className="w-4 h-4" />
                        <span>Atender / Chip</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVaccineModalPet(pet)}
                        className="min-h-[44px] rounded-xl bg-amber-50 text-amber-900 border border-amber-200 font-semibold text-xs flex items-center justify-center gap-1.5"
                      >
                        <Syringe className="w-4 h-4" />
                        <span>Vacina</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPetCard(pet)}
                        className="col-span-2 min-h-[44px] rounded-xl bg-[#0D6838] text-white font-semibold text-xs flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Ver Carteirinha</span>
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-10 text-center bg-white rounded-2xl border border-slate-200 font-semibold text-slate-500">
                Nenhum animal encontrado.
              </div>
            )}
          </div>

          {/* VISÃO DESKTOP (Tabela Completa) */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-xs">
                    <th className="py-3.5 px-4">Animal</th>
                    <th className="py-3.5 px-4">Origem</th>
                    <th className="py-3.5 px-4">Espécie / Raça</th>
                    <th className="py-3.5 px-4">Microchip</th>
                    <th className="py-3.5 px-4">Tutor</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-14 text-center text-slate-500 font-semibold">
                        Carregando registros...
                      </td>
                    </tr>
                  ) : pets.length > 0 ? (
                    pets.map((pet) => {
                      const statusBadge = STATUS_BADGE_MAP[pet.status];
                      return (
                        <tr key={pet.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0D6838] flex items-center justify-center shrink-0">
                                <PawPrint className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="font-bold text-slate-900 leading-tight">{pet.nomeAnimal}</p>
                                {pet.alertaDuplicidadeMicrochip && (
                                  <span className="inline-flex items-center gap-1 text-xs text-rose-600 font-semibold">
                                    <AlertTriangle className="w-3 h-3" />
                                    <span>Chip duplicado</span>
                                  </span>
                                )}
                                {pet.desaparecido && (
                                  <span className="inline-flex items-center gap-1 text-xs text-rose-700 font-semibold ml-1">
                                    <Megaphone className="w-3 h-3" />
                                    <span>Desaparecido</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <PetCategoryBadge pet={pet} size="sm" />
                          </td>

                          <td className="py-3 px-4 text-xs text-slate-600">
                            <span className="font-semibold text-slate-800">{pet.especie}</span> • {pet.raca || 'SRD'}
                          </td>

                          <td className="py-3 px-4 font-mono">
                            {pet.microchip ? (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-900 font-semibold border border-slate-200 text-xs select-all">
                                {pet.microchip}
                              </span>
                            ) : (
                              <span className="text-amber-700 font-sans font-semibold text-xs">Pendente</span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-xs">
                            <p className="font-semibold text-slate-900">{pet.nomeTutor || 'Não informado'}</p>
                            <p className="text-slate-500">{pet.bairro || 'Itaiópolis'}</p>
                          </td>

                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusBadge.className}`}
                            >
                              {statusBadge.label}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {pet.status === 'pendente' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleApprove(pet)}
                                    title="Homologar"
                                    className="min-h-[44px] min-w-[44px] p-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 flex items-center justify-center"
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPromptAction({ type: 'reject-pet', pet })}
                                    title="Solicitar Retificação"
                                    className="min-h-[44px] min-w-[44px] p-2 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 flex items-center justify-center"
                                  >
                                    <XCircle className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => setEditPetModal(pet)}
                                title="Atender Ficha, Implantar Chip e Vacina"
                                className="min-h-[44px] px-3 py-2 rounded-xl bg-sky-50 text-[#0B4F8A] border border-sky-200 hover:bg-sky-100 font-bold flex items-center gap-1.5 text-xs"
                              >
                                <Pencil className="w-4 h-4" />
                                <span>Atender</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setVaccineModalPet(pet)}
                                title="Lançar Vacina"
                                className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 font-semibold flex items-center gap-1.5 text-xs"
                              >
                                <Syringe className="w-4 h-4" />
                                <span>Vacina</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenPetCard(pet)}
                                title="Ver Carteirinha"
                                className="min-h-[44px] min-w-[44px] p-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 flex items-center justify-center"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500 font-semibold">
                        Nenhum animal encontrado com os filtros selecionados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-200 text-xs shadow-xs">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold text-slate-800 disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="font-semibold text-slate-600">
                Página {currentPage} de {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold text-slate-800 disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          )}
        </>
      ) : (
        /* ABA DE TRIAGEM DE CASTRAÇÃO */
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-emerald-200 shadow-sm">
              <p className="text-xs font-bold text-emerald-700 uppercase tracking-wide">Total Solicitações</p>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{formatInt(totalCastracoes)}</p>
            </div>
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-amber-200 shadow-sm">
              <p className="text-xs font-bold text-amber-800 uppercase tracking-wide">Prioridade CadÚnico</p>
              <p className="text-2xl sm:text-3xl font-bold text-amber-900 mt-1">{formatInt(cadUnicoCount)}</p>
            </div>
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Aguardando Triagem</p>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{formatInt(pendentesCastracoesCount)}</p>
            </div>
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-teal-200 shadow-sm">
              <p className="text-xs font-bold text-teal-700 uppercase tracking-wide">Agendadas</p>
              <p className="text-2xl sm:text-3xl font-bold text-teal-900 mt-1">{formatInt(agendadasCastracoesCount)}</p>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar ticket, animal, tutor ou NIS..."
                  value={castrationSearch}
                  onChange={(e) => setCastrationSearch(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
                />
              </div>

              <select
                value={castrationFilterNis}
                onChange={(e) => setCastrationFilterNis(e.target.value as 'todos' | 'cadunico' | 'sem_nis')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-800 focus:bg-white focus:border-[#0D6838] outline-none"
              >
                <option value="todos">Prioridade: Todas</option>
                <option value="cadunico">CadÚnico / NIS</option>
                <option value="sem_nis">Fila Geral</option>
              </select>

              <select
                value={castrationFilterStatus}
                onChange={(e) => setCastrationFilterStatus(e.target.value)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-800 focus:bg-white focus:border-[#0D6838] outline-none"
              >
                <option value="todos">Status: Todos</option>
                <option value="pendente">Pendente</option>
                <option value="agendado">Agendado</option>
                <option value="concluido">Concluído</option>
                <option value="rejeitado">Rejeitado</option>
              </select>
            </div>
          </div>

          {/* Mobile Cards Castrações */}
          <div className="md:hidden space-y-3">
            {loadingCastrations ? (
              <div className="p-10 text-center bg-white rounded-2xl border border-slate-200 font-semibold text-slate-500">
                Carregando fila de castração...
              </div>
            ) : filteredCastrations.length > 0 ? (
              filteredCastrations.map((req) => {
                const statusBadge = CASTRATION_STATUS_MAP[req.status];
                return (
                  <div
                    key={req.id}
                    className={`p-4 rounded-2xl bg-white border shadow-xs space-y-3 ${
                      req.prioridadeCadUnico ? 'border-amber-300' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-800">
                        {req.id}
                      </span>
                      {req.prioridadeCadUnico ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 font-semibold text-xs">
                          <Flame className="w-3.5 h-3.5 text-amber-600" />
                          <span>CadÚnico</span>
                        </span>
                      ) : (
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold text-xs border ${statusBadge.className}`}>
                          {statusBadge.label}
                        </span>
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-base text-slate-900 flex items-center gap-1.5">
                        <PawPrint className="w-4 h-4 text-[#0D6838] shrink-0" />
                        <span>{req.nomeAnimal}</span>
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {req.especie} • {req.sexo} • {req.bairro}
                      </p>
                      <p className="text-xs text-slate-700 font-medium mt-1.5">
                        Tutor: <strong>{req.nomeTutor || 'Munícipe'}</strong> •{' '}
                        <a
                          href={`https://wa.me/55${req.telefone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#0D6838] font-semibold underline"
                        >
                          {req.telefone}
                        </a>
                      </p>
                      {req.dataAgendamento && (
                        <p className="text-xs font-semibold text-teal-800 mt-1 inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{req.dataAgendamento}</span>
                        </p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPromptAction({ type: 'schedule-castration', req })}
                        className="min-h-[44px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5"
                      >
                        <Calendar className="w-4 h-4" />
                        <span>Agendar</span>
                      </button>
                      {req.status !== 'concluido' && (
                        <button
                          type="button"
                          onClick={() => void handleCompleteCastration(req)}
                          className="min-h-[44px] rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 font-semibold text-xs flex items-center justify-center gap-1.5"
                        >
                          <Check className="w-4 h-4" />
                          <span>Concluir</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-10 text-center bg-white rounded-2xl border border-slate-200 font-semibold text-slate-500">
                Nenhuma solicitação de castração encontrada.
              </div>
            )}
          </div>

          {/* Desktop Tabela Castrações */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-xs">
                    <th className="py-3.5 px-4">Ticket</th>
                    <th className="py-3.5 px-4">Animal</th>
                    <th className="py-3.5 px-4">Tutor & WhatsApp</th>
                    <th className="py-3.5 px-4">Bairro</th>
                    <th className="py-3.5 px-4">NIS / CadÚnico</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingCastrations ? (
                    <tr>
                      <td colSpan={7} className="py-14 text-center text-slate-500 font-semibold">
                        Carregando solicitações...
                      </td>
                    </tr>
                  ) : filteredCastrations.length > 0 ? (
                    filteredCastrations.map((req) => {
                      const statusBadge = CASTRATION_STATUS_MAP[req.status];
                      return (
                        <tr key={req.id} className={req.prioridadeCadUnico ? 'bg-amber-50/30' : 'hover:bg-slate-50/80'}>
                          <td className="py-3 px-4 font-mono font-semibold text-slate-800">{req.id}</td>
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900">{req.nomeAnimal}</p>
                            <p className="text-xs text-slate-500">
                              {req.especie} • {req.sexo}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-800">{req.nomeTutor || 'Munícipe'}</p>
                            <a
                              href={`https://wa.me/55${req.telefone.replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-[#0D6838] hover:underline font-mono"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>{req.telefone}</span>
                            </a>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{req.bairro}</td>
                          <td className="py-3 px-4">
                            {req.prioridadeCadUnico ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 font-semibold text-xs">
                                <Flame className="w-3.5 h-3.5 text-amber-600" />
                                <span>NIS: {req.nis}</span>
                              </span>
                            ) : (
                              <span className="text-xs text-slate-500">Fila Geral</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold border ${statusBadge.className}`}
                            >
                              {statusBadge.label}
                            </span>
                            {req.dataAgendamento && (
                              <p className="text-teal-800 font-medium mt-1">{req.dataAgendamento}</p>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPromptAction({ type: 'schedule-castration', req })}
                                className="min-h-[44px] px-3 py-2 rounded-xl bg-teal-600 text-white hover:bg-teal-700 font-semibold text-xs flex items-center gap-1"
                              >
                                <Calendar className="w-3.5 h-3.5" />
                                <span>Agendar</span>
                              </button>
                              {req.status !== 'concluido' && (
                                <button
                                  type="button"
                                  onClick={() => void handleCompleteCastration(req)}
                                  title="Concluir"
                                  className="min-h-[44px] min-w-[44px] p-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 flex items-center justify-center"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                              )}
                              {req.status === 'pendente' && (
                                <button
                                  type="button"
                                  onClick={() => setPromptAction({ type: 'reject-castration', req })}
                                  title="Rejeitar"
                                  className="min-h-[44px] min-w-[44px] p-2 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 flex items-center justify-center"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500 font-semibold">
                        Nenhuma solicitação encontrada.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Modais Compartilhados (Sem duplicação) */}
      {vaccineModalPet && (
        <VaccineEntryModal
          pet={vaccineModalPet}
          onClose={() => setVaccineModalPet(null)}
          onSaved={() => void loadAllPets()}
        />
      )}

      {editPetModal && (
        <PetAdminEditModal
          pet={editPetModal}
          onClose={() => setEditPetModal(null)}
          onSaved={() => void loadAllPets()}
        />
      )}

      {/* Modal de Ação (Agendar / Rejeitar sem prompt()) */}
      <ActionInputModal
        isOpen={Boolean(promptAction)}
        title={
          promptAction?.type === 'schedule-castration'
            ? `Agendar Mutirão — ${promptAction.req.nomeAnimal}`
            : 'Solicitar Retificação / Rejeitar'
        }
        description={
          promptAction?.type === 'schedule-castration'
            ? 'Escolha a data e horário previstos para o atendimento no mutirão municipal.'
            : 'Informe o motivo para que o tutor possa corrigir os dados no aplicativo.'
        }
        inputLabel={promptAction?.type === 'schedule-castration' ? 'Data e Horário *' : 'Motivo *'}
        inputType={promptAction?.type === 'schedule-castration' ? 'datetime-local' : 'textarea'}
        placeholder={
          promptAction?.type === 'reject-pet' || promptAction?.type === 'reject-castration'
            ? 'Ex: Foto do animal desfocada ou bairro incorreto.'
            : ''
        }
        confirmLabel={promptAction?.type === 'schedule-castration' ? 'Confirmar Agendamento' : 'Enviar Motivo'}
        confirmTone={promptAction?.type === 'schedule-castration' ? 'primary' : 'danger'}
        onCancel={() => setPromptAction(null)}
        onConfirm={handlePromptConfirm}
      />

      <BarcodeScannerModal
        isOpen={isSearchScannerOpen}
        onClose={() => setIsSearchScannerOpen(false)}
        title="Leitor de Microchip / QR Code"
        onScanSuccess={(code) => {
          setSearchTerm(code);
          setCurrentPage(1);
        }}
      />
    </div>
  );
};
