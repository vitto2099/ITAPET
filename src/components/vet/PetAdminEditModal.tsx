import React, { useState } from 'react';
import { Camera, X } from 'lucide-react';
import { BAIRROS_ITAIOPOLIS } from '../../constants/bairros';
import { PetRegistration } from '../../types';
import { updatePetAdminDetails } from '../../services/petService';
import { useToast } from '../../contexts/ToastContext';
import { BarcodeScannerModal } from '../BarcodeScannerModal';

interface PetAdminEditModalProps {
  pet: PetRegistration | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

export const PetAdminEditModal: React.FC<PetAdminEditModalProps> = ({
  pet,
  onClose,
  onSaved
}) => {
  const { showToast } = useToast();
  const [nome, setNome] = useState(pet?.nomeAnimal || '');
  const [microchip, setMicrochip] = useState(pet?.microchip || '');
  const [raca, setRaca] = useState(pet?.raca || 'SRD');
  const [bairro, setBairro] = useState(pet?.bairro || BAIRROS_ITAIOPOLIS[0]);
  const [status, setStatus] = useState<PetRegistration['status']>(pet?.status || 'pendente');
  const [castrado, setCastrado] = useState(Boolean(pet?.castrado));
  const [adocao, setAdocao] = useState(Boolean(pet?.disponivelAdocao));
  const [saving, setSaving] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  if (!pet) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePetAdminDetails(pet.id, {
        nomeAnimal: nome.trim() || pet.nomeAnimal,
        microchip: microchip.trim() || undefined,
        raca: raca.trim() || 'SRD',
        bairro,
        status,
        castrado,
        disponivelAdocao: adocao
      });
      showToast(`Ficha de ${nome || pet.nomeAnimal} atualizada.`, 'success');
      await onSaved();
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao atualizar ficha.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white shrink-0">
          <div>
            <h3 className="font-bold text-base">Editar Ficha Técnica</h3>
            <p className="text-xs text-slate-300">Animal: {pet.nomeAnimal}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Nome do Animal
            </label>
            <input
              type="text"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Número do Microchip (15 dígitos)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                placeholder="90026300..."
                value={microchip}
                onChange={(e) => setMicrochip(e.target.value)}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 font-mono text-base font-bold focus:bg-white focus:border-[#0D6838] outline-none"
              />
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                aria-label="Escanear microchip"
                className="min-h-[46px] min-w-[46px] px-3 rounded-xl bg-emerald-50 border border-emerald-300 text-[#0D6838] hover:bg-emerald-100 flex items-center justify-center"
              >
                <Camera className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                Raça
              </label>
              <input
                type="text"
                value={raca}
                onChange={(e) => setRaca(e.target.value)}
                className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PetRegistration['status'])}
                className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
              >
                <option value="pendente">Pendente</option>
                <option value="aprovado">Aprovado</option>
                <option value="concluido">Concluído</option>
                <option value="rejeitado">Rejeitado</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              Bairro / Localidade
            </label>
            <select
              value={bairro}
              onChange={(e) => setBairro(e.target.value)}
              className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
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

          <div className="space-y-2 pt-1">
            <label className="min-h-[44px] flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={castrado}
                onChange={(e) => setCastrado(e.target.checked)}
                className="w-5 h-5 accent-[#0D6838]"
              />
              <span className="text-sm font-semibold text-slate-800">Animal castrado</span>
            </label>

            <label className="min-h-[44px] flex items-center gap-3 p-3 rounded-xl bg-rose-50/60 border border-rose-200 cursor-pointer">
              <input
                type="checkbox"
                checked={adocao}
                onChange={(e) => setAdocao(e.target.checked)}
                className="w-5 h-5 accent-rose-600"
              />
              <span className="text-sm font-semibold text-rose-950">Exibir na Feira de Adoção</span>
            </label>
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
              className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-bold text-white bg-[#0B4F8A] hover:bg-[#083D6C] disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Salvar Ficha'}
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
