import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { BAIRROS_ITAIOPOLIS } from '../constants/bairros';
import {
  fetchUserPets,
  searchClaimableHistoricalPets,
  claimHistoricalPet,
  deleteOwnPet,
  togglePetMissingAlert
} from '../services/petService';
import { fetchUserCastrationRequests } from '../services/castrationService';
import { createMuralNotice } from '../services/muralService';
import { PetRegistration, CastrationRequest } from '../types';
import { formatPhoneInput } from '../utils/masks';
import {
  PlusCircle,
  PawPrint,
  QrCode,
  CheckCircle2,
  Clock,
  Search,
  X,
  Flame,
  Pencil,
  Trash2,
  UserCog,
  AlertTriangle,
  ShieldCheck,
  Syringe,
  MapPin,
  Calendar,
  Megaphone,
  Camera
} from 'lucide-react';
import { PetCategoryBadge } from './PetCategoryBadge';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface CitizenDashboardProps {
  onCadastrarNovo: () => void;
  onEditPet: (pet: PetRegistration) => void;
  onOpenPetCard: (pet: PetRegistration) => void;
}

export const CitizenDashboard: React.FC<CitizenDashboardProps> = ({
  onCadastrarNovo,
  onEditPet,
  onOpenPetCard
}) => {
  const { user, userData, role, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [pets, setPets] = useState<PetRegistration[]>([]);
  const [myCastrations, setMyCastrations] = useState<CastrationRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal de Reivindicação do Mutirão
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimSearch, setClaimSearch] = useState('');
  const [claimResults, setClaimResults] = useState<PetRegistration[]>([]);
  const [claiming, setClaiming] = useState(false);
  const [isClaimScannerOpen, setIsClaimScannerOpen] = useState(false);

  // Modal de Edição de Perfil
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileName, setProfileName] = useState(userData?.nome || '');
  const [profilePhone, setProfilePhone] = useState(userData?.telefone || '');
  const [profileBairro, setProfileBairro] = useState(userData?.bairro || BAIRROS_ITAIOPOLIS[0]);
  const [savingProfile, setSavingProfile] = useState(false);

  // Alerta de Desaparecimento
  const [missingModalPet, setMissingModalPet] = useState<PetRegistration | null>(null);
  const [missingLocal, setMissingLocal] = useState('');
  const [missingObs, setMissingObs] = useState('');
  const [togglingMissingId, setTogglingMissingId] = useState<string | null>(null);

  // Confirmação de exclusão
  const [petToDelete, setPetToDelete] = useState<PetRegistration | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPets = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [data, castrations] = await Promise.all([
        fetchUserPets(user.uid, userData?.cpf),
        fetchUserCastrationRequests(user.uid)
      ]);
      setPets(data);
      setMyCastrations(castrations);
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Erro ao carregar seus animais.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, userData, showToast]);

  useEffect(() => {
    void loadPets();
  }, [loadPets]);

  useEffect(() => {
    if (userData) {
      setProfileName(userData.nome || '');
      setProfilePhone(formatPhoneInput(userData.telefone || ''));
      setProfileBairro(userData.bairro || BAIRROS_ITAIOPOLIS[0]);
    }
  }, [userData]);

  const executeClaimSearch = async (termInput: string) => {
    const trimmed = termInput.trim();
    if (trimmed.length < 4) {
      showToast('Informe o número do microchip ou código do comprovante do mutirão.', 'info');
      return;
    }

    setClaiming(true);
    try {
      const matches = await searchClaimableHistoricalPets(trimmed);
      setClaimResults(matches);
      if (matches.length === 0) {
        showToast('Nenhum pet encontrado com esse código exato. Confira os números no papel do mutirão.', 'info');
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao buscar no histórico.', 'error');
    } finally {
      setClaiming(false);
    }
  };

  const handleSearchClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeClaimSearch(claimSearch);
  };

  const handleClaimPet = async (petId: string) => {
    if (!user) return;
    try {
      await claimHistoricalPet(petId, user.uid);
      showToast('Animal vinculado à sua conta com sucesso!', 'success');
      setShowClaimModal(false);
      setClaimSearch('');
      setClaimResults([]);
      await loadPets();
    } catch (err: any) {
      showToast(err?.message || 'Não foi possível vincular este animal.', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) {
      showToast('Informe seu nome completo.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        nome: profileName.trim(),
        telefone: profilePhone.trim(),
        bairro: profileBairro
      });
      showToast('Perfil atualizado com sucesso!', 'success');
      setShowProfileModal(false);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao atualizar perfil.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const openMissingModal = (pet: PetRegistration) => {
    setMissingModalPet(pet);
    setMissingLocal(pet.desaparecidoLocal || pet.bairro || BAIRROS_ITAIOPOLIS[0]);
    setMissingObs(pet.desaparecidoObs || '');
  };

  const handleConfirmMissing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!missingModalPet) return;
    if (!missingLocal.trim()) {
      showToast('Informe o bairro ou ponto de referência onde o animal foi visto.', 'error');
      return;
    }
    setTogglingMissingId(missingModalPet.id);
    try {
      await togglePetMissingAlert(
        missingModalPet.id,
        true,
        missingLocal.trim(),
        missingObs.trim() || undefined
      );
      await createMuralNotice(
        {
          tipo: 'perdido',
          autorId: user?.uid,
          autorNome: userData?.nome || missingModalPet.nomeTutor || 'Tutor',
          autorVinculo: role === 'admin' ? userData?.vetVinculo || 'prefeitura' : 'tutor',
          petId: missingModalPet.id,
          nomeAnimal: missingModalPet.nomeAnimal,
          especie: missingModalPet.especie,
          raca: missingModalPet.raca,
          sexo: missingModalPet.sexo,
          porte: missingModalPet.porte || (missingModalPet.especie === 'Felino' ? 'Pequeno' : 'Médio'),
          corPelagem: missingModalPet.fotoAssinatura?.dominantTone || 'Não informada',
          caracteristicas: missingObs.trim() || undefined,
          bairro: missingModalPet.bairro || 'Centro',
          localDetalhe: missingLocal.trim(),
          dataOcorrencia: new Date().toLocaleDateString('pt-BR'),
          telefoneContato: userData?.telefone || missingModalPet.telefoneTutor || '(47) 3652-2211',
          microchip: missingModalPet.microchip,
          fotoUrl: missingModalPet.fotoUrl || missingModalPet.fotosPet?.[0] || null,
          fotoAssinatura: missingModalPet.fotoAssinatura || null
        },
        { isAdminUser: role === 'admin', approvedByName: userData?.nome }
      );
      showToast(
        role === 'admin'
          ? `Alerta de ${missingModalPet.nomeAnimal} publicado no Mural Oficial.`
          : `Aviso de ${missingModalPet.nomeAnimal} enviado ao Mural! Será publicado após aprovação de um Veterinário ADM.`,
        'success',
        6000
      );
      setMissingModalPet(null);
      await loadPets();
    } catch (err: any) {
      showToast(err?.message || 'Não foi possível ativar o alerta de desaparecimento.', 'error');
    } finally {
      setTogglingMissingId(null);
    }
  };

  const handleMarkFound = async (pet: PetRegistration) => {
    setTogglingMissingId(pet.id);
    try {
      await togglePetMissingAlert(pet.id, false);
      showToast(`${pet.nomeAnimal} marcado como encontrado. Que ótima notícia!`, 'success');
      await loadPets();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao atualizar status do alerta.', 'error');
    } finally {
      setTogglingMissingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!petToDelete) return;
    setDeleting(true);
    try {
      await deleteOwnPet(petToDelete.id);
      showToast(`Cadastro de ${petToDelete.nomeAnimal} removido.`, 'success');
      setPetToDelete(null);
      await loadPets();
    } catch (err: any) {
      showToast(err?.message || 'Erro ao remover cadastro.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 py-5 sm:py-6 font-sans">
      {userData?.vetStatus === 'pendente' && (
        <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-sky-950 flex items-start gap-3">
          <Clock className="w-5 h-5 text-[#0B4F8A] shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm space-y-0.5">
            <p className="font-bold">
              Solicitação de Acesso Veterinário em Análise ({userData.crmv || 'CRMV informado'})
            </p>
            <p className="text-sky-900">
              Vínculo: <strong>{userData.vetVinculo === 'ong' ? 'ONG Parceira' : userData.vetVinculo === 'terceirizado' ? 'Clínica Terceirizada' : 'Prefeitura'}</strong>
              {userData.vetOrganizacao ? ` • ${userData.vetOrganizacao}` : ''}. Assim que um Administrador aprovar, a Mesa Veterinária e a moderação serão liberadas automaticamente.
            </p>
          </div>
        </div>
      )}

      {/* Banner do Cidadão */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B4F8A] via-[#0B5A7A] to-[#0D6838] text-white p-5 sm:p-8 shadow-sm border border-slate-200/20">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-emerald-100 text-xs font-semibold">
              <PawPrint className="w-3.5 h-3.5 text-amber-300" />
              <span>MEUS ANIMAIS • ÁREA DO CIDADÃO</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Olá, {userData?.nome ? userData.nome.split(' ')[0] : 'Tutor'}
            </h1>

            <p className="text-sm text-sky-100 max-w-xl leading-relaxed">
              Acompanhe seus animais vinculados, emita a carteirinha com QR Code no celular ou PC e ative alertas comunitários em caso de desaparecimento.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <span className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>CPF: {userData?.cpf || 'Cadastrado'}</span>
              </span>
              <span className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-700/80 border border-emerald-400/40 text-xs font-semibold text-white inline-flex items-center gap-1.5">
                <PawPrint className="w-4 h-4 shrink-0" />
                <span>
                  {pets.length} {pets.length === 1 ? 'Animal' : 'Animais'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <UserCog className="w-4 h-4 shrink-0" />
                <span>Editar Meus Dados</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onCadastrarNovo}
              className="min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-sm text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Cadastrar Novo Animal</span>
            </button>

            <button
              type="button"
              onClick={() => setShowClaimModal(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm text-white bg-white/15 hover:bg-white/25 border border-white/25 transition-colors flex items-center justify-center gap-2"
            >
              <Search className="w-4 h-4 text-amber-300" />
              <span>Vincular do Mutirão (1.363)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Solicitações de Castração */}
      {myCastrations.length > 0 && (
        <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0D6838] flex items-center justify-center shrink-0">
                <Syringe className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Minhas Solicitações de Castração
                </h3>
                <p className="text-xs font-medium text-slate-500">
                  Programa Municipal Gratuito • Secretaria de Meio Ambiente
                </p>
              </div>
            </div>
            <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-emerald-50 text-[#0D6838] border border-emerald-200 text-xs font-semibold">
              {myCastrations.length} {myCastrations.length === 1 ? 'solicitação' : 'solicitações'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {myCastrations.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-700 px-2 py-0.5 rounded-lg bg-white border border-slate-200">
                    {req.id}
                  </span>
                  {req.prioridadeCadUnico && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 font-semibold text-xs">
                      <Flame className="w-3 h-3 text-amber-600" />
                      <span>CadÚnico</span>
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{req.nomeAnimal}</h4>
                  <p className="text-xs text-slate-500 font-medium">
                    {req.especie} • {req.sexo} • {req.bairro}
                  </p>
                </div>

                {req.status === 'rejeitado' && req.motivoRejeicao && (
                  <p className="text-xs font-medium text-rose-700 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                    Motivo: {req.motivoRejeicao}
                  </p>
                )}

                <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Status:</span>
                  {req.status === 'agendado' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{req.dataAgendamento || 'Agendado'}</span>
                    </span>
                  ) : req.status === 'concluido' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Concluído</span>
                    </span>
                  ) : req.status === 'aprovado' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-sky-800 bg-sky-50 px-2.5 py-1 rounded-full border border-sky-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Aprovado</span>
                    </span>
                  ) : req.status === 'rejeitado' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-800 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Pendência</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Em Análise</span>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lista de Pets */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <PawPrint className="w-5 h-5 text-[#0D6838]" />
              <span>Meus Animais Cadastrados</span>
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Carteiras oficiais com QR Code e histórico clínico municipal
            </p>
          </div>
          <span className="text-xs font-semibold text-[#0D6838] bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            {pets.length} {pets.length === 1 ? 'animal registrado' : 'animais registrados'}
          </span>
        </div>

        {loading ? (
          <div className="p-14 text-center text-slate-500 text-sm bg-white rounded-2xl border border-slate-200 shadow-sm">
            <div className="inline-block w-8 h-8 border-2 border-[#0D6838] border-t-transparent rounded-full animate-spin mb-3" />
            <p className="font-semibold text-slate-700">Carregando seus animais...</p>
          </div>
        ) : pets.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {pets.map((pet) => {
              const canEditOrDelete = pet.status === 'pendente' || pet.status === 'rejeitado';
              const isTogglingThis = togglingMissingId === pet.id;
              return (
                <div
                  key={pet.id}
                  className={`group relative rounded-2xl bg-white border shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col justify-between ${
                    pet.desaparecido
                      ? 'border-rose-300 ring-1 ring-rose-200'
                      : 'border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <div>
                    <div className="relative h-48 bg-slate-100 overflow-hidden flex items-center justify-center border-b border-slate-200">
                      {pet.fotoUrl || pet.fotosPet?.[0] ? (
                        <img
                          src={pet.fotoUrl || pet.fotosPet[0]}
                          alt={pet.nomeAnimal}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center p-4 text-center">
                          <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#0D6838] flex items-center justify-center">
                            <PawPrint className="w-8 h-8" />
                          </div>
                          <span className="text-xs font-semibold text-[#0D6838] mt-2.5 bg-white border border-emerald-200 px-3 py-0.5 rounded-full">
                            {pet.especie}
                          </span>
                        </div>
                      )}

                      {pet.desaparecido && (
                        <div className="absolute top-3 left-3">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-white bg-rose-600 px-2.5 py-1 rounded-full shadow-sm">
                            <Megaphone className="w-3.5 h-3.5" />
                            <span>Desaparecido</span>
                          </span>
                        </div>
                      )}

                      <div className="absolute top-3 right-3">
                        {pet.status === 'concluido' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D6838] bg-white/95 border border-emerald-300 px-2.5 py-1 rounded-full shadow-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Concluído</span>
                          </span>
                        ) : pet.status === 'aprovado' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-900 bg-sky-50/95 border border-sky-200 px-2.5 py-1 rounded-full shadow-xs">
                            <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" />
                            <span>Aprovado</span>
                          </span>
                        ) : pet.status === 'rejeitado' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-900 bg-rose-50/95 border border-rose-200 px-2.5 py-1 rounded-full shadow-xs">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                            <span>Corrigir Dados</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 bg-amber-50/95 border border-amber-300 px-2.5 py-1 rounded-full shadow-xs">
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            <span>Aguardando Vet</span>
                          </span>
                        )}
                      </div>

                      <div className="absolute bottom-2.5 left-3">
                        <span className="text-xs font-semibold text-slate-700 bg-white/95 border border-slate-200 px-2.5 py-1 rounded-lg shadow-xs">
                          {pet.raca || 'SRD'} • {pet.sexo || 'Não informado'}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-xl text-slate-900 tracking-tight truncate">
                          {pet.nomeAnimal}
                        </h3>
                        {pet.pesoKg && (
                          <span className="text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-lg shrink-0">
                            {pet.pesoKg} kg
                          </span>
                        )}
                      </div>

                      <PetCategoryBadge pet={pet} size="sm" />

                      {pet.desaparecido && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
                          <p className="font-bold flex items-center gap-1.5">
                            <Megaphone className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            <span>Alerta público ativo</span>
                          </p>
                          <p className="text-rose-800">
                            Último local: <strong>{pet.desaparecidoLocal || pet.bairro}</strong>
                            {pet.desaparecidoObs ? ` • ${pet.desaparecidoObs}` : ''}
                          </p>
                        </div>
                      )}

                      {pet.status === 'rejeitado' && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
                          <p className="font-bold">Precisa corrigir um detalhe:</p>
                          <p>{pet.motivoRejeicao || 'Toque em Corrigir para atualizar os dados do pet.'}</p>
                        </div>
                      )}

                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500 font-medium">Microchip:</span>
                          <span className="font-mono font-semibold text-slate-900 bg-white px-2.5 py-0.5 rounded-lg border border-slate-200 select-all">
                            {pet.microchip || 'Pendente'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500 font-medium">Localização:</span>
                          <span className="font-medium text-slate-700 truncate max-w-[180px] inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{pet.bairro || 'Itaiópolis'}</span>
                          </span>
                        </div>
                      </div>

                      {pet.vacinas && pet.vacinas.length > 0 && (
                        <p className="text-xs text-[#0D6838] font-semibold flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            {pet.vacinas.length}{' '}
                            {pet.vacinas.length === 1
                              ? 'vacina/procedimento registrado'
                              : 'vacinas/procedimentos registrados'}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="p-5 pt-0 space-y-2">
                    <button
                      type="button"
                      onClick={() => onOpenPetCard(pet)}
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-xl font-semibold text-sm text-white bg-[#0D6838] hover:bg-[#084725] shadow-xs transition-colors flex items-center justify-center gap-2"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>Abrir Carteirinha &amp; QR</span>
                    </button>

                    {pet.desaparecido ? (
                      <button
                        type="button"
                        disabled={isTogglingThis}
                        onClick={() => void handleMarkFound(pet)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span>{isTogglingThis ? 'Atualizando...' : 'Já Encontrei meu Pet!'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isTogglingThis}
                        onClick={() => openMissingModal(pet)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <Megaphone className="w-4 h-4 text-amber-700" />
                        <span>Perdi meu Pet (Avisar Mural)</span>
                      </button>
                    )}

                    {canEditOrDelete && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onEditPet(pet)}
                          className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{pet.status === 'rejeitado' ? 'Corrigir' : 'Editar'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPetToDelete(pet)}
                          className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 flex items-center justify-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remover</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-10 sm:p-14 text-center rounded-2xl bg-white border border-dashed border-slate-300 shadow-sm space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#0D6838] flex items-center justify-center mx-auto">
              <PawPrint className="w-8 h-8" />
            </div>
            <div className="max-w-sm mx-auto space-y-1.5">
              <h3 className="font-bold text-lg text-slate-900">Nenhum animal cadastrado ainda</h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                Cadastre seu cão ou gato ou pesquise na base de 1.363 animais do mutirão municipal para vinculá-lo à sua conta.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onCadastrarNovo}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#0D6838] hover:bg-[#084725] shadow-sm transition-colors inline-flex items-center gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Cadastrar Novo Animal</span>
              </button>
              <button
                type="button"
                onClick={() => setShowClaimModal(true)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 transition-colors"
              >
                Buscar no Mutirão (1.363)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Reivindicação do Histórico */}
      {showClaimModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white text-slate-900 rounded-2xl p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-5 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0D6838] flex items-center justify-center shrink-0">
                  <Search className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Vincular Animal do Mutirão</h3>
                  <p className="text-xs font-medium text-slate-500">Base Histórica Oficial (1.363 Animais)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowClaimModal(false);
                  setClaimResults([]);
                  setClaimSearch('');
                }}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center"
                aria-label="Fechar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 leading-relaxed space-y-1">
              <p className="font-bold">Já castrou ou microchipou seu pet no mutirão da Prefeitura?</p>
              <p>
                Leia o código pela câmera ou digite o <strong>microchip (15 dígitos)</strong> ou o <strong>código histórico</strong> que está no papel de atendimento para puxar a carteirinha na hora.
              </p>
            </div>

            <form onSubmit={handleSearchClaim} className="space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ex: 900263003760121"
                  value={claimSearch}
                  onChange={(e) => setClaimSearch(e.target.value)}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-base focus:bg-white focus:border-[#0D6838] outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => setIsClaimScannerOpen(true)}
                  className="min-h-[46px] px-3.5 rounded-xl font-bold text-xs text-[#0D6838] bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 flex items-center gap-1.5 shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  <span className="hidden sm:inline">Ler QR</span>
                </button>
              </div>
              <button
                type="submit"
                disabled={claiming || claimSearch.trim().length < 4}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#0D6838] hover:bg-[#084725] disabled:opacity-50"
              >
                {claiming ? 'Procurando pet...' : 'Puxar Carteirinha do Mutirão'}
              </button>
            </form>

            {claimResults.length > 0 && (
              <div className="overflow-y-auto space-y-2.5 pt-1">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Selecione seu pet para vincular à sua conta:
                </p>
                {claimResults.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:border-emerald-300"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-slate-900 text-sm">
                          {item.nomeAnimal} ({item.especie} • {item.raca})
                        </p>
                        <PetCategoryBadge pet={item} size="sm" />
                      </div>
                      <p className="text-xs text-slate-500">
                        Tutor: <strong className="text-slate-700">{item.nomeTutor}</strong> • Chip:{' '}
                        <span className="font-mono font-semibold text-slate-900 bg-white px-2 py-0.5 rounded-lg border border-slate-200">
                          {item.microchip || 'S/N'}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleClaimPet(item.id)}
                      className="px-4 py-2 min-h-[44px] rounded-xl font-semibold text-xs text-white bg-[#0D6838] hover:bg-[#084725] shrink-0"
                    >
                      Vincular Pet
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Alerta de Desaparecimento */}
      {missingModalPet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-amber-50">
              <div className="flex items-center gap-2.5">
                <Megaphone className="w-5 h-5 text-amber-700" />
                <div>
                  <h3 className="font-bold text-base text-slate-900">Sinalizar Desaparecido</h3>
                  <p className="text-xs text-slate-600">{missingModalPet.nomeAnimal}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMissingModalPet(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-amber-100 text-slate-600 flex items-center justify-center"
                aria-label="Fechar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmMissing} className="p-5 space-y-4">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                O aviso será enviado ao <strong>Mural de Perdidos</strong> e ficará visível para toda Itaiópolis assim que um veterinário aprovar.
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Bairro / Último Local Visto *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Centro, próximo à Praça Brasil"
                  value={missingLocal}
                  onChange={(e) => setMissingLocal(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Observações (Coleira, Porte, Horário)
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Usava coleira azul, visto por volta das 18h."
                  value={missingObs}
                  onChange={(e) => setMissingObs(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setMissingModalPet(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={togglingMissingId === missingModalPet.id}
                  className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50"
                >
                  {togglingMissingId === missingModalPet.id ? 'Publicando...' : 'Publicar Alerta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Editar Perfil */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="font-bold text-base text-slate-900">Meus Dados de Contato</h3>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center"
                aria-label="Fechar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  WhatsApp / Telefone
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  placeholder="(47) 99999-9999"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(formatPhoneInput(e.target.value))}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Bairro
                </label>
                <select
                  value={profileBairro}
                  onChange={(e) => setProfileBairro(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
                >
                  {BAIRROS_ITAIOPOLIS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white bg-[#0D6838] hover:bg-[#084725] disabled:opacity-50"
                >
                  {savingProfile ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmar Remoção */}
      {petToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="font-bold text-lg text-slate-900">Remover cadastro?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Deseja realmente excluir o cadastro de <strong>{petToDelete.nomeAnimal}</strong>? Essa ação não pode ser desfeita.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPetToDelete(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? 'Removendo...' : 'Confirmar Exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
      <BarcodeScannerModal
        isOpen={isClaimScannerOpen}
        onClose={() => setIsClaimScannerOpen(false)}
        title="Ler Microchip / QR do Mutirão"
        onScanSuccess={(code) => {
          setClaimSearch(code);
          void executeClaimSearch(code);
        }}
      />
    </div>
  );
};
