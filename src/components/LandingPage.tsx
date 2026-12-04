import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  PawPrint,
  ShieldCheck,
  Search,
  QrCode,
  Syringe,
  ChevronRight,
  Heart,
  Building2,
  MapPin,
  ArrowRight,
  Shield,
  Smartphone,
  Camera,
  Download,
  AlertTriangle,
  Megaphone,
  CheckCircle2,
  Stethoscope,
  Image as ImageIcon
} from 'lucide-react';
import { BAIRROS_ITAIOPOLIS } from '../constants/bairros';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { fetchApprovedMuralNotices } from '../services/muralService';
import { MissingPetNotice } from '../types';
import { usePwaInstall } from '../hooks/usePwaInstall';

interface LandingPageProps {
  onCadastrarPet: () => void;
  onConsultarMicrochip: () => void;
  onLoginCidadao: () => void;
  onLoginVeterinario: () => void;
  onGoToAdoption: () => void;
  onGoToMural?: () => void;
  onOpenCastration?: () => void;
  onSearchChipDirectly?: (chip: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onCadastrarPet,
  onConsultarMicrochip,
  onLoginCidadao,
  onLoginVeterinario,
  onGoToAdoption,
  onGoToMural,
  onOpenCastration,
  onSearchChipDirectly
}) => {
  const [directSearchChip, setDirectSearchChip] = useState('');
  const [activeStep, setActiveStep] = useState<number>(1);
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  const [missingNotices, setMissingNotices] = useState<MissingPetNotice[]>([]);
  const [landingQrUrl, setLandingQrUrl] = useState<string>('');
  const { canInstallAndroid, isIosInstallable, promptInstall } = usePwaInstall();

  useEffect(() => {
    fetchApprovedMuralNotices()
      .then(setMissingNotices)
      .catch(console.error);

    QRCode.toDataURL(window.location.origin, {
      width: 220,
      margin: 1,
      color: { dark: '#0B4F8A', light: '#FFFFFF' }
    })
      .then(setLandingQrUrl)
      .catch(console.error);
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (directSearchChip.trim() && onSearchChipDirectly) {
      onSearchChipDirectly(directSearchChip.trim());
    } else {
      onConsultarMicrochip();
    }
  };

  const stepsData = [
    {
      step: 1,
      title: '1. Acesse no Navegador',
      desc: 'Funciona direto no celular ou computador, com instalação PWA leve.',
      icon: <Smartphone className="w-4 h-4 text-[#0B4F8A]" />,
      action: () => window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    {
      step: 2,
      title: '2. Entre com seu CPF',
      desc: 'Acesso individual protegido pela LGPD. Só você vê os seus pets.',
      icon: <ShieldCheck className="w-4 h-4 text-[#0D6838]" />,
      action: onLoginCidadao
    },
    {
      step: 3,
      title: '3. Cadastre ou Vincule',
      desc: 'Registre novos animais ou vincule do mutirão pelo nº do microchip.',
      icon: <PawPrint className="w-4 h-4 text-amber-700" />,
      action: onCadastrarPet
    },
    {
      step: 4,
      title: '4. Emita a Carteirinha',
      desc: 'Gere PDF oficial e QR Code para coleira e controle de vacinas.',
      icon: <QrCode className="w-4 h-4 text-teal-700" />,
      action: onConsultarMicrochip
    }
  ];

  const quickServices = [
    {
      title: 'Área do Cidadão',
      desc: 'Carteirinhas e vacinas via CPF',
      icon: <PawPrint className="w-5 h-5 text-[#0D6838]" />,
      iconBg: 'bg-emerald-50 border-emerald-200',
      onClick: onLoginCidadao
    },
    {
      title: 'Solicitar Castração',
      desc: 'Programa gratuito + CadÚnico',
      icon: <Syringe className="w-5 h-5 text-[#0B4F8A]" />,
      iconBg: 'bg-sky-50 border-sky-200',
      onClick: () => (onOpenCastration ? onOpenCastration() : onLoginCidadao())
    },
    {
      title: 'Feira de Adoção',
      desc: 'Cães e gatos para adoção',
      icon: <Heart className="w-5 h-5 text-rose-600" />,
      iconBg: 'bg-rose-50 border-rose-200',
      onClick: onGoToAdoption
    },
    {
      title: 'Acesso Veterinário',
      desc: 'Prefeitura, ONG e Terceirizado',
      icon: <Stethoscope className="w-5 h-5 text-slate-700" />,
      iconBg: 'bg-slate-100 border-slate-200',
      onClick: onLoginVeterinario
    }
  ];

  return (
    <div className="space-y-6 py-4 sm:py-6 font-sans">
      {/* Banner PWA para instalação no celular */}
      {(canInstallAndroid || isIosInstallable) && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0D6838] text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Instale o ItaPet na tela inicial do seu celular
              </p>
              <p className="text-xs text-slate-600">
                {canInstallAndroid
                  ? 'Acesso rápido às carteirinhas digitais e busca por QR Code.'
                  : 'No Safari (iPhone): toque em Compartilhar e depois em "Adicionar à Tela de Início".'}
              </p>
            </div>
          </div>
          {canInstallAndroid && (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D6838] hover:bg-[#084725] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Instalar Web App</span>
            </button>
          )}
        </div>
      )}

      {/* 1. HERO COMPACTO + PREVIEW DA CARTEIRA MODELO */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#083B66] via-[#0B526E] to-[#0D6838] text-white shadow-lg">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/5 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center p-5 sm:p-8 lg:p-10">
          {/* Esquerda: Proposta + Ações + Consulta Microchip */}
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-emerald-100">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>Portal Oficial de Identificação Animal • Itaiópolis - SC</span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl sm:text-4xl lg:text-[2.5rem] font-extrabold tracking-tight text-white leading-tight">
                Identidade Digital e Proteção para o seu Pet
              </h1>
              <p className="text-sm sm:text-base text-slate-100/90 leading-relaxed max-w-2xl">
                Cadastre seu cão ou gato gratuitamente, emita a carteirinha com QR Code, acompanhe vacinas e utilize o mural comunitário com moderação veterinária.
              </p>
            </div>

            {/* CTAs Principais */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onCadastrarPet}
                className="min-h-[46px] px-5 py-2.5 rounded-xl font-bold text-sm text-slate-950 bg-[#F9C72C] hover:bg-[#F8BE12] shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <PawPrint className="w-4 h-4" />
                <span>Cadastrar Meu Pet</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onLoginCidadao}
                className="min-h-[46px] px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-white/15 hover:bg-white/25 border border-white/25 transition-colors flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                <span>Entrar com CPF</span>
              </button>
            </div>

            {/* Busca por Microchip / QR */}
            <div className="bg-white p-3.5 sm:p-4 rounded-2xl shadow-md text-slate-900 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0B4F8A] uppercase tracking-wide flex items-center gap-1.5">
                  <Search className="w-4 h-4" />
                  <span>Consulta Rápida de Coleira / Microchip</span>
                </span>
                <span className="text-xs text-slate-500 font-semibold hidden sm:inline">
                  Privacidade LGPD
                </span>
              </div>

              <form onSubmit={handleHeroSearch} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Microchip (15 dígitos)"
                  value={directSearchChip}
                  onChange={(e) => setDirectSearchChip(e.target.value)}
                  className="flex-1 min-h-[44px] px-3.5 py-2 text-base font-mono font-semibold text-slate-900 placeholder:text-slate-400 bg-slate-50 rounded-xl border border-slate-300 focus:bg-white focus:border-[#0B4F8A] outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCameraScannerOpen(true)}
                    className="flex-1 sm:flex-initial min-h-[44px] px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm text-[#0D6838] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Ler QR</span>
                  </button>
                  <button
                    type="submit"
                    className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#0D6838] hover:bg-[#084725] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Search className="w-4 h-4" />
                    <span>Consultar</span>
                  </button>
                </div>
              </form>

              <p className="text-xs text-slate-500 leading-relaxed flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#0D6838] shrink-0" />
                <span>
                  Apenas o número exato do chip ou QR Code exibe a ficha pública mascarada. Tutores acessam seus pets em <strong>Meus Pets</strong>.
                </span>
              </p>
            </div>
          </div>

          {/* Direita: Painel Moldurado com Carteira Ilustrativa + Sinais de Confiança */}
          <div className="lg:col-span-5 hidden lg:block">
            <div className="p-3 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-xs space-y-3">
              <div className="w-full bg-white text-slate-900 rounded-xl shadow-lg overflow-hidden">
                <div className="bg-[#084725] text-white px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img src="/brasao_itaiopolis.png" alt="Brasão de Itaiópolis" className="h-6 w-auto bg-white rounded p-0.5" />
                    <div className="leading-tight">
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                        Prefeitura de Itaiópolis
                      </p>
                      <p className="text-xs font-extrabold">Modelo de Carteira Digital</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/40 text-xs font-bold text-emerald-100">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Exemplo</span>
                  </span>
                </div>

                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#0D6838]">
                        <PawPrint className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="font-extrabold text-lg text-slate-900 leading-tight">Rex (Modelo)</p>
                        <p className="text-xs text-slate-500 font-semibold">Canino • SRD • Porte Médio</p>
                      </div>
                    </div>
                    <div className="w-14 h-14 rounded-xl border border-slate-200 p-1 bg-white shrink-0">
                      {landingQrUrl ? (
                        <img src={landingQrUrl} alt="QR Code Ilustrativo" className="w-full h-full object-contain" />
                      ) : (
                        <QrCode className="w-full h-full text-[#0B4F8A]" />
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-900">Microchip</span>
                    <span className="font-mono font-extrabold text-slate-900">900000000000000</span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                    <span>Itaiópolis - SC</span>
                    <span className="font-semibold text-[#0D6838]">PDF + QR Code para coleira</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-white/10 border border-white/15">
                  <p className="text-sm font-extrabold text-white">1.363+</p>
                  <p className="text-xs text-emerald-100">Base Municipal</p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/10 border border-white/15">
                  <p className="text-sm font-extrabold text-white">100%</p>
                  <p className="text-xs text-emerald-100">Gratuito</p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/10 border border-white/15">
                  <p className="text-sm font-extrabold text-white">LGPD</p>
                  <p className="text-xs text-emerald-100">Dados Privados</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BENTO GRID PRINCIPAL: MURAL MODERADO + 4 SERVIÇOS RÁPIDOS */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Esquerda (7 cols): Mural de Perdidos & Busca Visual por Foto */}
        <div
          className={`lg:col-span-7 rounded-2xl border p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4 ${
            missingNotices.length > 0
              ? 'bg-rose-50/70 border-rose-200'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    missingNotices.length > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-emerald-50 text-[#0D6838] border border-emerald-200'
                  }`}
                >
                  {missingNotices.length > 0 ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : (
                    <Megaphone className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Mural de Perdidos & Cruzamento de Imagens
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    {missingNotices.length > 0
                      ? `${missingNotices.length} ${missingNotices.length === 1 ? 'aviso ativo aprovado' : 'avisos ativos aprovados'} pelos médicos veterinários.`
                      : 'Situação atual: nenhum animal perdido aguardando no Mural neste momento.'}
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                  missingNotices.length > 0
                    ? 'bg-white text-rose-800 border-rose-200'
                    : 'bg-emerald-50 text-[#0D6838] border-emerald-200'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Moderação Vet ADM</span>
              </span>
            </div>

            {missingNotices.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {missingNotices.slice(0, 4).map((notice) => (
                  <div
                    key={notice.id}
                    className="p-3.5 rounded-xl bg-white border border-rose-200 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 overflow-hidden flex items-center justify-center shrink-0">
                        {notice.fotoUrl ? (
                          <img
                            src={notice.fotoUrl}
                            alt={notice.nomeAnimal}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <PawPrint className="w-5 h-5 text-rose-500" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-xs font-bold text-white mb-0.5 ${
                            notice.tipo === 'perdido' ? 'bg-rose-600' : 'bg-[#0B4F8A]'
                          }`}
                        >
                          {notice.tipo === 'perdido' ? 'Perdido' : 'Encontrado'}
                        </span>
                        <h3 className="font-bold text-sm text-slate-900 truncate">{notice.nomeAnimal}</h3>
                        <p className="text-xs text-slate-600 truncate">
                          {notice.bairro} • {notice.corPelagem}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        notice.microchip && onSearchChipDirectly
                          ? onSearchChipDirectly(notice.microchip)
                          : onGoToMural?.()
                      }
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0"
                    >
                      Abrir
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0B4F8A]">
                    <ImageIcon className="w-4 h-4" />
                    <span>Busca Visual por Foto</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Encontrou um cão ou gato na rua? Suba a foto para cruzar com os avisos aprovados e animais para adoção sem expor dados privados.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0D6838]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Privacidade LGPD Garantida</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    O portal não lista animais de terceiros. Cada aviso no Mural só aparece ao público após validação de um Médico Veterinário.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs text-slate-500 font-medium">
              Prefeitura, ONGs parceiras e clínicas conveniadas
            </span>
            <button
              type="button"
              onClick={onGoToMural}
              className="min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#0B4F8A] hover:bg-[#083D6C] transition-colors inline-flex items-center gap-2"
            >
              <Camera className="w-4 h-4" />
              <span>Abrir Mural e Busca por Foto</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Direita (5 cols): Grid 2x2 de Serviços Essenciais */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {quickServices.map((srv) => (
            <button
              key={srv.title}
              type="button"
              onClick={srv.onClick}
              className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 hover:border-[#0D6838] hover:shadow-sm transition-all text-left flex flex-col justify-between gap-3 group min-h-[124px]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${srv.iconBg}`}>
                  {srv.icon}
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0D6838] group-hover:translate-x-0.5 transition-all" />
              </div>
              <div>
                <h3 className="font-bold text-sm sm:text-base text-slate-900">{srv.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">{srv.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. BENTO INFERIOR: 4 PASSOS + QR CODE MOBILE & COBERTURA */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Esquerda (8 cols): Passos + Benefícios */}
        <div className="lg:col-span-8 p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#0D6838]">
                Como Funciona
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                Cadastro simples e gratuito em 4 etapas
              </h2>
            </div>
            <button
              type="button"
              onClick={onCadastrarPet}
              className="min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#0D6838] hover:bg-[#084725] transition-colors inline-flex items-center gap-1.5"
            >
              <span>Começar Agora</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {stepsData.map((s) => {
              const isSelected = activeStep === s.step;
              return (
                <button
                  type="button"
                  key={s.step}
                  onClick={() => {
                    setActiveStep(s.step);
                    s.action();
                  }}
                  className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
                    isSelected
                      ? 'bg-emerald-50/50 border-[#0D6838] ring-1 ring-[#0D6838]/20'
                      : 'bg-slate-50/70 hover:bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                    {s.icon}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-slate-900">{s.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{s.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Localidades compactas dentro do card */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <MapPin className="w-4 h-4 text-[#0D6838] shrink-0" />
              <span>Atendimento Urbano e Rural em Itaiópolis - SC:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BAIRROS_ITAIOPOLIS.map((b) => (
                <span
                  key={b}
                  className="px-2.5 py-1 rounded-lg bg-slate-50 text-slate-600 border border-slate-200 text-xs font-medium"
                >
                  {b}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Direita (4 cols): Card Compacto Celular + QR Code + Zoonoses */}
        <div className="lg:col-span-4 p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between items-center text-center gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B4F8A]">
              <Building2 className="w-3.5 h-3.5" />
              <span>Acesse pelo Celular</span>
            </span>
            <h3 className="font-bold text-base text-slate-900">
              Carteirinha sempre no bolso
            </h3>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            {landingQrUrl ? (
              <img src={landingQrUrl} alt="QR Code ItaPet" className="w-32 h-32 rounded-lg object-contain" />
            ) : (
              <div className="w-32 h-32 flex items-center justify-center text-xs text-slate-400">
                Gerando QR...
              </div>
            )}
          </div>

          <p className="text-xs text-slate-600 leading-relaxed max-w-xs">
            Aponte a câmera do celular para abrir o Web App oficial ou guarde o atalho na tela inicial sem baixar da loja.
          </p>

          <button
            type="button"
            onClick={onConsultarMicrochip}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm text-[#0D6838] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center justify-center gap-2"
          >
            <QrCode className="w-4 h-4" />
            <span>Consultar Coleira / Chip</span>
          </button>
        </div>
      </section>

      <BarcodeScannerModal
        isOpen={isCameraScannerOpen}
        onClose={() => setIsCameraScannerOpen(false)}
        onScanSuccess={(chip) => {
          setDirectSearchChip(chip);
          if (onSearchChipDirectly) onSearchChipDirectly(chip);
          else onConsultarMicrochip();
        }}
      />
    </div>
  );
};
