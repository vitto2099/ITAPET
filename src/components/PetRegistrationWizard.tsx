import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { BAIRROS_ITAIOPOLIS } from '../constants/bairros';
import { createPetRegistration, updateOwnPet } from '../services/petService';
import { uploadPetPhoto } from '../services/storageService';
import { ImageSignature, PetRegistration } from '../types';
import { extractImageSignatureFromFile } from '../utils/imageMatcher';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import {
  Upload,
  X,
  CheckCircle2,
  ArrowLeft,
  Camera,
  QrCode,
  AlertTriangle,
  PawPrint,
  ShieldCheck,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface PetRegistrationWizardProps {
  initialPet?: PetRegistration | null;
  onSuccess: () => void;
  onCancel: () => void;
}

export const PetRegistrationWizard: React.FC<PetRegistrationWizardProps> = ({
  initialPet = null,
  onSuccess,
  onCancel
}) => {
  const { user, userData } = useAuth();
  const { showToast } = useToast();
  const isEditMode = Boolean(initialPet);

  const [loading, setLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [showOptionalDetails, setShowOptionalDetails] = useState(
    Boolean(initialPet?.microchip || initialPet?.carteiraUrl || initialPet)
  );

  const [nome, setNome] = useState(initialPet?.nomeAnimal || '');
  const [especie, setEspecie] = useState<'Canino' | 'Felino' | 'Outro'>(() => {
    if (!initialPet?.especie) return 'Canino';
    if (initialPet.especie === 'Canino' || initialPet.especie === 'Felino') return initialPet.especie;
    return 'Outro';
  });
  const [outroEspecie, setOutroEspecie] = useState(
    initialPet?.especie && initialPet.especie !== 'Canino' && initialPet.especie !== 'Felino'
      ? initialPet.especie
      : ''
  );
  const [sexo, setSexo] = useState<'Macho' | 'Fêmea'>(
    initialPet?.sexo === 'Fêmea' ? 'Fêmea' : 'Macho'
  );
  const [raca, setRaca] = useState(initialPet?.raca || 'SRD');
  const [peso, setPeso] = useState(initialPet?.pesoKg ? String(initialPet.pesoKg) : '');
  const [bairro, setBairro] = useState(
    initialPet?.bairro || userData?.bairro || BAIRROS_ITAIOPOLIS[0]
  );
  const [microchip, setMicrochip] = useState(initialPet?.microchip || '');
  const [fotosPet, setFotosPet] = useState<string[]>(initialPet?.fotosPet || []);
  const [signaturesByUrl, setSignaturesByUrl] = useState<Record<string, ImageSignature>>(() => {
    const primary = initialPet?.fotoUrl || initialPet?.fotosPet?.[0];
    if (primary && initialPet?.fotoAssinatura) {
      return { [primary]: initialPet.fotoAssinatura };
    }
    return {};
  });
  const [fotoCarteira, setFotoCarteira] = useState<string | null>(initialPet?.carteiraUrl || null);

  useEffect(() => {
    if (initialPet) {
      setNome(initialPet.nomeAnimal || '');
      if (initialPet.especie === 'Canino' || initialPet.especie === 'Felino') {
        setEspecie(initialPet.especie);
        setOutroEspecie('');
      } else if (initialPet.especie) {
        setEspecie('Outro');
        setOutroEspecie(initialPet.especie);
      }
      setSexo(initialPet.sexo === 'Fêmea' ? 'Fêmea' : 'Macho');
      setRaca(initialPet.raca || 'SRD');
      setPeso(initialPet.pesoKg ? String(initialPet.pesoKg) : '');
      setBairro(initialPet.bairro || BAIRROS_ITAIOPOLIS[0]);
      setMicrochip(initialPet.microchip || '');
      setFotosPet(initialPet.fotosPet || []);
      setFotoCarteira(initialPet.carteiraUrl || null);
    }
  }, [initialPet]);

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    tipo: 'pet' | 'carteira'
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const uid = user?.uid || 'anon';
    setUploadingImage(true);
    try {
      if (tipo === 'pet') {
        const remainingSlots = 4 - fotosPet.length;
        const filesToProcess = Array.from(files).slice(0, remainingSlots);
        const results = await Promise.all(
          filesToProcess.map(async (file) => {
            const [url, sig] = await Promise.all([
              uploadPetPhoto(file, uid, 'pet'),
              extractImageSignatureFromFile(file)
            ]);
            return { url, sig };
          })
        );
        const uploadedUrls = results.map((r) => r.url);
        setSignaturesByUrl((prev) => {
          const next = { ...prev };
          results.forEach(({ url, sig }) => {
            if (sig) next[url] = sig;
          });
          return next;
        });
        setFotosPet((prev) => [...prev, ...uploadedUrls].slice(0, 4));
        showToast(
          `${uploadedUrls.length} ${uploadedUrls.length === 1 ? 'foto enviada' : 'fotos enviadas'}!`,
          'success'
        );
      } else {
        const url = await uploadPetPhoto(files[0], uid, 'carteira');
        setFotoCarteira(url);
        showToast('Documento anexado com sucesso!', 'success');
      }
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Não foi possível enviar a foto.', 'error');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const removePhoto = (index: number) => {
    setFotosPet((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      showToast('Por favor, preencha o nome do animal.', 'error');
      return;
    }

    const parsedPeso = peso ? parseFloat(peso.replace(',', '.')) : undefined;
    const resolvedSpecies =
      especie === 'Outro' ? outroEspecie.trim() || 'Outro' : especie;

    const primaryFoto = fotosPet[0] || null;
    const primarySig =
      (primaryFoto ? signaturesByUrl[primaryFoto] : null) || initialPet?.fotoAssinatura || null;

    setLoading(true);
    try {
      if (isEditMode && initialPet) {
        await updateOwnPet(initialPet.id, {
          nomeAnimal: nome.trim(),
          especie: resolvedSpecies,
          sexo,
          raca: raca.trim() || 'SRD',
          pesoKg: Number.isFinite(parsedPeso) ? parsedPeso : undefined,
          bairro,
          microchip: microchip.trim() || undefined,
          fotosPet,
          fotoUrl: primaryFoto,
          fotoAssinatura: primarySig,
          carteiraUrl: fotoCarteira
        });
        showToast(
          'Cadastro atualizado e reenviado para homologação veterinária!',
          'success'
        );
      } else {
        await createPetRegistration({
          nomeAnimal: nome.trim(),
          especie: resolvedSpecies,
          sexo,
          raca: raca.trim() || 'SRD',
          pesoKg: Number.isFinite(parsedPeso) ? parsedPeso : undefined,
          bairro,
          microchip: microchip.trim() || undefined,
          userId: user?.uid,
          nomeTutor: userData?.nome || 'Munícipe Responsável',
          cpfTutor: userData?.cpf || '',
          telefoneTutor: userData?.telefone || '',
          fotosPet,
          fotoUrl: primaryFoto,
          fotoAssinatura: primarySig,
          carteiraUrl: fotoCarteira,
          vacinas: []
        });
        showToast(
          'Pet cadastrado! Enviado para validação da equipe veterinária municipal.',
          'success'
        );
      }

      onSuccess();
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Ocorreu um erro ao salvar o cadastro.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-5 sm:py-8 space-y-5 font-sans">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 px-4 py-2 rounded-xl border border-slate-200 shadow-xs transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#0D6838]" />
          <span>Voltar</span>
        </button>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D6838] bg-emerald-50 px-3.5 py-1.5 rounded-full border border-emerald-200">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Cadastro Municipal ItaPet / SinPatinhas</span>
        </span>
      </div>

      {/* Aviso de Motivo de Rejeição ao editar */}
      {isEditMode && initialPet?.status === 'rejeitado' && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <p className="font-bold">Retificação solicitada pelo Veterinário:</p>
            <p className="mt-0.5">
              {initialPet.motivoRejeicao || 'Revise os dados e fotos informados e reenvie para aprovação.'}
            </p>
          </div>
        </div>
      )}

      <div className="bg-white text-slate-900 rounded-2xl p-5 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-start gap-3.5 pb-4 border-b border-slate-200">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0D6838] flex items-center justify-center shrink-0">
            <PawPrint className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {isEditMode ? `Editar Cadastro (${initialPet?.nomeAnimal})` : 'Cadastro Rápido do Pet'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Preencha só o essencial em 30 segundos. A carteirinha com QR Code sai na hora!
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. Foto Principal do Animal */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                1. Foto do seu Pet (Recomendada)
              </label>
              <span className="text-xs font-semibold text-slate-500">{fotosPet.length} de 4 fotos</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-2">
              {fotosPet.map((src, i) => (
                <div
                  key={i}
                  className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 shadow-xs"
                >
                  <img src={src} alt={`Pet ${i + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    aria-label="Remover foto"
                    className="absolute top-1.5 right-1.5 min-h-[44px] min-w-[44px] p-1 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white shadow-sm flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}

              {fotosPet.length < 4 && (
                <label className="relative aspect-square rounded-xl border-2 border-dashed border-emerald-300 hover:border-[#0D6838] bg-emerald-50/40 hover:bg-emerald-50 flex flex-col items-center justify-center cursor-pointer transition-colors text-[#0D6838] p-2 text-center">
                  <Camera className="w-7 h-7 mb-1.5 text-[#0D6838]" />
                  <span className="text-xs font-bold">
                    {uploadingImage ? 'Enviando...' : fotosPet.length === 0 ? 'Tirar ou Enviar Foto' : 'Mais Foto'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingImage}
                    onChange={(e) => void handleFileUpload(e, 'pet')}
                    className="hidden"
                  />
                </label>
              )}
            </div>
            <p className="text-xs text-slate-500">
              A foto ajuda no reencontro caso o pet se perca. Reduzimos o tamanho automaticamente no celular.
            </p>
          </div>

          {/* 2. Nome */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              2. Nome do Animal *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Rex, Mel, Pipoca, Thor..."
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold text-slate-900 placeholder-slate-400 focus:border-[#0D6838] focus:bg-white outline-none transition-colors"
            />
          </div>

          {/* 3. Espécie e Sexo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                3. Cachorro ou Gato? *
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: 'Canino', label: 'Cachorro' },
                  { key: 'Felino', label: 'Gato' },
                  { key: 'Outro', label: 'Outro' }
                ].map((item) => {
                  const active = especie === item.key;
                  return (
                    <button
                      type="button"
                      key={item.key}
                      onClick={() => setEspecie(item.key as 'Canino' | 'Felino' | 'Outro')}
                      className={`min-h-[46px] py-2 px-2 rounded-xl text-sm font-semibold border transition-colors ${
                        active
                          ? 'bg-emerald-50 text-[#0D6838] border-[#0D6838] ring-1 ring-[#0D6838]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              {especie === 'Outro' && (
                <input
                  type="text"
                  placeholder="Qual animal? (Ex: Coelho, Ave...)"
                  value={outroEspecie}
                  onChange={(e) => setOutroEspecie(e.target.value)}
                  className="mt-2.5 w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-base focus:bg-white focus:border-[#0D6838] outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                4. Macho ou Fêmea?
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['Macho', 'Fêmea'] as const).map((s) => {
                  const active = sexo === s;
                  return (
                    <button
                      type="button"
                      key={s}
                      onClick={() => setSexo(s)}
                      className={`min-h-[46px] py-2 px-3 rounded-xl text-sm font-semibold border transition-colors ${
                        active
                          ? 'bg-emerald-50 text-[#0D6838] border-[#0D6838] ring-1 ring-[#0D6838]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 5. Bairro */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              5. Bairro / Localidade em Itaiópolis *
            </label>
            <select
              value={bairro}
              onChange={(e) => setBairro(e.target.value)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
            >
              {BAIRROS_ITAIOPOLIS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* Bloco Opcional Recolhível */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowOptionalDetails((prev) => !prev)}
              className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-100/70 transition-colors"
            >
              <span>Tem microchip, raça ou carteirinha de vacina antiga? (Opcional)</span>
              {showOptionalDetails ? (
                <ChevronUp className="w-5 h-5 text-slate-500 shrink-0" />
              ) : (
                <ChevronDown className="w-5 h-5 text-slate-500 shrink-0" />
              )}
            </button>

            {showOptionalDetails && (
              <div className="p-4 pt-2 border-t border-slate-200 space-y-4 bg-white">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Raça (se souber)
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Sem raça (SRD), Poodle..."
                      value={raca}
                      onChange={(e) => setRaca(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-base focus:bg-white focus:border-[#0D6838] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Peso Aprox. (kg)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Ex: 8.5"
                      value={peso}
                      onChange={(e) => setPeso(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-base focus:bg-white focus:border-[#0D6838] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                    Número do Microchip (se já tiver)
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <QrCode className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#0D6838]" />
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="900263003760121"
                        value={microchip}
                        onChange={(e) => setMicrochip(e.target.value)}
                        className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-300 font-mono text-base text-slate-900 placeholder-slate-400 focus:border-[#0D6838] focus:bg-white outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsScannerOpen(true)}
                      className="min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm text-[#0D6838] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center gap-1.5 shrink-0"
                    >
                      <Camera className="w-4 h-4" />
                      <span className="hidden sm:inline">Ler Código</span>
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase">
                    Foto da Carteirinha Antiga de Vacinas
                  </label>
                  {fotoCarteira ? (
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>Documento anexado</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setFotoCarteira(null)}
                        className="min-h-[44px] px-3 py-2 rounded-lg text-xs text-rose-700 font-semibold hover:bg-rose-50"
                      >
                        Remover
                      </button>
                    </div>
                  ) : (
                    <label className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 cursor-pointer transition-colors">
                      <Upload className="w-4 h-4 text-slate-500" />
                      <span>{uploadingImage ? 'Enviando...' : 'Anexar Foto da Carteira'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingImage}
                        onChange={(e) => void handleFileUpload(e, 'carteira')}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || uploadingImage}
              className="min-h-[46px] px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-[#0D6838] hover:bg-[#084725] shadow-sm transition-colors disabled:opacity-50"
            >
              {loading
                ? 'Salvando...'
                : isEditMode
                ? 'Salvar Alterações'
                : 'Salvar Pet e Gerar Carteirinha'}
            </button>
          </div>
        </form>
      </div>

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        title="Ler Microchip / Etiqueta"
        onScanSuccess={(code) => setMicrochip(code)}
      />
    </div>
  );
};
