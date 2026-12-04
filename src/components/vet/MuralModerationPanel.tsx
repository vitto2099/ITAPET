import React, { useState, useEffect, useCallback } from 'react';
import { MissingPetNotice, MuralModerationStatus } from '../../types';
import { fetchAdminMuralNotices, moderateMuralNotice } from '../../services/muralService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ActionInputModal } from '../common/ActionInputModal';
import {
  CheckCircle2,
  XCircle,
  Megaphone,
  PawPrint,
  MapPin,
  Phone,
  Clock
} from 'lucide-react';

interface MuralModerationPanelProps {
  onPendingCountChange?: (count: number) => void;
}

const MODERATION_BADGES: Record<MuralModerationStatus, { label: string; className: string }> = {
  pendente: { label: 'Aguardando ADM', className: 'bg-amber-50 text-amber-900 border-amber-200' },
  aprovado: { label: 'Publicado', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  rejeitado: { label: 'Recusado', className: 'bg-rose-50 text-rose-800 border-rose-200' },
  resolvido: { label: 'Reencontrado', className: 'bg-slate-100 text-slate-700 border-slate-200' }
};

export const MuralModerationPanel: React.FC<MuralModerationPanelProps> = ({
  onPendingCountChange
}) => {
  const { user, userData } = useAuth();
  const { showToast } = useToast();

  const [notices, setNotices] = useState<MissingPetNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'todos' | MuralModerationStatus>('todos');
  const [rejectTarget, setRejectTarget] = useState<MissingPetNotice | null>(null);

  const loadNotices = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAdminMuralNotices();
      setNotices(list);
      onPendingCountChange?.(list.filter((n) => n.statusAprovacao === 'pendente').length);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao carregar avisos do Mural.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onPendingCountChange, showToast]);

  useEffect(() => {
    void loadNotices();
  }, [loadNotices]);

  const handleModerate = async (
    notice: MissingPetNotice,
    status: 'aprovado' | 'resolvido'
  ) => {
    try {
      await moderateMuralNotice(notice.id, status, {
        vetId: user?.uid,
        vetNome: userData?.nome || 'Veterinário Administrador'
      });
      showToast(
        status === 'aprovado'
          ? `Aviso de ${notice.nomeAnimal} aprovado e publicado no Mural!`
          : `Aviso de ${notice.nomeAnimal} marcado como reencontrado.`,
        'success'
      );
      await loadNotices();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao moderar aviso.', 'error');
    }
  };

  const handleRejectConfirm = async (reason: string) => {
    if (!rejectTarget) return;
    try {
      await moderateMuralNotice(rejectTarget.id, 'rejeitado', {
        motivo: reason,
        vetId: user?.uid,
        vetNome: userData?.nome
      });
      showToast(`Aviso de ${rejectTarget.nomeAnimal} recusado.`, 'info');
      setRejectTarget(null);
      await loadNotices();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao recusar aviso.', 'error');
    }
  };

  const filtered = notices.filter((n) => statusFilter === 'todos' || n.statusAprovacao === statusFilter);
  const pendingCount = notices.filter((n) => n.statusAprovacao === 'pendente').length;

  return (
    <div className="space-y-4">
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#0D6838]" />
            <span>Moderação do Mural de Animais Perdidos e Encontrados</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {pendingCount > 0
              ? `${pendingCount} ${pendingCount === 1 ? 'aviso aguardando' : 'avisos aguardando'} revisão veterinária para ir ao ar.`
              : 'Nenhum aviso pendente de moderação no momento.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'todos', label: `Todos (${notices.length})` },
            { key: 'pendente', label: `Pendentes (${pendingCount})` },
            { key: 'aprovado', label: 'Publicados' },
            { key: 'resolvido', label: 'Reencontrados' },
            { key: 'rejeitado', label: 'Recusados' }
          ].map((f) => (
            <button
              type="button"
              key={f.key}
              onClick={() => setStatusFilter(f.key as 'todos' | MuralModerationStatus)}
              className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                statusFilter === f.key
                  ? 'bg-[#0D6838] text-white border-[#0D6838]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 font-semibold text-sm">
          Carregando avisos do Mural...
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((n) => {
            const badge = MODERATION_BADGES[n.statusAprovacao];
            return (
              <div
                key={n.id}
                className={`p-4 sm:p-5 rounded-2xl bg-white border shadow-xs flex flex-col justify-between gap-4 ${
                  n.statusAprovacao === 'pendente' ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-20 h-20 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                    {n.fotoUrl ? (
                      <img src={n.fotoUrl} alt={n.nomeAnimal} className="w-full h-full object-cover" />
                    ) : (
                      <PawPrint className="w-7 h-7 text-slate-400" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-bold text-white ${
                          n.tipo === 'perdido' ? 'bg-rose-600' : 'bg-[#0B4F8A]'
                        }`}
                      >
                        {n.tipo === 'perdido' ? 'PERDIDO' : 'ENCONTRADO'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${badge.className}`}>
                        {badge.label}
                      </span>
                      <span className="font-mono text-xs text-slate-400">{n.id}</span>
                    </div>

                    <h4 className="font-bold text-base text-slate-900 truncate">{n.nomeAnimal}</h4>
                    <p className="text-xs text-slate-600">
                      {n.especie} • {n.raca || 'SRD'} • Porte {n.porte} • {n.corPelagem}
                    </p>
                    <p className="text-xs text-slate-700 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#0D6838] shrink-0" />
                      <span className="truncate">
                        {n.bairro} — {n.localDetalhe}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {n.autorNome}: <strong>{n.telefoneContato}</strong>
                      </span>
                    </p>
                  </div>
                </div>

                {n.caracteristicas && (
                  <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                    {n.caracteristicas}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {n.statusAprovacao !== 'aprovado' && n.statusAprovacao !== 'resolvido' && (
                    <button
                      type="button"
                      onClick={() => void handleModerate(n, 'aprovado')}
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-white bg-[#0D6838] hover:bg-[#084725] flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Aprovar e Publicar</span>
                    </button>
                  )}
                  {n.statusAprovacao === 'aprovado' && (
                    <button
                      type="button"
                      onClick={() => void handleModerate(n, 'resolvido')}
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-[#0D6838] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Marcar Reencontrado</span>
                    </button>
                  )}
                  {n.statusAprovacao !== 'rejeitado' && n.statusAprovacao !== 'resolvido' && (
                    <button
                      type="button"
                      onClick={() => setRejectTarget(n)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Recusar</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-10 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 text-sm space-y-2">
          <Clock className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="font-semibold">Nenhum aviso encontrado nessa fila de moderação.</p>
        </div>
      )}

      <ActionInputModal
        isOpen={Boolean(rejectTarget)}
        title={`Recusar Aviso — ${rejectTarget?.nomeAnimal || ''}`}
        description="Informe ao autor o motivo da recusa (ex.: foto ilegível, dados incompletos ou duplicidade)."
        inputLabel="Motivo da recusa *"
        inputType="textarea"
        placeholder="Ex: Envie uma foto mais nítida do animal."
        confirmLabel="Confirmar Recusa"
        confirmTone="danger"
        onCancel={() => setRejectTarget(null)}
        onConfirm={handleRejectConfirm}
      />
    </div>
  );
};
