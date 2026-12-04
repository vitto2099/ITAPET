import React, { useState, useEffect, useMemo, useCallback } from 'react';
import QRCode from 'qrcode';
import { PetRegistration } from '../types';
import { fetchAdminPetsPaginated } from '../services/petService';
import { BAIRROS_ITAIOPOLIS } from '../constants/bairros';
import { formatInt } from '../utils/masks';
import {
  Filter,
  RotateCcw,
  PawPrint,
  QrCode,
  Printer,
  ShieldCheck,
  ArrowLeft,
  X,
  FileText,
  List,
  Lock,
  Stethoscope,
  Camera,
  Landmark,
  Smartphone,
  Check,
  Pencil,
  Syringe,
  Megaphone
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { PetCategoryBadge } from './PetCategoryBadge';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { PetAdminEditModal } from './vet/PetAdminEditModal';
import { VaccineEntryModal } from './vet/VaccineEntryModal';

interface AnimalExplorerProps {
  onOpenPetCard: (pet: PetRegistration) => void;
  onOpenVetLogin?: () => void;
  onGoToCitizen?: () => void;
  initialPetId?: string;
}

export const AnimalExplorer: React.FC<AnimalExplorerProps> = ({
  onOpenPetCard,
  onOpenVetLogin,
  onGoToCitizen,
  initialPetId
}) => {
  const { role } = useAuth();
  const [pets, setPets] = useState<PetRegistration[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalBase, setTotalBase] = useState(0);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 24;

  // Filtros
  const [filterNomeAnimal, setFilterNomeAnimal] = useState('');
  const [filterNomeResponsavel, setFilterNomeResponsavel] = useState('');
  const [filterMicrochip, setFilterMicrochip] = useState('');
  const [filterEspecie, setFilterEspecie] = useState<'Todos' | 'Canino' | 'Felino'>('Todos');
  const [filterOrigem, setFilterOrigem] = useState<'Todos' | 'mutirao' | 'online'>('Todos');
  const [filterRaca, setFilterRaca] = useState('Todas');
  const [filterSexo, setFilterSexo] = useState<'Todos' | 'Fêmea' | 'Macho'>('Todos');
  const [filterBairro, setFilterBairro] = useState('Todos');

  const [selectedPet, setSelectedPet] = useState<PetRegistration | null>(null);
  const [mobileTab, setMobileTab] = useState<'filtros' | 'lista' | 'ficha'>('lista');
  const [showQrModal, setShowQrModal] = useState(false);
  const [floatingQrUrl, setFloatingQrUrl] = useState('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Ações veterinárias compartilhadas
  const [editModalPet, setEditModalPet] = useState<PetRegistration | null>(null);
  const [vaccineModalPet, setVaccineModalPet] = useState<PetRegistration | null>(null);

  const loadData = useCallback(async () => {
    if (role !== 'admin') return;
    setLoading(true);
    try {
      const res = await fetchAdminPetsPaginated({
        nomeAnimal: filterNomeAnimal,
        nomeTutor: filterNomeResponsavel,
        microchip: filterMicrochip,
        especie: filterEspecie,
        origem: filterOrigem,
        raca: filterRaca,
        sexo: filterSexo,
        bairro: filterBairro,
        page: currentPage,
        pageSize
      });
      setPets(res.items);
      setTotalCount(res.totalCount);
      setTotalBase(res.metrics.total);

      if (res.items.length > 0) {
        setSelectedPet((prev) => {
          if (initialPetId) {
            const match = res.items.find((p) => p.id === initialPetId || p.microchip === initialPetId);
            if (match) return match;
          }
          if (prev) {
            const refreshed = res.items.find((p) => p.id === prev.id);
            if (refreshed) return refreshed;
          }
          return res.items[0];
        });
      } else {
        setSelectedPet(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [
    role,
    filterNomeAnimal,
    filterNomeResponsavel,
    filterMicrochip,
    filterEspecie,
    filterOrigem,
    filterRaca,
    filterSexo,
    filterBairro,
    currentPage,
    initialPetId
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  useEffect(() => {
    const target = selectedPet?.microchip || selectedPet?.id;
    if (!target) {
      setFloatingQrUrl('');
      return;
    }
    const publicUrl = `${window.location.origin}/?consulta=${encodeURIComponent(target)}`;
    QRCode.toDataURL(publicUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#0D6838', light: '#ffffff' }
    })
      .then(setFloatingQrUrl)
      .catch(console.error);
  }, [selectedPet]);

  const listaRacas = useMemo(() => {
    const set = new Set<string>(['SRD', 'Poodle', 'Pinscher', 'Siamês', 'Persa', 'Labrador', 'Shih-tzu']);
    pets.forEach((p) => {
      if (p.raca && p.raca.trim()) set.add(p.raca.trim());
    });
    return ['Todas', ...Array.from(set).sort()];
  }, [pets]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filterNomeAnimal) count++;
    if (filterNomeResponsavel) count++;
    if (filterMicrochip) count++;
    if (filterEspecie !== 'Todos') count++;
    if (filterOrigem !== 'Todos') count++;
    if (filterSexo !== 'Todos') count++;
    if (filterRaca !== 'Todas') count++;
    if (filterBairro !== 'Todos') count++;
    return count;
  }, [
    filterNomeAnimal,
    filterNomeResponsavel,
    filterMicrochip,
    filterEspecie,
    filterOrigem,
    filterSexo,
    filterRaca,
    filterBairro
  ]);

  const resetFilters = () => {
    setFilterNomeAnimal('');
    setFilterNomeResponsavel('');
    setFilterMicrochip('');
    setFilterEspecie('Todos');
    setFilterOrigem('Todos');
    setFilterRaca('Todas');
    setFilterSexo('Todos');
    setFilterBairro('Todos');
    setCurrentPage(1);
  };

  const formatPetId = (pet: PetRegistration) => {
    if (pet.idOriginal) return `ITA${pet.idOriginal.padStart(4, '0')}BR`;
    return `ITA${pet.id.substring(0, 6).toUpperCase()}`;
  };

  const getPorteDisplay = (pet?: PetRegistration | null) => {
    if (!pet) return 'Não informado';
    if (pet.porte) return pet.porte;
    if (pet.pesoKg) {
      if (pet.pesoKg <= 10) return 'Pequeno';
      if (pet.pesoKg <= 25) return 'Médio';
      return 'Grande';
    }
    return pet.especie === 'Felino' ? 'Pequeno' : 'Médio';
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  if (role !== 'admin') {
    return (
      <div className="py-10 sm:py-14 px-4 max-w-xl mx-auto text-center space-y-6 font-sans">
        <div className="bg-white rounded-2xl border border-slate-200 p-7 sm:p-10 shadow-sm space-y-5">
          <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
            <img src="/logo.png" alt="ItaPet Itaiópolis" className="w-11 h-11 object-contain" />
          </div>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              <Lock className="w-3.5 h-3.5" />
              <span>ÁREA TÉCNICA DO MÉDICO VETERINÁRIO</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Base Geral de Animais do Município
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Em conformidade com a LGPD, apenas o Médico Veterinário autenticado pode consultar a base completa de tutores e animais do município.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onOpenVetLogin?.()}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#0D6838] hover:bg-[#084725] flex items-center justify-center gap-2"
            >
              <Stethoscope className="w-4 h-4" />
              <span>Acessar como Veterinário</span>
            </button>
            <button
              type="button"
              onClick={() => onGoToCitizen?.()}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center gap-2"
            >
              <PawPrint className="w-4 h-4 text-[#0D6838]" />
              <span>Ver Meus Próprios Animais</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-4 sm:py-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#0D6838] border border-emerald-200 flex items-center justify-center shrink-0">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-lg text-slate-900">Base Geral Veterinária</span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#0D6838] border border-emerald-200">
                SINPATINHAS / ITAPET
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Controle Populacional, Microchips e Averbações • Itaiópolis - SC
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <span className="min-h-[44px] inline-flex items-center text-xs text-slate-700 font-semibold bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200">
            Base: <strong className="text-[#0D6838] font-mono ml-1 mr-1">{formatInt(totalBase)}</strong> animais
          </span>
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar ({activeFiltersCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Abas Mobile */}
      <div className="lg:hidden flex items-center bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs gap-1">
        <button
          type="button"
          onClick={() => setMobileTab('filtros')}
          className={`flex-1 min-h-[44px] py-2 px-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
            mobileTab === 'filtros' ? 'bg-[#0D6838] text-white' : 'text-slate-600'
          }`}
        >
          <Filter className="w-4 h-4" />
          <span>Filtros</span>
          {activeFiltersCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-300 text-slate-950 text-xs font-bold leading-none">
              {activeFiltersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('lista')}
          className={`flex-1 min-h-[44px] py-2 px-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
            mobileTab === 'lista' ? 'bg-[#0D6838] text-white' : 'text-slate-600'
          }`}
        >
          <List className="w-4 h-4" />
          <span>Lista ({formatInt(totalCount)})</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('ficha')}
          className={`flex-1 min-h-[44px] py-2 px-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
            mobileTab === 'ficha' ? 'bg-[#0D6838] text-white' : 'text-slate-600'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Ficha</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* COLUNA 1: FILTROS */}
        <div
          className={`lg:col-span-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4 ${
            mobileTab !== 'filtros' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#0D6838]" />
              <span>Filtros Técnicos</span>
            </h3>
            <span className="text-xs font-semibold text-[#0D6838] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full font-mono">
              {formatInt(totalCount)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
              Espécie
            </label>
            <div className="flex flex-col gap-1.5">
              {[
                { key: 'Todos', label: 'Todos os Pets' },
                { key: 'Canino', label: 'Cães (Caninos)' },
                { key: 'Felino', label: 'Gatos (Felinos)' }
              ].map((esp) => {
                const active = filterEspecie === esp.key;
                return (
                  <button
                    type="button"
                    key={esp.key}
                    onClick={() => {
                      setFilterEspecie(esp.key as 'Todos' | 'Canino' | 'Felino');
                      setCurrentPage(1);
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors flex items-center justify-between ${
                      active
                        ? 'bg-[#0D6838] text-white border-[#0D6838]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{esp.label}</span>
                    {active && <Check className="w-4 h-4" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
              Origem do Registro
            </label>
            <div className="flex flex-col gap-1.5">
              {[
                { key: 'Todos', label: 'Todos', Icon: PawPrint },
                { key: 'mutirao', label: 'Mutirão Anterior', Icon: Landmark },
                { key: 'online', label: 'Cadastros Online', Icon: Smartphone }
              ].map(({ key, label, Icon }) => {
                const active = filterOrigem === key;
                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => {
                      setFilterOrigem(key as 'Todos' | 'mutirao' | 'online');
                      setCurrentPage(1);
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors flex items-center justify-between ${
                      active
                        ? 'bg-[#0B4F8A] text-white border-[#0B4F8A]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{label}</span>
                    </span>
                    {active && <Check className="w-4 h-4" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
              Nome do animal
            </label>
            <input
              type="text"
              placeholder="Ex: Rex, Murisca..."
              value={filterNomeAnimal}
              onChange={(e) => {
                setFilterNomeAnimal(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
              Nome do responsável
            </label>
            <input
              type="text"
              placeholder="Ex: Ana Maria..."
              value={filterNomeResponsavel}
              onChange={(e) => {
                setFilterNomeResponsavel(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
              Número do Microchip
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                placeholder="90026300..."
                value={filterMicrochip}
                onChange={(e) => {
                  setFilterMicrochip(e.target.value);
                  setCurrentPage(1);
                }}
                className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base font-mono text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
              />
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                title="Ler com câmera"
                aria-label="Ler microchip com câmera"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#0D6838] flex items-center justify-center shrink-0"
              >
                <Camera className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">Sexo</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['Todos', 'Fêmea', 'Macho'] as const).map((s) => (
                <button
                  type="button"
                  key={s}
                  onClick={() => {
                    setFilterSexo(s);
                    setCurrentPage(1);
                  }}
                  className={`min-h-[44px] py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                    filterSexo === s
                      ? 'bg-[#0D6838] text-white border-[#0D6838]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">Raça</label>
            <select
              value={filterRaca}
              onChange={(e) => {
                setFilterRaca(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
            >
              {listaRacas.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
              Bairro / Localidade
            </label>
            <select
              value={filterBairro}
              onChange={(e) => {
                setFilterBairro(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
            >
              <option value="Todos">Todos os Bairros</option>
              {BAIRROS_ITAIOPOLIS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTab('lista')}
              className="w-full min-h-[44px] py-2.5 rounded-xl font-semibold text-sm text-white bg-[#0D6838]"
            >
              Ver {formatInt(totalCount)} Animais Encontrados
            </button>
          </div>
        </div>

        {/* COLUNA 2: LISTA PAGINADA */}
        <div
          className={`lg:col-span-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3 ${
            mobileTab !== 'lista' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <PawPrint className="w-4 h-4 text-[#0D6838]" />
              <span>Lista de Animais</span>
            </h3>
            <span className="text-xs font-mono font-semibold text-slate-500">
              {formatInt(totalCount)} resultados
            </span>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-500 text-xs">
              <div className="inline-block w-6 h-6 border-2 border-[#0D6838] border-t-transparent rounded-full animate-spin mb-2" />
              <p className="font-semibold">Carregando registros...</p>
            </div>
          ) : pets.length > 0 ? (
            <>
              <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
                {pets.map((pet) => {
                  const isSelected = selectedPet?.id === pet.id;
                  return (
                    <button
                      type="button"
                      key={pet.id}
                      onClick={() => {
                        setSelectedPet(pet);
                        setMobileTab('ficha');
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors flex flex-col gap-2 ${
                        isSelected
                          ? 'bg-emerald-50/70 border-[#0D6838] ring-1 ring-[#0D6838]/30'
                          : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden text-[#0D6838]">
                            {pet.fotoUrl || pet.fotosPet?.[0] ? (
                              <img
                                src={pet.fotoUrl || pet.fotosPet[0]}
                                alt={pet.nomeAnimal}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <PawPrint className="w-5 h-5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm sm:text-base text-slate-900 truncate leading-tight">
                              {pet.nomeAnimal}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {pet.especie} • {pet.raca || 'SRD'} • {pet.sexo || 'N/I'}
                            </p>
                          </div>
                        </div>

                        <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-xs font-semibold text-slate-700 font-mono shrink-0">
                          {formatPetId(pet)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 w-full flex-wrap">
                        <span className="text-xs font-mono font-semibold text-slate-800 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                          {pet.microchip || 'Sem microchip'}
                        </span>
                        <PetCategoryBadge pet={pet} size="sm" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold text-slate-800 disabled:opacity-40"
                  >
                    Anterior
                  </button>
                  <span className="font-semibold text-slate-600">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold text-slate-800 disabled:opacity-40"
                  >
                    Próxima
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="py-16 text-center text-slate-500 text-xs space-y-3">
              <p className="font-semibold text-slate-700">Nenhum animal encontrado com esses filtros.</p>
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-50 text-[#0D6838] border border-emerald-200 font-semibold hover:bg-emerald-100"
              >
                Limpar filtros
              </button>
            </div>
          )}
        </div>

        {/* COLUNA 3: FICHA CADASTRAL */}
        <div
          className={`lg:col-span-5 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm ${
            mobileTab !== 'ficha' ? 'hidden lg:block' : 'block'
          }`}
        >
          {selectedPet ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setMobileTab('lista')}
                  className="lg:hidden min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#0D6838] px-3.5 py-2 rounded-xl"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Voltar à lista</span>
                </button>

                <span className="hidden lg:inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase tracking-wide">
                  <ShieldCheck className="w-4 h-4 text-[#0D6838]" />
                  <span>Ficha Cadastral Oficial</span>
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 inline-flex items-center gap-1.5"
                  >
                    <QrCode className="w-4 h-4 text-[#0D6838]" />
                    <span>QR Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPetCard(selectedPet)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-[#0D6838] hover:bg-[#084725] inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Carteirinha</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                    {selectedPet.nomeAnimal}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Prefeitura Municipal de Itaiópolis
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <PetCategoryBadge pet={selectedPet} size="sm" />
                  <span className="text-xs font-semibold font-mono text-[#0D6838] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                    {formatPetId(selectedPet)}
                  </span>
                </div>
              </div>

              {selectedPet.desaparecido && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <Megaphone className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Animal com alerta de desaparecimento ativo</span>
                  </p>
                  <p>
                    Último local: <strong>{selectedPet.desaparecidoLocal || selectedPet.bairro}</strong>
                    {selectedPet.desaparecidoObs ? ` • ${selectedPet.desaparecidoObs}` : ''}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm border-t border-slate-100 pt-4">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <p className="text-slate-500 font-semibold text-xs">Responsável</p>
                  <p className="font-bold text-slate-900 truncate mt-0.5">
                    {selectedPet.nomeTutor || 'Tutor Municipal'}
                  </p>
                  <p className="text-xs font-mono text-slate-500 mt-0.5">
                    {selectedPet.cpfTutor || 'Cadastro Oficial'}
                  </p>
                </div>

                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <p className="text-slate-500 font-semibold text-xs">Data do Registro</p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {selectedPet.dataProcedimento ||
                      new Date(selectedPet.criadoEm).toLocaleDateString('pt-BR')}
                  </p>
                </div>

                <div className="col-span-2 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <p className="text-emerald-900 font-bold text-xs">Microchip (15 Dígitos)</p>
                  <p className="font-mono font-bold text-base text-slate-900 tracking-wider mt-1 bg-white px-3 py-1.5 rounded-lg border border-emerald-200 select-all">
                    {selectedPet.microchip || 'Pendente'}
                  </p>
                </div>

                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <p className="text-slate-500 font-semibold text-xs">Espécie</p>
                  <p className="font-bold text-slate-900 mt-0.5">{selectedPet.especie}</p>
                </div>

                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <p className="text-slate-500 font-semibold text-xs">Raça & Sexo</p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {selectedPet.raca || 'SRD'} • {selectedPet.sexo || 'N/I'}
                  </p>
                </div>

                <div className="col-span-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <p className="text-slate-500 font-semibold text-xs">Porte / Bairro</p>
                  <p className="font-bold text-slate-900 mt-0.5 truncate">
                    {getPorteDisplay(selectedPet)} • {selectedPet.bairro || 'Itaiópolis'}
                  </p>
                </div>
              </div>

              {/* Ações Veterinárias Diretas na Ficha */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditModalPet(selectedPet)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-[#0B4F8A] bg-sky-50 hover:bg-sky-100 border border-sky-200 flex items-center justify-center gap-2 transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                  <span>Editar / Microchip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVaccineModalPet(selectedPet)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 flex items-center justify-center gap-2 transition-colors"
                >
                  <Syringe className="w-4 h-4" />
                  <span>Lançar Vacina</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenPetCard(selectedPet)}
                className="w-full min-h-[44px] py-3 rounded-xl font-semibold text-sm text-white bg-[#0D6838] hover:bg-[#084725] transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <PawPrint className="w-4 h-4" />
                <span>Emitir Carteira Completa</span>
              </button>
            </div>
          ) : (
            <div className="py-20 text-center text-slate-400 text-xs">
              <PawPrint className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="font-semibold">Selecione um animal na lista para ver a ficha.</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal QR */}
      {showQrModal && selectedPet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-xs bg-white rounded-2xl p-6 shadow-2xl border border-slate-200 text-center space-y-4 text-slate-900">
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              aria-label="Fechar modal"
              className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[#0D6838] font-bold text-sm pt-2">
              <PawPrint className="w-4 h-4" />
              <span>{formatPetId(selectedPet)}</span>
            </div>

            <div className="relative inline-block p-3 rounded-xl bg-white border border-slate-200">
              {floatingQrUrl ? (
                <img src={floatingQrUrl} alt="QR Code" className="w-44 h-44 mx-auto rounded-lg" />
              ) : (
                <div className="w-44 h-44 flex items-center justify-center font-semibold text-slate-500">
                  Gerando...
                </div>
              )}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border border-emerald-300 flex items-center justify-center text-[#0D6838]">
                <PawPrint className="w-5 h-5" />
              </div>
            </div>

            <div>
              <h3 className="text-lg font-bold uppercase text-slate-900">{selectedPet.nomeAnimal}</h3>
              <p className="text-xs font-mono font-semibold text-[#0D6838]">
                {selectedPet.microchip || selectedPet.id}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="w-full min-h-[44px] py-2.5 rounded-xl font-semibold text-sm text-white bg-[#0D6838] hover:bg-[#084725]"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Modais Compartilhados */}
      {editModalPet && (
        <PetAdminEditModal
          pet={editModalPet}
          onClose={() => setEditModalPet(null)}
          onSaved={() => void loadData()}
        />
      )}

      {vaccineModalPet && (
        <VaccineEntryModal
          pet={vaccineModalPet}
          onClose={() => setVaccineModalPet(null)}
          onSaved={() => void loadData()}
        />
      )}

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        title="Buscar Microchip por Câmera"
        onScanSuccess={(code) => {
          setFilterMicrochip(code);
          setCurrentPage(1);
          setMobileTab('lista');
        }}
      />
    </div>
  );
};
