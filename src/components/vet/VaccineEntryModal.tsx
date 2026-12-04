import React, { useState } from 'react';
import { Syringe, Upload, X } from 'lucide-react';
import { PetRegistration, VacinaRegistro } from '../../types';
import { addVaccineToPet } from '../../services/petService';
import { uploadVaccineProof } from '../../services/storageService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

interface VaccineEntryModalProps {
  pet: PetRegistration | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

const VACCINE_BATCH_KEY = 'itapet_last_vaccine_batch';

const readSavedBatch = () => {
  try {
    const raw = sessionStorage.getItem(VACCINE_BATCH_KEY);
    return raw ? (JSON.parse(raw) as { nome?: string; lote?: string; validade?: string }) : {};
  } catch {
    return {};
  }
};

export const VaccineEntryModal: React.FC<VaccineEntryModalProps> = ({
  pet,
  onClose,
  onSaved
}) => {
  const { user, userData } = useAuth();
  const { showToast } = useToast();
  const savedBatch = readSavedBatch();

  const [nome, setNome] = useState(savedBatch.nome || 'Antirrábica Municipal');
  const [lote, setLote] = useState(savedBatch.lote || '');
  const [validade, setValidade] = useState(savedBatch.validade || '');
  const [observacao, setObservacao] = useState('');
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!pet) return null;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadVaccineProof(file, user?.uid || 'vet', pet.id);
      setFotoUrl(url);
      showToast('Foto do comprovante anexada.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Erro ao enviar foto da vacina.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const newVac: VacinaRegistro = {
      nome,
      data: new Date().toLocaleDateString('pt-BR'),
      lote: lote.trim() || undefined,
      validade: validade.trim() || undefined,
      observacao: observacao.trim() || 'Aplicada pela Secretaria Municipal de Meio Ambiente',
      fotoUrl,
      veterinarioNome: userData?.nome || 'Médico Veterinário Municipal',
      crmv: userData?.crmv || 'CRMV-SC'
    };

    try {
      await addVaccineToPet(pet.id, newVac, userData);
      try {
        sessionStorage.setItem(
          VACCINE_BATCH_KEY,
          JSON.stringify({ nome, lote: lote.trim(), validade: validade.trim() })
        );
      } catch {
        // ignora falha de storage
      }
      showToast(`Vacina registrada para ${pet.nomeAnimal}.`, 'success');
      await onSaved();
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao lançar vacina.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 bg-[#0D6838] text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <Syringe className="w-5 h-5 text-emerald-200" />
            <div>
              <h3 className="font-bold text-base">Lançar Vacina Oficial</h3>
              <p className="text-xs text-emerald-100">
                {pet.nomeAnimal} • {pet.microchip || 'Sem microchip'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] rounded-xl text-emerald-100 hover:text-white hover:bg-white/10 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Escolha a Vacina em 1 toque *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { val: 'Antirrábica Municipal', label: 'Antirrábica' },
                { val: 'Polivalente Canina (V8/V10)', label: 'V8 / V10 (Cães)' },
                { val: 'Tríplice/Quádrupla Felina', label: 'Felina (V3/V4)' },
                { val: 'Vermifugação Municipal', label: 'Vermífugo' },
                { val: 'Castração Oficial', label: 'Castração Oficial' }
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.val}
                  onClick={() => setNome(opt.val)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border text-left transition-colors ${
                    nome === opt.val
                      ? 'bg-emerald-50 text-[#0D6838] border-[#0D6838] ring-1 ring-[#0D6838]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                Lote
              </label>
              <input
                type="text"
                placeholder="Ex: AR-4589B"
                value={lote}
                onChange={(e) => setLote(e.target.value)}
                className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                Próx. Dose / Validade
              </label>
              <input
                type="text"
                placeholder="Ex: 12/2027"
                value={validade}
                onChange={(e) => setValidade(e.target.value)}
                className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Foto do Rótulo / Comprovante (Opcional)
            </label>
            {fotoUrl ? (
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="flex items-center gap-2.5">
                  <img src={fotoUrl} alt="Comprovante" className="w-11 h-11 rounded-lg object-cover" />
                  <span className="text-xs font-semibold text-emerald-900">Comprovante anexado</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFotoUrl(null)}
                  className="min-h-[44px] px-2.5 text-xs font-bold text-rose-600 hover:underline"
                >
                  Remover
                </button>
              </div>
            ) : (
              <label className="min-h-[46px] w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-dashed border-slate-300 hover:border-[#0D6838] flex items-center justify-center gap-2 cursor-pointer text-sm font-semibold text-slate-700">
                <Upload className="w-4 h-4 text-[#0D6838]" />
                <span>{uploading ? 'Enviando foto...' : 'Tirar ou Anexar Foto da Vacina'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  disabled={uploading}
                  onChange={(e) => void handlePhotoChange(e)}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Observações
            </label>
            <textarea
              rows={2}
              placeholder="Dose aplicada sem intercorrências."
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base font-normal focus:bg-white focus:border-[#0D6838] outline-none"
            />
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
              disabled={saving || uploading}
              className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-bold text-white bg-[#0D6838] hover:bg-[#084725] disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Confirmar Vacina'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
