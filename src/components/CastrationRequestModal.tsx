import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { BAIRROS_ITAIOPOLIS } from '../constants/bairros';
import { createCastrationRequest } from '../services/castrationService';
import { formatNISInput, formatPhoneInput } from '../utils/masks';
import { X, CheckCircle2 } from 'lucide-react';

interface CastrationRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (ticketNumber: string) => void;
}

export const CastrationRequestModal: React.FC<CastrationRequestModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const { user, userData } = useAuth();
  const { showToast } = useToast();
  const [nomeAnimal, setNomeAnimal] = useState('');
  const [especie, setEspecie] = useState<'Canino' | 'Felino'>('Canino');
  const [sexo, setSexo] = useState<'Fêmea' | 'Macho'>('Fêmea');
  const [pesoAprox, setPesoAprox] = useState('');
  const [bairro, setBairro] = useState(userData?.bairro || BAIRROS_ITAIOPOLIS[0]);
  const [nis, setNis] = useState('');
  const [telefone, setTelefone] = useState(userData?.telefone || '');
  const [nomeTutor, setNomeTutor] = useState(userData?.nome || '');
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setTelefone(formatPhoneInput(userData?.telefone || ''));
    setNomeTutor(userData?.nome || '');
    if (userData?.bairro) setBairro(userData.bairro);
    setErrorMsg('');
  }, [isOpen, userData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!nomeAnimal.trim()) {
      setErrorMsg('Por favor, informe o nome do animal.');
      return;
    }

    if (!telefone.trim() || telefone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Informe um número de WhatsApp válido com DDD.');
      return;
    }

    setEnviando(true);
    try {
      const generatedTicket = await createCastrationRequest({
        nomeAnimal: nomeAnimal.trim(),
        especie,
        sexo,
        pesoAprox: pesoAprox.trim() || undefined,
        bairro,
        nis: nis.trim() || undefined,
        telefone: telefone.trim(),
        nomeTutor: nomeTutor.trim() || userData?.nome || 'Munícipe Responsável',
        cpfTutor: userData?.cpf || '',
        userId: user?.uid
      });
      setNomeAnimal('');
      setPesoAprox('');
      setNis('');
      onSuccess(generatedTicket);
      onClose();
    } catch (err: any) {
      console.error(err);
      const msg = err?.message || 'Ocorreu um erro ao enviar a solicitação.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs font-sans">
      <div className="w-full max-w-lg bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-[#0D6838] text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="ItaPet"
              className="h-10 w-10 rounded-xl bg-white p-1 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-white truncate">
                Solicitação de Castração
              </h3>
              <p className="text-xs text-emerald-100">
                Programa Municipal • Itaiópolis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar solicitação"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 font-medium leading-relaxed flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#0D6838] shrink-0 mt-0.5" />
            <span>
              A castração e a microchipagem são <strong>100% gratuitas</strong> para moradores de Itaiópolis.
            </span>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
              Nome do Animal *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Princesa, Thor, Belinha..."
              value={nomeAnimal}
              onChange={(e) => setNomeAnimal(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                Espécie
              </label>
              <select
                value={especie}
                onChange={(e) => setEspecie(e.target.value as 'Canino' | 'Felino')}
                className="w-full min-h-[46px] px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
              >
                <option value="Canino">Cão (Canino)</option>
                <option value="Felino">Gato (Felino)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                Sexo
              </label>
              <select
                value={sexo}
                onChange={(e) => setSexo(e.target.value as 'Fêmea' | 'Macho')}
                className="w-full min-h-[46px] px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
              >
                <option value="Fêmea">Fêmea</option>
                <option value="Macho">Macho</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                Peso Estimado (kg)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 5.5"
                value={pesoAprox}
                onChange={(e) => setPesoAprox(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 text-base font-semibold outline-none focus:bg-white focus:border-[#0D6838]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                WhatsApp *
              </label>
              <input
                type="tel"
                required
                placeholder="(47) 99999-9999"
                value={telefone}
                onChange={(e) => setTelefone(formatPhoneInput(e.target.value))}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 text-base font-semibold outline-none focus:bg-white focus:border-[#0D6838]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
              Nome do Tutor *
            </label>
            <input
              type="text"
              required
              placeholder="Seu nome completo"
              value={nomeTutor}
              onChange={(e) => setNomeTutor(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
              Bairro em Itaiópolis *
            </label>
            <select
              value={bairro}
              onChange={(e) => setBairro(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-base font-semibold focus:bg-white focus:border-[#0D6838] outline-none"
            >
              {BAIRROS_ITAIOPOLIS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
              Número do NIS / CadÚnico (Opcional)
            </label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="000.0000.000-0"
              value={nis}
              onChange={(e) => setNis(formatNISInput(e.target.value))}
              className="w-full px-3.5 py-2.5 min-h-[46px] rounded-xl bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 font-mono text-base font-semibold outline-none focus:bg-white focus:border-[#0D6838]"
            />
            <p className="text-xs font-medium text-slate-500 mt-1">
              Famílias inscritas no CadÚnico têm prioridade na fila de agendamento.
            </p>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 min-h-[44px] rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={enviando}
              className="px-5 py-2.5 min-h-[46px] rounded-xl text-sm font-bold text-white bg-[#0D6838] hover:bg-[#084725] transition-colors disabled:opacity-50"
            >
              {enviando ? 'Enviando...' : 'Confirmar Solicitação'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
