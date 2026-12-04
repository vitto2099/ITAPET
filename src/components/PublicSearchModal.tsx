import React, { useState } from 'react';
import { Search, X, QrCode, AlertCircle, CheckCircle2, PawPrint, Camera } from 'lucide-react';
import { searchPublicPets } from '../services/petService';
import { PetRegistration } from '../types';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { PetCategoryBadge } from './PetCategoryBadge';
import { getPetAvatarEmoji } from '../utils/petEmoji';

interface PublicSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPet: (pet: PetRegistration) => void;
  initialChip?: string;
}

export const PublicSearchModal: React.FC<PublicSearchModalProps> = ({
  isOpen,
  onClose,
  onSelectPet,
  initialChip = ''
}) => {
  const [queryTerm, setQueryTerm] = useState(initialChip);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<PetRegistration[]>([]);
  const [errorText, setErrorText] = useState('');
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  if (!isOpen) return null;

  const executeSearchWithTerm = async (term: string) => {
    const clean = term.trim();
    if (!clean) return;

    setLoading(true);
    setSearched(true);
    setErrorText('');
    try {
      const found = await searchPublicPets(clean);
      setResults(found);
    } catch (err: any) {
      console.error(err);
      setResults([]);
      setErrorText(err?.message || 'Erro ao consultar registro.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    void executeSearchWithTerm(queryTerm);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs font-sans">
      <div className="w-full max-w-lg bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-[#0B4F8A] text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="ItaPet"
              className="h-10 w-10 rounded-xl bg-white p-1 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-white truncate">
                Consultar Registro Animal
              </h3>
              <p className="text-xs text-blue-100 truncate">
                Busca LGPD por Microchip ou QR Code • Itaiópolis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Digite os <strong>15 dígitos exatos do microchip</strong> ou leia o <strong>QR Code da coleira</strong>. Por proteção à privacidade (LGPD), tutores veem seus próprios pets após entrar com CPF em <em>Meus Pets</em>.
          </p>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <QrCode className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#0B4F8A]" />
              <input
                type="text"
                placeholder="Microchip (15 dígitos) ou código QR"
                value={queryTerm}
                onChange={(e) => setQueryTerm(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 min-h-[46px] rounded-xl bg-slate-50 border border-slate-300 focus:bg-white focus:border-[#0B4F8A] outline-none font-mono text-base text-slate-900 font-semibold"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                className="flex-1 sm:flex-initial px-3.5 py-2.5 min-h-[46px] rounded-xl font-bold text-xs sm:text-sm text-[#0D6838] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center justify-center gap-1.5"
              >
                <Camera className="w-4 h-4" />
                <span>Câmera</span>
              </button>
              <button
                type="submit"
                disabled={loading || !queryTerm.trim()}
                className="flex-1 sm:flex-initial px-5 py-2.5 min-h-[46px] rounded-xl font-bold text-xs sm:text-sm text-white bg-[#0D6838] hover:bg-[#084725] disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <Search className="w-4 h-4" />
                <span>{loading ? 'Buscando...' : 'Consultar'}</span>
              </button>
            </div>
          </form>

          {errorText && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {errorText}
            </div>
          )}

          {searched && !errorText && (
            <div className="space-y-3">
              {results.length > 0 ? (
                <>
                  <div className="flex items-center gap-2 text-[#0D6838] font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>
                      {results.length} {results.length === 1 ? 'Animal Encontrado' : 'Animais Encontrados'}
                    </span>
                  </div>

                  {results.map((pet) => (
                    <div key={pet.id} className="p-4 rounded-2xl bg-white border border-emerald-300 shadow-xs space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-2.5">
                          <span className="text-2xl">{getPetAvatarEmoji(pet)}</span>
                          <div>
                            <p className="font-bold text-slate-900">{pet.nomeAnimal}</p>
                            <p className="text-xs text-slate-500">
                              {pet.especie} • {pet.raca}
                            </p>
                          </div>
                        </div>
                        <PetCategoryBadge pet={pet} size="sm" />
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
                        <p>
                          <strong>Tutor:</strong> {pet.nomeTutor || 'Não informado'}
                        </p>
                        <p>
                          <strong>Microchip:</strong>{' '}
                          <span className="font-mono font-bold text-slate-950">
                            {pet.microchip || 'Pendente'}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectPet(pet);
                        }}
                        className="w-full min-h-[44px] py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#0D6838] hover:bg-[#084725] flex items-center justify-center gap-2"
                      >
                        <PawPrint className="w-4 h-4" />
                        <span>Abrir Carteira Digital</span>
                      </button>
                    </div>
                  ))}
                </>
              ) : (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Nenhum registro encontrado.</p>
                    <p className="text-amber-900/80 mt-1">
                      Confira os 15 dígitos exatos do microchip ou leia o QR Code da coleira.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <BarcodeScannerModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onScanSuccess={(code) => {
          setQueryTerm(code);
          void executeSearchWithTerm(code);
        }}
      />
    </div>
  );
};
