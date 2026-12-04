import React, { useState } from 'react';
import { Camera, CheckCircle2, ChevronDown, ChevronUp, Syringe, X } from 'lucide-react';
import { BAIRROS_ITAIOPOLIS } from '../../constants/bairros';
import { PetRegistration } from '../../types';
import { addVaccineToPet, updatePetAdminDetails } from '../../services/petService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { BarcodeScannerModal } from '../BarcodeScannerModal';

interface PetAdminEditModalProps {
  pet: PetRegistration | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

const VACCINE_BATCH_KEY = 'itapet_last_vaccine_batch';

const readLastBatch = () => {
  try {
    const raw = sessionStorage.getItem(VACCINE_BATCH_KEY);
    return raw ? (JSON.parse(raw) as { nome?: string; lote?: string; validade?: string }) : {};
  } catch {
    return {};
  }
};

export const PetAdminEditModal: React.FC<PetAdminEditModalProps> = ({
  pet,
  onClose,
  onSaved
}) => {
  const { userData } = useAuth();
  const { showToast } = useToast();
  const lastBatch = readLastBatch();

  const [nome, setNome] = useState(pet?.nomeAnimal || '');
  const [microchip, setMicrochip] = useState(pet?.microchip || '');
  const [raca, setRaca] = useState(pet?.raca || 'SRD');
  const [bairro, setBairro] = useState(pet?.bairro || BAIRROS_ITAIOPOLIS[0]);
  const [status, setStatus] = useState<PetRegistration['status']>(
    pet?.status === 'pendente' ? 'aprovado' : pet?.status || 'aprovado'
  );
  const [castrado, setCastrado] = useState(Boolean(pet?.castrado));
  const [adocao, setAdocao] = useState(Boolean(pet?.disponivelAdocao));

  // Aplicação rápida de vacina no mesmo atendimento
  const [applyVaccineNow, setApplyVaccineNow] = useState(false);
  const [vacNome, setVacNome] = useState(lastBatch.nome || 'Antirrábica Municipal');
  const [vacLote, setVacLote] = useState(lastBatch.lote || '');
  const [vacValidade, setVacValidade] = useState(lastBatch.validade || '');

  const [showBasicFields, setShowBasicFields] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  if (!pet) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const nextStatus =
        castrado && microchip.trim() && status === 'aprovado' ? 'concluido' : status;

      await updatePetAdminDetails(pet.id, {
        nomeAnimal: nome.trim() || pet.nomeAnimal,
        microchip: microchip.trim() || undefined,
        raca: raca.trim() || 'SRD',
        bairro,
        status: nextStatus,
        castrado,
        disponivelAdocao: adocao
      });

      if (applyVaccineNow) {
        await addVaccineToPet(
          pet.id,
          {
            nome: vacNome,
            data: new Date().toLocaleDateString('pt-BR'),
            lote: vacLote.trim() || undefined,
            validade: vacValidade.trim() || undefined,
            observacao: 'Aplicada no atendimento veterinário rápido',
            veterinarioNome: userData?.nome || 'Médico Veterinário',
            crmv: userData?.crmv || 'CRMV-SC'
          },
          userData
        );
        try {
          sessionStorage.setItem(
            VACCINE_BATCH_KEY,
            JSON.stringify({ nome: vacNome, lote: vacLote.trim(), validade: vacValidade.trim() })
          );
        } catch {
          // ignora falha de storage
        }
      }

      showToast(
        applyVaccineNow
          ? `Atendimento e vacina de ${nome || pet.nomeAnimal} salvos!`
          : `Atendimento de ${nome || pet.nomeAnimal} salvo!`,
        'success'
      );
      await onSaved();
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao salvar atendimento.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 bg-[#0B4F8A] text-white shrink-0">
          <div>
            <h3 className="font-bold text-base">Atendimento Veterinário Rápido</h3>
            <p className="text-xs text-sky-100">
              {pet.nomeAnimal} • {pet.especie} • Tutor: {pet.nomeTutor || 'Munícipe'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] rounded-xl text-sky-100 hover:text-white hover:bg-white/10 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* 1. Microchip em 1 toque */}
          <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2">
            <label className="block text-xs font-bold text-[#0B4F8A] uppercase tracking-wide">
              1. Número do Microchip (15 dígitos)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                placeholder="90026300..."
                value={microchip}
                onChange={(e) => setMicrochip(e.target.value)}
                className="flex-1 min-h-[46px] px-4 py-2 rounded-xl bg-white border border-slate-300 font-mono text-base font-bold focus:border-[#0B4F8A] outline-none"
              />
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                aria-label="Escanear microchip"
                className="min-h-[46px] px-4 rounded-xl bg-[#0D6838] hover:bg-[#084725] text-white font-bold text-xs flex items-center gap-1.5 shrink-0"
              >
                <Camera className="w-4 h-4" />
                <span>Ler Chip</span>
              </button>
            </div>
          </div>

          {/* 2. Situação em 1 clique */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              2. Situação da Carteirinha
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { key: 'aprovado' as const, label: 'Aprovado' },
                { key: 'concluido' as const, label: 'Concluído' },
                { key: 'pendente' as const, label: 'Pendente' },
                { key: 'rejeitado' as const, label: 'Corrigir' }
              ].map((st) => (
                <button
                  type="button"
                  key={st.key}
                  onClick={() => setStatus(st.key)}
                  className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold border transition-colors ${
                    status === st.key
                      ? st.key === 'rejeitado'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-[#0D6838] text-white border-[#0D6838]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Marcações Clínicas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-pressed={castrado}
              onClick={() => setCastrado((prev) => !prev)}
              className={`min-h-[48px] flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors text-left ${
                castrado
                  ? 'bg-emerald-100 border-[#0D6838] text-emerald-950'
                  : 'bg-emerald-50/50 border-emerald-200 text-slate-700 hover:bg-emerald-50'
              }`}
            >
              <span className="text-sm font-bold">Já Castrado</span>
              <span
                className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                  castrado ? 'bg-[#0D6838] border-[#0D6838] text-white' : 'bg-white border-slate-300 text-transparent'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              aria-pressed={adocao}
              onClick={() => setAdocao((prev) => !prev)}
              className={`min-h-[48px] flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors text-left ${
                adocao
                  ? 'bg-rose-100 border-rose-600 text-rose-950'
                  : 'bg-rose-50/50 border-rose-200 text-slate-700 hover:bg-rose-50'
              }`}
            >
              <span className="text-sm font-bold">Feira de Adoção</span>
              <span
                className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                  adocao ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white border-slate-300 text-transparent'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </button>
          </div>

          {/* 4. Aplicar Vacina no Mesmo Atendimento */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 overflow-hidden">
            <button
              type="button"
              aria-pressed={applyVaccineNow}
              onClick={() => setApplyVaccineNow((prev) => !prev)}
              className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-amber-100/40 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Syringe className="w-4 h-4 text-amber-700 shrink-0" />
                <span className="text-sm font-bold text-amber-950">
                  Aplicar vacina agora (mesmo atendimento)?
                </span>
              </div>
              <span
                className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                  applyVaccineNow
                    ? 'bg-[#0D6838] border-[#0D6838] text-white'
                    : 'bg-white border-amber-300 text-transparent'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </button>

            {applyVaccineNow && (
              <div className="p-4 pt-2 border-t border-amber-200 bg-white space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    'Antirrábica Municipal',
                    'Polivalente Canina (V8/V10)',
                    'Tríplice/Quádrupla Felina',
                    'Vermifugação Municipal'
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt}
                      onClick={() => setVacNome(opt)}
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-bold border text-left ${
                        vacNome === opt
                          ? 'bg-emerald-50 text-[#0D6838] border-[#0D6838]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {opt.replace(' Municipal', '')}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Lote (Ex: AR-4589B)"
                    value={vacLote}
                    onChange={(e) => setVacLote(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base"
                  />
                  <input
                    type="text"
                    placeholder="Validade (Ex: 12/2027)"
                    value={vacValidade}
                    onChange={(e) => setVacValidade(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 5. Ajustar Nome / Raça / Bairro (recolhido) */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowBasicFields((prev) => !prev)}
              className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <span>Corrigir Nome, Raça ou Bairro (se precisar)</span>
              {showBasicFields ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showBasicFields && (
              <div className="p-4 space-y-3 bg-white border-t border-slate-200">
                <input
                  type="text"
                  required
                  placeholder="Nome do animal"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Raça"
                    value={raca}
                    onChange={(e) => setRaca(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base"
                  />
                  <select
                    value={bairro}
                    onChange={(e) => setBairro(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base"
                  >
                    {BAIRROS_ITAIOPOLIS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                    {bairro && !BAIRROS_ITAIOPOLIS.includes(bairro) && (
                      <option value={bairro}>{bairro}</option>
                    )}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#0D6838] hover:bg-[#084725] disabled:opacity-50 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? 'Salvando...' : 'Salvar Atendimento'}</span>
            </button>
          </div>
        </form>
      </div>

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        title="Ler Microchip"
        onScanSuccess={(code) => setMicrochip(code)}
      />
    </div>
  );
};
