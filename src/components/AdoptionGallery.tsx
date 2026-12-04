import React, { useState, useEffect } from 'react';
import { Heart, MessageCircle, Loader2, QrCode, PawPrint, CheckCircle2 } from 'lucide-react';
import { PetRegistration } from '../types';
import { fetchAdoptionPets } from '../services/petService';

interface AdoptionGalleryProps {
  onOpenPetCard?: (pet: PetRegistration) => void;
}

export const AdoptionGallery: React.FC<AdoptionGalleryProps> = ({ onOpenPetCard }) => {
  const [filtroEspecie, setFiltroEspecie] = useState<'Todos' | 'Canino' | 'Felino'>('Todos');
  const [pets, setPets] = useState<PetRegistration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchAdoptionPets()
      .then(setPets)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const petsFiltrados = pets.filter((p) => {
    if (filtroEspecie === 'Todos') return true;
    const esp = (p.especie || '').toLowerCase();
    if (filtroEspecie === 'Canino') return esp.includes('canin') || esp.includes('cão') || esp.includes('cachor');
    return esp.includes('felin') || esp.includes('gato');
  });

  const handleAdoptClick = (pet: PetRegistration) => {
    const text = encodeURIComponent(
      `Olá! Tenho interesse em adotar o animal ${pet.nomeAnimal} (${pet.especie}, código ${pet.microchip || pet.id}) divulgado no ItaPet Oficial da Prefeitura de Itaiópolis.`
    );
    window.open(`https://wa.me/554736522211?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6 py-5 sm:py-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-[#0B4F8A] via-[#0B5A7A] to-[#0D6838] text-white shadow-sm border border-slate-200/20">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-emerald-100 text-xs font-semibold border border-white/20">
            <Heart className="w-3.5 h-3.5 text-rose-300 fill-current" />
            <span>Feira de Adoção Responsável</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Adote um Amigo em Itaiópolis</h1>
          <p className="text-sm text-sky-100 max-w-xl leading-relaxed">
            Animais resgatados e acompanhados pela Secretaria Municipal de Agricultura e Meio Ambiente prontos para um novo lar.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-white/10 p-1.5 rounded-xl border border-white/20 self-start sm:self-auto">
          {(['Todos', 'Canino', 'Felino'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFiltroEspecie(f)}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                filtroEspecie === f ? 'bg-white text-[#0D6838] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
            >
              {f === 'Todos' ? 'Todos' : f === 'Canino' ? 'Cães' : 'Gatos'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="p-14 text-center rounded-2xl bg-white border border-slate-200 shadow-sm">
          <Loader2 className="w-8 h-8 animate-spin text-[#0D6838] mx-auto mb-2.5" />
          <p className="text-sm font-semibold text-slate-600">Carregando animais disponíveis para adoção...</p>
        </div>
      ) : petsFiltrados.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {petsFiltrados.map((pet) => (
            <div
              key={pet.id}
              className="group rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="relative h-56 overflow-hidden bg-slate-100 flex items-center justify-center border-b border-slate-200">
                  {pet.fotoUrl || pet.fotosPet?.[0] ? (
                    <img
                      src={pet.fotoUrl || pet.fotosPet[0]}
                      alt={pet.nomeAnimal}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#0D6838] flex items-center justify-center">
                      <PawPrint className="w-8 h-8" />
                    </div>
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-slate-800 border border-slate-200 shadow-xs">
                    {pet.especie} • {pet.sexo}
                  </span>
                  {pet.castrado && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-600 text-white shadow-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Castrado</span>
                    </span>
                  )}
                </div>

                <div className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xl font-bold text-slate-900 truncate">{pet.nomeAnimal}</h3>
                    <span className="text-xs font-semibold text-slate-500 shrink-0">{pet.raca || 'SRD'}</span>
                  </div>

                  <div className="flex items-center gap-2 pt-2 text-xs text-slate-600 border-t border-slate-100 flex-wrap">
                    <span className="font-mono font-semibold text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded-lg border border-slate-200">
                      {pet.microchip ? `MC: ${pet.microchip}` : `ID: ${pet.id.slice(0, 10)}`}
                    </span>
                    <span>•</span>
                    <span className="font-medium">Porte: {pet.porte || 'Médio'}</span>
                  </div>
                </div>
              </div>

              <div className="p-5 pt-0 flex flex-col gap-2">
                {onOpenPetCard && (
                  <button
                    type="button"
                    onClick={() => onOpenPetCard(pet)}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl font-semibold text-sm text-[#0D6838] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center justify-center gap-2"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>Ver Ficha e Vacinas</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleAdoptClick(pet)}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl font-semibold text-sm text-white bg-[#0D6838] hover:bg-[#084725] shadow-xs transition-colors flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Quero Adotar ({pet.nomeAnimal})</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-10 sm:p-14 text-center rounded-2xl bg-white border border-dashed border-slate-300 shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#0D6838] flex items-center justify-center mx-auto">
            <Heart className="w-8 h-8" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-lg font-bold text-slate-900">
              Nenhum animal disponível para adoção no momento
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Quando um animal resgatado estiver apto para adoção responsável, a equipe veterinária habilita sua ficha neste catálogo. Você também pode falar com a Secretaria de Meio Ambiente.
            </p>
          </div>
          <div className="pt-1">
            <a
              href="https://wa.me/554736522211"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-sm text-white bg-[#0D6838] hover:bg-[#084725] inline-flex items-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Falar no WhatsApp (47) 3652-2211</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
