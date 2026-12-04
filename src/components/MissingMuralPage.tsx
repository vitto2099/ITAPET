import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { BAIRROS_ITAIOPOLIS } from '../constants/bairros';
import { uploadPetPhoto } from '../services/storageService';
import { fetchUserPets } from '../services/petService';
import {
  createMuralNotice,
  fetchApprovedMuralNotices,
  fetchImageSearchPool,
  fetchMyMuralNotices,
  markOwnMuralNoticeResolved
} from '../services/muralService';
import {
  CandidateMatchItem,
  extractImageSignatureFromFile,
  PELAGEM_OPCOES,
  rankDatabaseMatches
} from '../utils/imageMatcher';
import { formatPhoneInput } from '../utils/masks';
import {
  ImageSignature,
  MissingPetNotice,
  MuralNoticeType,
  PetRegistration
} from '../types';
import {
  Megaphone,
  Camera,
  Upload,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MapPin,
  Phone,
  PawPrint,
  X,
  QrCode,
  ShieldCheck,
  Sparkles,
  Image as ImageIcon,
  PlusCircle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface MissingMuralPageProps {
  onOpenPetCard: (pet: PetRegistration) => void;
  onRequireAuth: (redirectPath?: string) => void;
}

export const MissingMuralPage: React.FC<MissingMuralPageProps> = ({
  onOpenPetCard,
  onRequireAuth
}) => {
  const { user, userData, role } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'mural' | 'cruzar'>('mural');

  // Estado do Mural
  const [approvedNotices, setApprovedNotices] = useState<MissingPetNotice[]>([]);
  const [myNotices, setMyNotices] = useState<MissingPetNotice[]>([]);
  const [myOwnPets, setMyOwnPets] = useState<PetRegistration[]>([]);
  const [loadingMural, setLoadingMural] = useState(true);
  const [filterTipo, setFilterTipo] = useState<'todos' | 'perdido' | 'encontrado'>('todos');
  const [filterBairro, setFilterBairro] = useState('Todos');

  // Modal de envio de aviso
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showMoreNoticeFields, setShowMoreNoticeFields] = useState(false);
  const [submittingNotice, setSubmittingNotice] = useState(false);
  const [uploadingNoticePhoto, setUploadingNoticePhoto] = useState(false);
  const [noticeTipo, setNoticeTipo] = useState<MuralNoticeType>('perdido');
  const [noticeNome, setNoticeNome] = useState('');
  const [noticeEspecie, setNoticeEspecie] = useState<'Canino' | 'Felino' | 'Outro'>('Canino');
  const [noticePorte, setNoticePorte] = useState<'Pequeno' | 'Médio' | 'Grande'>('Médio');
  const [noticeSexo, setNoticeSexo] = useState<'Não informado' | 'Macho' | 'Fêmea'>('Não informado');
  const [noticeRaca, setNoticeRaca] = useState('SRD');
  const [noticeCor, setNoticeCor] = useState<string>(PELAGEM_OPCOES[0]);
  const [noticeBairro, setNoticeBairro] = useState(BAIRROS_ITAIOPOLIS[0]);
  const [noticeLocal, setNoticeLocal] = useState('');
  const [noticeCaracteristicas, setNoticeCaracteristicas] = useState('');
  const [noticeChip, setNoticeChip] = useState('');
  const [noticePhone, setNoticePhone] = useState('');
  const [noticeFotoUrl, setNoticeFotoUrl] = useState<string | null>(null);
  const [noticeFotoSig, setNoticeFotoSig] = useState<ImageSignature | null>(null);

  // Cruzamento por Imagem
  const [queryPreviewUrl, setQueryPreviewUrl] = useState<string | null>(null);
  const [querySignature, setQuerySignature] = useState<ImageSignature | null>(null);
  const [queryEspecie, setQueryEspecie] = useState<'Todos' | 'Canino' | 'Felino'>('Todos');
  const [queryCor, setQueryCor] = useState('Todas');
  const [queryPorte, setQueryPorte] = useState('Todos');
  const [queryBairro, setQueryBairro] = useState('Todos');
  const [matching, setMatching] = useState(false);
  const [hasSearchedImage, setHasSearchedImage] = useState(false);
  const [visualResults, setVisualResults] = useState<CandidateMatchItem[]>([]);
  const [attrResults, setAttrResults] = useState<CandidateMatchItem[]>([]);
  const [poolInfo, setPoolInfo] = useState({ withPhotos: 0, total: 0 });

  const loadMural = useCallback(async () => {
    setLoadingMural(true);
    try {
      const [pubList, mine, ownPets] = await Promise.all([
        fetchApprovedMuralNotices(),
        user ? fetchMyMuralNotices(user.uid) : Promise.resolve([]),
        user ? fetchUserPets(user.uid, userData?.cpf) : Promise.resolve([])
      ]);
      setApprovedNotices(pubList);
      setMyNotices(mine);
      setMyOwnPets(ownPets);
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Erro ao carregar o Mural.', 'error');
    } finally {
      setLoadingMural(false);
    }
  }, [user, userData?.cpf, showToast]);

  useEffect(() => {
    void loadMural();
  }, [loadMural]);

  useEffect(() => {
    if (userData?.telefone) {
      setNoticePhone((prev) => prev || formatPhoneInput(userData.telefone || ''));
    }
    if (userData?.bairro) {
      setNoticeBairro((prev) => prev || userData.bairro || BAIRROS_ITAIOPOLIS[0]);
    }
  }, [userData]);

  const openPublishWithTipo = (tipo: MuralNoticeType) => {
    if (!user) {
      showToast('Entre com seu CPF ou conta veterinária para enviar um aviso ao Mural.', 'info');
      onRequireAuth('/perdidos');
      return;
    }
    setNoticeTipo(tipo);
    setShowMoreNoticeFields(false);
    setShowPublishModal(true);
  };

  const handlePrefillFromOwnPet = (pet: PetRegistration) => {
    setNoticeNome(pet.nomeAnimal);
    setNoticeEspecie(
      pet.especie === 'Canino' || pet.especie === 'Felino' ? pet.especie : 'Outro'
    );
    setNoticeRaca(pet.raca || 'SRD');
    setNoticeSexo(pet.sexo === 'Macho' || pet.sexo === 'Fêmea' ? pet.sexo : 'Não informado');
    setNoticePorte(
      pet.porte === 'Pequeno' || pet.porte === 'Grande' ? pet.porte : 'Médio'
    );
    if (pet.bairro) setNoticeBairro(pet.bairro);
    setNoticeChip(pet.microchip || '');
    setNoticeFotoUrl(pet.fotoUrl || pet.fotosPet?.[0] || null);
    setNoticeFotoSig(pet.fotoAssinatura || null);
    if (pet.fotoAssinatura?.dominantTone) {
      setNoticeCor(pet.fotoAssinatura.dominantTone);
    }
    showToast(`Dados de ${pet.nomeAnimal} preenchidos em 1 toque!`, 'success');
  };

  const handleNoticePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingNoticePhoto(true);
    try {
      const uid = user?.uid || 'mural';
      const [url, sig] = await Promise.all([
        uploadPetPhoto(file, uid, 'mural'),
        extractImageSignatureFromFile(file)
      ]);
      setNoticeFotoUrl(url);
      setNoticeFotoSig(sig);
      showToast('Foto anexada e analisada para o banco visual!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Não foi possível enviar a foto.', 'error');
    } finally {
      setUploadingNoticePhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmitNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!noticeLocal.trim()) {
      showToast('Informe o ponto de referência ou rua onde foi visto/perdido.', 'error');
      return;
    }
    if (!noticePhone.trim()) {
      showToast('Informe um telefone ou WhatsApp para contato.', 'error');
      return;
    }

    setSubmittingNotice(true);
    try {
      const isVetAdm = role === 'admin';
      await createMuralNotice(
        {
          tipo: noticeTipo,
          autorId: user.uid,
          autorNome: userData?.nome || 'Munícipe',
          autorVinculo: isVetAdm ? userData?.vetVinculo || 'prefeitura' : 'tutor',
          nomeAnimal:
            noticeNome.trim() ||
            (noticeTipo === 'encontrado' ? 'Animal Encontrado' : 'Animal Desaparecido'),
          especie: noticeEspecie,
          raca: noticeRaca.trim() || 'SRD',
          sexo: noticeSexo,
          porte: noticePorte,
          corPelagem: noticeCor,
          caracteristicas: noticeCaracteristicas.trim() || undefined,
          bairro: noticeBairro,
          localDetalhe: noticeLocal.trim(),
          dataOcorrencia: new Date().toLocaleDateString('pt-BR'),
          telefoneContato: noticePhone.trim(),
          microchip: noticeChip.trim() || undefined,
          fotoUrl: noticeFotoUrl,
          fotoAssinatura: noticeFotoSig
        },
        { isAdminUser: isVetAdm, approvedByName: userData?.nome }
      );

      showToast(
        isVetAdm
          ? 'Aviso publicado diretamente no Mural Oficial!'
          : 'Aviso enviado para aprovação! Um Veterinário ADM validará antes de exibir ao público.',
        'success',
        6500
      );

      setShowPublishModal(false);
      setNoticeNome('');
      setNoticeLocal('');
      setNoticeCaracteristicas('');
      setNoticeChip('');
      setNoticeFotoUrl(null);
      setNoticeFotoSig(null);
      await loadMural();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao enviar aviso.', 'error');
    } finally {
      setSubmittingNotice(false);
    }
  };

  const handleMarkResolved = async (noticeId: string) => {
    try {
      await markOwnMuralNoticeResolved(noticeId);
      showToast('Aviso encerrado como Reencontrado!', 'success');
      await loadMural();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao atualizar aviso.', 'error');
    }
  };

  const runVisualCrossMatch = useCallback(
    async (
      sigOverride?: ImageSignature | null,
      overrides?: {
        especie?: 'Todos' | 'Canino' | 'Felino';
        cor?: string;
        porte?: string;
        bairro?: string;
      }
    ) => {
      const sigToUse = sigOverride !== undefined ? sigOverride : querySignature;
      const esp = overrides?.especie ?? queryEspecie;
      const cor = overrides?.cor ?? queryCor;
      const porte = overrides?.porte ?? queryPorte;
      const bairro = overrides?.bairro ?? queryBairro;

      if (!sigToUse && esp === 'Todos' && cor === 'Todas' && porte === 'Todos' && bairro === 'Todos') {
        showToast('Envie uma foto ou selecione características do animal para cruzar.', 'info');
        return;
      }

      setMatching(true);
      try {
        const pool = await fetchImageSearchPool(role === 'admin');
        const withPhotos =
          pool.notices.filter((n) => Boolean(n.fotoUrl)).length +
          pool.pets.filter((p) => Boolean(p.fotoUrl || p.fotosPet?.[0])).length;
        setPoolInfo({
          withPhotos,
          total: pool.notices.length + pool.pets.length
        });

        const ranked = await rankDatabaseMatches(
          {
            signature: sigToUse,
            especie: esp,
            corPelagem: cor,
            porte,
            bairro
          },
          pool.notices,
          pool.pets
        );

        setVisualResults(ranked.visualMatches);
        setAttrResults(ranked.characteristicMatches);
        setHasSearchedImage(true);
      } catch (err: any) {
        console.error(err);
        showToast(err?.message || 'Erro ao cruzar banco de imagens.', 'error');
      } finally {
        setMatching(false);
      }
    },
    [querySignature, queryEspecie, queryCor, queryPorte, queryBairro, role, showToast]
  );

  const handleQueryPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMatching(true);
    try {
      const readerUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.readAsDataURL(file);
      });
      const sig = await extractImageSignatureFromFile(file);
      setQueryPreviewUrl(readerUrl);
      setQuerySignature(sig);
      await runVisualCrossMatch(sig);
    } catch {
      showToast('Não foi possível processar esta imagem.', 'error');
    } finally {
      setMatching(false);
      e.target.value = '';
    }
  };

  const lostCount = approvedNotices.filter((n) => n.tipo === 'perdido').length;
  const foundCount = approvedNotices.filter((n) => n.tipo === 'encontrado').length;

  const filteredNotices = approvedNotices.filter((n) => {
    if (filterTipo !== 'todos' && n.tipo !== filterTipo) return false;
    if (filterBairro !== 'Todos' && n.bairro !== filterBairro) return false;
    return true;
  });

  return (
    <div className="space-y-4 sm:space-y-5 py-4 sm:py-5 font-sans">
      {/* Top Bento Row: Hero + Situação do Mural lado a lado */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 rounded-3xl bg-gradient-to-br from-[#0B4F8A] via-[#0B5A7A] to-[#0D6838] text-white p-5 sm:p-7 shadow-sm border border-slate-200/20 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-emerald-100 text-xs font-semibold">
              <Megaphone className="w-3.5 h-3.5 text-amber-300" />
              <span>REDE MUNICIPAL DE REENCONTRO • ITAIÓPOLIS - SC</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Mural de Perdidos &amp; Cruzamento de Imagens
            </h1>
            <p className="text-sm text-sky-100 max-w-2xl leading-relaxed">
              Consulte avisos oficiais aprovados pelos médicos veterinários, publique alertas caso perca ou encontre um animal e compare fotos com o banco de dados do município.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => openPublishWithTipo('perdido')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-sm text-slate-950 bg-[#F9C72C] hover:bg-[#F8BE12] shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Perdi meu Pet</span>
            </button>
            <button
              type="button"
              onClick={() => openPublishWithTipo('encontrado')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-sm text-slate-900 bg-white hover:bg-slate-100 shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              <PawPrint className="w-4 h-4 text-[#0D6838]" />
              <span>Encontrei um Animal</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cruzar')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm text-white bg-white/15 hover:bg-white/25 border border-white/25 transition-colors flex items-center justify-center gap-2"
            >
              <Camera className="w-4 h-4 text-emerald-300" />
              <span>Cruzar Foto com Banco</span>
            </button>
          </div>
        </div>

        {/* Painel Claro de Status ("Tem bichinho perdido ou não?") */}
        <div
          className={`lg:col-span-4 p-5 rounded-3xl border shadow-xs flex flex-col justify-between gap-3 ${
            approvedNotices.length > 0
              ? 'bg-rose-50 border-rose-200 text-rose-950'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  approvedNotices.length > 0 ? 'bg-rose-600 text-white' : 'bg-[#0D6838] text-white'
                }`}
              >
                {approvedNotices.length > 0 ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>
              <span className="px-3 py-1 rounded-full bg-white/85 border border-current/20 text-xs font-bold shrink-0">
                Moderação Vet ADM
              </span>
            </div>

            <div>
              <p className="font-bold text-sm sm:text-base leading-snug">
                {approvedNotices.length > 0
                  ? `Alerta Ativo: ${lostCount} ${lostCount === 1 ? 'animal perdido' : 'animais perdidos'} e ${foundCount} ${foundCount === 1 ? 'encontrado' : 'encontrados'}`
                  : 'Situação do Mural: Nenhum animal perdido aguardando confirmação'}
              </p>
              <p className="text-xs opacity-85 mt-1 leading-relaxed">
                {approvedNotices.length > 0
                  ? 'Avisos revisados e aprovados pelos veterinários administradores.'
                  : 'Envie um aviso com foto para moderação ou teste o cruzamento visual.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-current/10 text-xs">
            <div className="px-3 py-2 rounded-xl bg-white/80">
              <p className="font-bold text-slate-900 text-base leading-none">{lostCount}</p>
              <p className="text-slate-600 mt-0.5 font-medium">Perdidos</p>
            </div>
            <div className="px-3 py-2 rounded-xl bg-white/80">
              <p className="font-bold text-slate-900 text-base leading-none">{foundCount}</p>
              <p className="text-slate-600 mt-0.5 font-medium">Encontrados</p>
            </div>
          </div>
        </div>
      </div>

      {/* Barra Unificada de Navegação + Filtros */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 sm:p-2.5 shadow-xs space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('mural')}
            className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'mural'
                ? 'bg-[#0D6838] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>Mural de Avisos ({approvedNotices.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cruzar')}
            className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'cruzar'
                ? 'bg-[#0B4F8A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Cruzar Foto no Banco de Imagens</span>
          </button>
        </div>

        {activeTab === 'mural' && (
          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-1">
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'todos', label: `Todos (${approvedNotices.length})` },
                { key: 'perdido', label: `Perdidos (${lostCount})` },
                { key: 'encontrado', label: `Encontrados (${foundCount})` }
              ].map((t) => (
                <button
                  type="button"
                  key={t.key}
                  onClick={() => setFilterTipo(t.key as 'todos' | 'perdido' | 'encontrado')}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                    filterTipo === t.key
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <select
              value={filterBairro}
              onChange={(e) => setFilterBairro(e.target.value)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-800 outline-none focus:border-[#0D6838]"
            >
              <option value="Todos">Bairro: Todos</option>
              {BAIRROS_ITAIOPOLIS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {activeTab === 'mural' ? (
        <div className="space-y-6">

          {/* Lista Pública do Mural */}
          {loadingMural ? (
            <div className="p-14 text-center bg-white rounded-2xl border border-slate-200 shadow-xs">
              <div className="inline-block w-8 h-8 border-2 border-[#0D6838] border-t-transparent rounded-full animate-spin mb-2" />
              <p className="text-sm font-semibold text-slate-600">Carregando mural oficial...</p>
            </div>
          ) : filteredNotices.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredNotices.map((item) => {
                const isLost = item.tipo === 'perdido';
                const canResolve = role === 'admin' || (user && item.autorId === user.uid);
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl bg-white border shadow-sm overflow-hidden flex flex-col justify-between ${
                      isLost ? 'border-rose-200' : 'border-sky-200'
                    }`}
                  >
                    <div>
                      <div className="relative h-52 bg-slate-100 border-b border-slate-200 flex items-center justify-center overflow-hidden">
                        {item.fotoUrl ? (
                          <img
                            src={item.fotoUrl}
                            alt={item.nomeAnimal}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-2xl bg-slate-200 text-slate-500 flex items-center justify-center">
                            <PawPrint className="w-8 h-8" />
                          </div>
                        )}
                        <span
                          className={`absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-bold text-white shadow-xs ${
                            isLost ? 'bg-rose-600' : 'bg-[#0B4F8A]'
                          }`}
                        >
                          {isLost ? 'PERDIDO' : 'ENCONTRADO'}
                        </span>
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-[#0D6838] border border-emerald-200 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Aprovado ADM</span>
                        </span>
                      </div>

                      <div className="p-5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-lg text-slate-900 leading-tight">
                            {item.nomeAnimal}
                          </h3>
                          <span className="text-xs font-mono text-slate-500 shrink-0">{item.dataOcorrencia}</span>
                        </div>

                        <p className="text-xs font-medium text-slate-600">
                          {item.especie} • {item.raca || 'SRD'} • Porte {item.porte} • {item.corPelagem}
                        </p>

                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                          <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#0D6838] shrink-0" />
                            <span>
                              {item.bairro} — {item.localDetalhe}
                            </span>
                          </p>
                          {item.caracteristicas && (
                            <p className="text-slate-600">{item.caracteristicas}</p>
                          )}
                          {item.microchip && (
                            <p className="font-mono text-[#0D6838] font-semibold">
                              Microchip: {item.microchip}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="p-5 pt-0 space-y-2">
                      <a
                        href={`https://wa.me/55${item.telefoneContato.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-white bg-[#0D6838] hover:bg-[#084725] flex items-center justify-center gap-2 transition-colors"
                      >
                        <Phone className="w-4 h-4" />
                        <span>Contatar: {item.telefoneContato}</span>
                      </a>

                      {canResolve && (
                        <button
                          type="button"
                          onClick={() => void handleMarkResolved(item.id)}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Marcar como Reencontrado</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-10 sm:p-14 text-center rounded-2xl bg-white border border-dashed border-slate-300 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#0D6838] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h3 className="font-bold text-lg text-slate-900">
                  Nenhum aviso ativo no Mural no momento
                </h3>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Não há animais perdidos ou encontrados publicados com os filtros selecionados. Se você perdeu ou encontrou um animal, publique um aviso para aprovação dos veterinários ou use o cruzamento por foto.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openPublishWithTipo('perdido')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm text-white bg-[#0D6838] hover:bg-[#084725]"
                >
                  Perdi meu Pet
                </button>
                <button
                  type="button"
                  onClick={() => openPublishWithTipo('encontrado')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm text-white bg-[#0B4F8A] hover:bg-[#083D6C]"
                >
                  Encontrei um Animal
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('cruzar')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200"
                >
                  Cruzar Foto no Banco
                </button>
              </div>
            </div>
          )}

          {/* Meus Avisos Enviados (Aguardando ADM / Histórico) */}
          {user && myNotices.length > 0 && (
            <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#0B4F8A]" />
                <span>Meus Avisos Enviados ({myNotices.length})</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {myNotices.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-700">{m.id}</span>
                      {m.statusAprovacao === 'aprovado' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-semibold">
                          Publicado no Mural
                        </span>
                      ) : m.statusAprovacao === 'rejeitado' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 font-semibold">
                          Recusado ADM
                        </span>
                      ) : m.statusAprovacao === 'resolvido' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold">
                          Reencontrado
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold">
                          Aguardando Vet ADM
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-sm text-slate-900">
                      {m.nomeAnimal} ({m.tipo === 'perdido' ? 'Perdido' : 'Encontrado'})
                    </p>
                    <p className="text-slate-600">
                      {m.bairro} • {m.localDetalhe}
                    </p>
                    {m.statusAprovacao === 'rejeitado' && m.motivoRejeicao && (
                      <p className="text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-200">
                        Motivo: {m.motivoRejeicao}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ABA DE CRUZAMENTO POR BANCO DE IMAGENS */
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Upload de Foto */}
            <div className="lg:col-span-5 space-y-3">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                1. Foto do Animal Perdido ou Encontrado
              </label>

              {queryPreviewUrl ? (
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3]">
                  <img
                    src={queryPreviewUrl}
                    alt="Foto enviada para comparação"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setQueryPreviewUrl(null);
                      setQuerySignature(null);
                    }}
                    aria-label="Remover foto da busca"
                    className="absolute top-2.5 right-2.5 min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  {querySignature && (
                    <div className="absolute bottom-2.5 left-2.5 right-2.5 px-3 py-2 rounded-xl bg-white/95 border border-slate-200 text-xs flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        Tom detectado: <strong>{querySignature.dominantTone}</strong>
                      </span>
                      <span className="font-mono text-[#0B4F8A] font-semibold">
                        #{querySignature.dHash.slice(0, 6)}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <label className="min-h-[220px] rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#0B4F8A] bg-slate-50 hover:bg-sky-50/40 flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-colors">
                  <div className="w-12 h-12 rounded-2xl bg-sky-100 text-[#0B4F8A] flex items-center justify-center mb-3">
                    <Camera className="w-6 h-6" />
                  </div>
                  <p className="font-bold text-sm text-slate-900">
                    Selecionar ou Tirar Foto do Animal
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    O sistema extrai a assinatura visual de cores e formatos no próprio navegador e cruza com o banco municipal.
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleQueryPhotoSelect(e)}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Filtros de Apoio ao Cruzamento */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#0B4F8A]" />
                    <span>2. Quer ajudar a filtrar? (Opcional)</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    Assim que você envia a foto ao lado, o sistema já busca os animais mais parecidos. Se quiser, escolha espécie, cor ou bairro.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Espécie
                    </label>
                    <select
                      value={queryEspecie}
                      onChange={(e) => setQueryEspecie(e.target.value as 'Todos' | 'Canino' | 'Felino')}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none focus:border-[#0B4F8A]"
                    >
                      <option value="Todos">Todas as Espécies</option>
                      <option value="Canino">Cachorro (Canino)</option>
                      <option value="Felino">Gato (Felino)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Pelagem / Cor
                    </label>
                    <select
                      value={queryCor}
                      onChange={(e) => setQueryCor(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none focus:border-[#0B4F8A]"
                    >
                      <option value="Todas">Todas as Cores</option>
                      {PELAGEM_OPCOES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Porte
                    </label>
                    <select
                      value={queryPorte}
                      onChange={(e) => setQueryPorte(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none focus:border-[#0B4F8A]"
                    >
                      <option value="Todos">Todos os Portes</option>
                      <option value="Pequeno">Pequeno</option>
                      <option value="Médio">Médio</option>
                      <option value="Grande">Grande</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Bairro
                    </label>
                    <select
                      value={queryBairro}
                      onChange={(e) => setQueryBairro(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none focus:border-[#0B4F8A]"
                    >
                      <option value="Todos">Todos os Bairros</option>
                      {BAIRROS_ITAIOPOLIS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  disabled={matching}
                  onClick={() => void runVisualCrossMatch()}
                  className="w-full min-h-[46px] px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#0B4F8A] hover:bg-[#083D6C] shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Search className="w-4 h-4" />
                  <span>{matching ? 'Comparando banco de imagens...' : 'Cruzar com Banco de Imagens'}</span>
                </button>
                <p className="text-xs text-slate-500">
                  Comparação visual local gratuita (assinatura de gradientes/cores + filtros) respeitando a LGPD.
                </p>
              </div>
            </div>
          </div>

          {/* Resultados do Cruzamento */}
          {hasSearchedImage && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-slate-900">
                  Possíveis Correspondências Encontradas
                </h3>
                <span className="text-xs font-semibold text-slate-600 bg-white border border-slate-200 px-3 py-1 rounded-full">
                  {poolInfo.withPhotos} fotos analisadas • {poolInfo.total} registros na base
                </span>
              </div>

              {visualResults.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {visualResults.map((item) => (
                    <div
                      key={`${item.source}_${item.id}`}
                      className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative h-48 bg-slate-100 border-b border-slate-200">
                          {item.fotoUrl && (
                            <img
                              src={item.fotoUrl}
                              alt={item.nomeAnimal}
                              className="w-full h-full object-cover"
                            />
                          )}
                          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-bold bg-[#0B4F8A] text-white shadow-xs">
                            {item.scoreTotal}% compatível
                          </span>
                          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-slate-800 border border-slate-200">
                            {item.source === 'mural'
                              ? item.tipoAviso === 'perdido'
                                ? 'Mural • Perdido'
                                : 'Mural • Encontrado'
                              : 'Cadastro Oficial'}
                          </span>
                        </div>

                        <div className="p-4 space-y-2.5">
                          <div>
                            <h4 className="font-bold text-base text-slate-900">{item.nomeAnimal}</h4>
                            <p className="text-xs text-slate-500">
                              {item.especie} • {item.raca || 'SRD'} • {item.bairro || 'Itaiópolis'}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {item.motivos.map((m, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#0D6838] border border-emerald-200 text-xs font-medium"
                              >
                                {m}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="p-4 pt-0 space-y-2">
                        {item.rawPet && (
                          <button
                            type="button"
                            onClick={() => item.rawPet && onOpenPetCard(item.rawPet)}
                            className="w-full min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs text-white bg-[#0D6838] hover:bg-[#084725] flex items-center justify-center gap-1.5"
                          >
                            <QrCode className="w-4 h-4" />
                            <span>Ver Carteira Oficial</span>
                          </button>
                        )}
                        {item.contato && (
                          <a
                            href={`https://wa.me/55${item.contato.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs text-[#0B4F8A] bg-sky-50 hover:bg-sky-100 border border-sky-200 flex items-center justify-center gap-1.5"
                          >
                            <Phone className="w-4 h-4" />
                            <span>Contatar: {item.contato}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-2">
                  <p className="font-bold text-slate-800 text-sm">
                    Nenhuma foto cadastrada combinou fortemente com a imagem enviada ainda.
                  </p>
                  <p className="text-xs text-slate-500 max-w-lg mx-auto">
                    À medida que tutores, ONGs e veterinários sobem fotos nos cadastros e no Mural, o banco de imagens amplia sua cobertura. Você também pode publicar um aviso no Mural!
                  </p>
                </div>
              )}

              {attrResults.length > 0 && (
                <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">
                      Compatíveis por Características Cadastrais (registros sem foto)
                    </h4>
                    <p className="text-xs text-slate-500">
                      Animais da base que correspondem à espécie, porte ou bairro selecionados.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {attrResults.map((item) => (
                      <div
                        key={`attr_${item.source}_${item.id}`}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{item.nomeAnimal}</p>
                          <p className="text-slate-600 truncate">
                            {item.especie} • {item.bairro || 'Itaiópolis'}
                          </p>
                          <p className="text-[#0D6838] font-medium truncate">
                            {item.motivos.join(' • ')}
                          </p>
                        </div>
                        {item.rawPet && (
                          <button
                            type="button"
                            onClick={() => item.rawPet && onOpenPetCard(item.rawPet)}
                            className="min-h-[44px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 font-semibold text-slate-800 hover:bg-slate-100 shrink-0"
                          >
                            Ver
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modal de Publicação no Mural */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 bg-[#0D6838] text-white shrink-0">
              <div className="flex items-center gap-2.5">
                <Megaphone className="w-5 h-5" />
                <div>
                  <h3 className="font-bold text-base">Publicar Aviso no Mural</h3>
                  <p className="text-xs text-emerald-100">
                    {role === 'admin'
                      ? 'Publicação imediata (Veterinário ADM)'
                      : 'Passa por aprovação dos Veterinários ADM'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                aria-label="Fechar modal"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitNotice} className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Tipo de Aviso *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { key: 'perdido', label: 'Perdi meu Animal' },
                    { key: 'encontrado', label: 'Encontrei um Animal' }
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.key}
                      onClick={() => setNoticeTipo(opt.key as MuralNoticeType)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                        noticeTipo === opt.key
                          ? opt.key === 'perdido'
                            ? 'bg-rose-50 text-rose-800 border-rose-500 ring-1 ring-rose-500'
                            : 'bg-sky-50 text-[#0B4F8A] border-[#0B4F8A] ring-1 ring-[#0B4F8A]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {noticeTipo === 'perdido' && myOwnPets.length > 0 && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <p className="text-xs font-bold text-emerald-950">
                    É algum dos seus pets? Toque para preencher tudo automático:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {myOwnPets.map((pet) => (
                      <button
                        type="button"
                        key={pet.id}
                        onClick={() => handlePrefillFromOwnPet(pet)}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-xs font-bold text-slate-900 inline-flex items-center gap-2"
                      >
                        <PawPrint className="w-3.5 h-3.5 text-[#0D6838] shrink-0" />
                        <span>{pet.nomeAnimal}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Foto do Animal (recomendada para busca visual)
                </label>
                {noticeFotoUrl ? (
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={noticeFotoUrl}
                        alt="Prévia do animal"
                        className="w-14 h-14 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 text-xs">
                        <p className="font-bold text-emerald-900">Foto pronta para publicação</p>
                        {noticeFotoSig && (
                          <p className="text-emerald-800 truncate">
                            Tom detectado: {noticeFotoSig.dominantTone}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNoticeFotoUrl(null);
                        setNoticeFotoSig(null);
                      }}
                      className="min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 shrink-0"
                    >
                      Remover
                    </button>
                  </div>
                ) : (
                  <label className="min-h-[48px] w-full px-4 py-3 rounded-xl bg-slate-50 border border-dashed border-slate-300 hover:border-[#0D6838] flex items-center justify-center gap-2 cursor-pointer text-xs sm:text-sm font-semibold text-slate-700">
                    <Upload className="w-4 h-4 text-[#0D6838]" />
                    <span>{uploadingNoticePhoto ? 'Processando foto...' : 'Anexar ou Tirar Foto'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingNoticePhoto}
                      onChange={(e) => void handleNoticePhotoUpload(e)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    {noticeTipo === 'perdido' ? 'Nome do Animal *' : 'Nome (se tiver coleira)'}
                  </label>
                  <input
                    type="text"
                    required={noticeTipo === 'perdido'}
                    placeholder={noticeTipo === 'perdido' ? 'Ex: Thor' : 'Opcional (Ex: Sem identificação)'}
                    value={noticeNome}
                    onChange={(e) => setNoticeNome(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none focus:bg-white focus:border-[#0D6838]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Espécie *
                  </label>
                  <select
                    value={noticeEspecie}
                    onChange={(e) => setNoticeEspecie(e.target.value as 'Canino' | 'Felino' | 'Outro')}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none focus:bg-white focus:border-[#0D6838]"
                  >
                    <option value="Canino">Cachorro (Canino)</option>
                    <option value="Felino">Gato (Felino)</option>
                    <option value="Outro">Outro</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Cor / Pelagem *
                  </label>
                  <select
                    value={noticeCor}
                    onChange={(e) => setNoticeCor(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none"
                  >
                    {PELAGEM_OPCOES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Bairro *
                  </label>
                  <select
                    value={noticeBairro}
                    onChange={(e) => setNoticeBairro(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none"
                  >
                    {BAIRROS_ITAIOPOLIS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Onde foi visto / perdido pela última vez? *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Próximo à Praça Brasil, por volta das 17h"
                  value={noticeLocal}
                  onChange={(e) => setNoticeLocal(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none focus:bg-white focus:border-[#0D6838]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  WhatsApp / Telefone para Contato *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  placeholder="(47) 99999-9999"
                  value={noticePhone}
                  onChange={(e) => setNoticePhone(formatPhoneInput(e.target.value))}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none focus:bg-white focus:border-[#0D6838]"
                />
              </div>

              {/* Detalhes extras recolhíveis para não assustar o cidadão */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowMoreNoticeFields((prev) => !prev)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <span>Mais detalhes: Porte, Sexo, Raça e Microchip (Opcional)</span>
                  {showMoreNoticeFields ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {showMoreNoticeFields && (
                  <div className="p-3.5 bg-white border-t border-slate-200 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Porte</label>
                        <select
                          value={noticePorte}
                          onChange={(e) => setNoticePorte(e.target.value as 'Pequeno' | 'Médio' | 'Grande')}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none"
                        >
                          <option value="Pequeno">Pequeno</option>
                          <option value="Médio">Médio</option>
                          <option value="Grande">Grande</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Sexo</label>
                        <select
                          value={noticeSexo}
                          onChange={(e) => setNoticeSexo(e.target.value as 'Não informado' | 'Macho' | 'Fêmea')}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none"
                        >
                          <option value="Não informado">Não sei</option>
                          <option value="Macho">Macho</option>
                          <option value="Fêmea">Fêmea</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Raça</label>
                        <input
                          type="text"
                          placeholder="SRD"
                          value={noticeRaca}
                          onChange={(e) => setNoticeRaca(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Microchip (se souber)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Opcional"
                          value={noticeChip}
                          onChange={(e) => setNoticeChip(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base font-mono text-slate-900 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Detalhes Visuais
                        </label>
                        <input
                          type="text"
                          placeholder="Coleira azul, mancha no peito..."
                          value={noticeCaracteristicas}
                          onChange={(e) => setNoticeCaracteristicas(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingNotice || uploadingNoticePhoto}
                  className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white bg-[#0D6838] hover:bg-[#084725] disabled:opacity-50"
                >
                  {submittingNotice
                    ? 'Enviando...'
                    : role === 'admin'
                    ? 'Publicar no Mural'
                    : 'Enviar para Aprovação'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
