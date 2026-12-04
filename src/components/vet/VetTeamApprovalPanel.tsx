import React, { useState, useEffect, useCallback } from 'react';
import { UserProfile } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  CheckCircle2,
  XCircle,
  Stethoscope,
  Landmark,
  Heart,
  Building2,
  Mail,
  Phone
} from 'lucide-react';

interface VetTeamApprovalPanelProps {
  onPendingCountChange?: (count: number) => void;
}

const VINCULO_LABELS: Record<'prefeitura' | 'ong' | 'terceirizado', { label: string; Icon: React.ElementType; badgeClass: string }> = {
  prefeitura: {
    label: 'Prefeitura Municipal',
    Icon: Landmark,
    badgeClass: 'bg-emerald-50 text-[#0D6838] border-emerald-200'
  },
  ong: {
    label: 'ONG Parceira',
    Icon: Heart,
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200'
  },
  terceirizado: {
    label: 'Terceirizado / Clínica',
    Icon: Building2,
    badgeClass: 'bg-sky-50 text-[#0B4F8A] border-sky-200'
  }
};

export const VetTeamApprovalPanel: React.FC<VetTeamApprovalPanelProps> = ({
  onPendingCountChange
}) => {
  const { fetchPendingVetRequests, decideVetRequest } = useAuth();
  const { showToast } = useToast();

  const [requests, setRequests] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchPendingVetRequests();
      setRequests(list);
      onPendingCountChange?.(list.filter((r) => r.vetStatus === 'pendente').length);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao carregar solicitações veterinárias.', 'error');
    } finally {
      setLoading(false);
    }
  }, [fetchPendingVetRequests, onPendingCountChange, showToast]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const handleDecision = async (req: UserProfile, approve: boolean) => {
    try {
      await decideVetRequest(req.uid, approve);
      showToast(
        approve
          ? `${req.nome} aprovado(a) como Veterinário ADM!`
          : `Solicitação de ${req.nome} recusada.`,
        approve ? 'success' : 'info'
      );
      await loadRequests();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao atualizar credencial veterinária.', 'error');
    }
  };

  const pendingCount = requests.filter((r) => r.vetStatus === 'pendente').length;

  return (
    <div className="space-y-4">
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1">
        <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
          <Stethoscope className="w-5 h-5 text-[#0B4F8A]" />
          <span>Credenciamento de Veterinários (Prefeitura, ONGs e Terceirizados)</span>
        </h3>
        <p className="text-xs text-slate-500">
          {pendingCount > 0
            ? `${pendingCount} ${pendingCount === 1 ? 'solicitação pendente' : 'solicitações pendentes'} aguardando liberação de acesso administrativo.`
            : 'Nenhuma solicitação pendente de novos veterinários no momento.'}
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 font-semibold text-sm">
          Carregando equipe técnica...
        </div>
      ) : requests.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {requests.map((vet) => {
            const vinculoInfo =
              VINCULO_LABELS[vet.vetVinculo || 'prefeitura'] || VINCULO_LABELS.prefeitura;
            const VinculoIcon = vinculoInfo.Icon;
            return (
              <div
                key={vet.uid}
                className={`p-5 rounded-2xl bg-white border shadow-xs flex flex-col justify-between gap-4 ${
                  vet.vetStatus === 'pendente'
                    ? 'border-sky-300 ring-1 ring-sky-200'
                    : 'border-slate-200'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${vinculoInfo.badgeClass}`}
                    >
                      <VinculoIcon className="w-3.5 h-3.5" />
                      <span>{vinculoInfo.label}</span>
                    </span>

                    {vet.vetStatus === 'aprovado' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Acesso Liberado
                      </span>
                    ) : vet.vetStatus === 'rejeitado' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                        Recusado
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        Aguardando ADM
                      </span>
                    )}
                  </div>

                  <div>
                    <h4 className="font-bold text-base text-slate-900">{vet.nome}</h4>
                    <p className="text-xs font-mono font-semibold text-[#0B4F8A]">
                      {vet.crmv || 'CRMV não informado'}
                    </p>
                    {vet.vetOrganizacao && (
                      <p className="text-xs text-slate-600 mt-0.5">{vet.vetOrganizacao}</p>
                    )}
                  </div>

                  <div className="pt-1 text-xs text-slate-500 space-y-1">
                    <p className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>{vet.email}</span>
                    </p>
                    {vet.telefone && (
                      <p className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{vet.telefone}</span>
                      </p>
                    )}
                  </div>
                </div>

                {vet.vetStatus === 'pendente' && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => void handleDecision(vet, true)}
                      className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-white bg-[#0D6838] hover:bg-[#084725] flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Aprovar Acesso Vet</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDecision(vet, false)}
                      className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Recusar</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-10 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 text-sm">
          <p className="font-semibold">Nenhum veterinário solicitou credenciamento até o momento.</p>
          <p className="text-xs mt-1">
            Novos profissionais da Prefeitura, ONGs ou clínicas conveniadas aparecerão aqui após preencherem o cadastro em &quot;Entrar → Sou Veterinário&quot;.
          </p>
        </div>
      )}
    </div>
  );
};
