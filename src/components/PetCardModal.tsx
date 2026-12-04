import React, { useEffect, useState, useRef } from 'react';
import QRCode from 'qrcode';
import { PetRegistration } from '../types';
import { exportPetCardToPdf } from '../utils/pdfExport';
import { PetCategoryBadge } from './PetCategoryBadge';
import { getPetAvatarEmoji } from '../utils/petEmoji';
import { useToast } from '../contexts/ToastContext';
import {
  X,
  QrCode,
  Printer,
  Share2,
  Syringe,
  Award,
  PawPrint,
  CheckCircle2,
  Download,
  AlertTriangle
} from 'lucide-react';

interface PetCardModalProps {
  pet: PetRegistration | null;
  onClose: () => void;
  isPublicView?: boolean;
}

export const PetCardModal: React.FC<PetCardModalProps> = ({
  pet,
  onClose,
  isPublicView = false
}) => {
  const { showToast } = useToast();
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const qrIdentifier = pet?.microchip || pet?.id || '';

  useEffect(() => {
    if (!qrIdentifier) return;
    let active = true;
    const publicUrl = `${window.location.origin}/?consulta=${encodeURIComponent(qrIdentifier)}`;
    QRCode.toDataURL(publicUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#0B4F8A', light: '#ffffff' }
    })
      .then((url) => {
        if (active) setQrCodeDataUrl(url);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [qrIdentifier]);

  if (!pet) return null;

  const maskName = (name: string) => {
    if (!name) return 'Não informado';
    if (name.includes('***')) return name;
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[1]?.charAt(0)}***`;
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/?consulta=${encodeURIComponent(qrIdentifier)}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Carteira ItaPet - ${pet.nomeAnimal}`,
          text: `Identificação oficial de ${pet.nomeAnimal} no ItaPet Itaiópolis.`,
          url
        });
        return;
      } catch {
        // Fallback para cópia
      }
    }

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      showToast('Link da carteirinha copiado!', 'success');
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleExportPdf = async () => {
    if (!cardRef.current) return;
    setIsExportingPdf(true);
    try {
      const ok = await exportPetCardToPdf(pet, cardRef.current);
      if (ok) showToast('Carteirinha gerada com sucesso!', 'success');
      else showToast('Não foi possível gerar o PDF agora.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const statusLabel =
    pet.status === 'concluido'
      ? 'Microchipado'
      : pet.status === 'aprovado'
      ? 'Homologado'
      : pet.status === 'rejeitado'
      ? 'Retificação'
      : 'Em Validação';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[94vh]">
        {/* Cabeçalho do Modal (Limpo e Sem Truncar) */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#0B4F8A] text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <img
              src="/brasao_itaiopolis.png"
              alt="Brasão de Itaiópolis"
              className="h-9 w-auto bg-white rounded-lg p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-sm sm:text-base text-white">
                  Carteira Animal Oficial
                </h3>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/40 text-emerald-100">
                  Itaiópolis - SC
                </span>
              </div>
              <p className="text-xs text-blue-100 truncate">
                Secretaria de Agricultura e Meio Ambiente
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar carteirinha"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center no-print shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-3.5 sm:p-6 overflow-y-auto space-y-5 bg-slate-50/70">
          {pet.desaparecido && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm">
                <p className="font-bold">ALERTA: ANIMAL SINALIZADO COMO DESAPARECIDO</p>
                {pet.desaparecidoLocal && (
                  <p className="mt-0.5">Último local informado: {pet.desaparecidoLocal}</p>
                )}
                <p className="mt-0.5 font-semibold">
                  Se encontrou este animal, ligue para a Secretaria: (47) 3652-2211.
                </p>
              </div>
            </div>
          )}

          {/* Carteira Imprimível */}
          <div
            ref={cardRef}
            className="carteira-print-container relative p-4 sm:p-6 rounded-2xl bg-white border border-emerald-700/30 shadow-sm overflow-hidden"
          >
            <div className="absolute inset-0 guilloche-pattern pointer-events-none" />

            {/* Cabeçalho da Carteira */}
            <div className="relative z-10 border-b border-slate-200 pb-4 mb-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/brasao_itaiopolis.png"
                    alt="Brasão Oficial de Itaiópolis"
                    className="h-11 sm:h-13 w-auto object-contain shrink-0"
                  />
                  <img
                    src="/logo.png"
                    alt="Logo ItaPet"
                    className="w-11 sm:w-13 h-11 sm:h-13 object-contain shrink-0 hidden sm:block"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold tracking-wider text-[#0B4F8A] uppercase">
                      Prefeitura de Itaiópolis - SC
                    </p>
                    <h2 className="text-base sm:text-lg font-extrabold text-[#0D6838] leading-tight uppercase">
                      Carteira de Identificação Animal
                    </h2>
                    <p className="text-xs font-medium text-slate-500">
                      SinPatinhas • ItaPet Municipal
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <PetCategoryBadge pet={pet} size="sm" />
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{statusLabel}</span>
                </span>
              </div>
            </div>

            {/* Corpo Central */}
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              <div className="sm:col-span-4 flex flex-col items-center">
                <div className="relative w-32 h-32 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                  {pet.fotoUrl || pet.fotosPet?.[0] ? (
                    <img
                      src={pet.fotoUrl || pet.fotosPet[0]}
                      alt={pet.nomeAnimal}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center p-3 text-center">
                      <span className="text-4xl mb-1">{getPetAvatarEmoji(pet)}</span>
                      <span className="text-xs font-semibold text-slate-600">{pet.especie}</span>
                    </div>
                  )}

                  {pet.microchip && (
                    <div className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-2xs">
                      <Award className="w-3 h-3" />
                      <span>CHIP</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="sm:col-span-5 text-center sm:text-left space-y-2.5">
                <div>
                  <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {pet.nomeAnimal}
                  </h3>
                  <p className="text-xs sm:text-sm font-semibold text-[#0D6838] mt-0.5">
                    {pet.especie} • {pet.raca || 'SRD'} • {pet.sexo || 'Não informado'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 text-left">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                    Nº do Microchip (15 dígitos)
                  </p>
                  <p className="text-sm sm:text-base font-mono font-bold tracking-wide text-slate-950 mt-1 select-all bg-white px-2.5 py-1.5 rounded-lg border border-emerald-200 break-all">
                    {pet.microchip || 'Pendente de Implantação'}
                  </p>
                </div>

                <div className="text-xs sm:text-sm text-slate-700 font-medium">
                  {pet.pesoKg ? <span>Peso: <strong>{pet.pesoKg} kg</strong> • </span> : null}
                  <span>
                    Porte:{' '}
                    <strong>
                      {pet.porte ||
                        (pet.pesoKg
                          ? pet.pesoKg <= 10
                            ? 'Pequeno'
                            : pet.pesoKg <= 25
                            ? 'Médio'
                            : 'Grande'
                          : 'Não especificado')}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="sm:col-span-3 flex flex-col items-center justify-center p-3 rounded-xl bg-slate-50 border border-slate-200">
                {qrCodeDataUrl ? (
                  <img src={qrCodeDataUrl} alt="QR Code da Coleira" className="w-24 h-24 rounded-lg" />
                ) : (
                  <QrCode className="w-20 h-20 text-[#0B4F8A]" />
                )}
                <span className="text-xs font-bold text-[#0B4F8A] mt-1.5 uppercase text-center">
                  QR Code Coleira
                </span>
              </div>
            </div>

            {/* Metadados */}
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-slate-200 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <p className="text-slate-500 font-semibold uppercase">Tutor Responsável</p>
                <p className="font-bold text-sm text-slate-900 truncate mt-0.5">
                  {isPublicView ? maskName(pet.nomeTutor) : pet.nomeTutor || 'Não informado'}
                </p>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <p className="text-slate-500 font-semibold uppercase">Bairro / Localidade</p>
                <p className="font-bold text-sm text-slate-900 truncate mt-0.5">
                  {pet.bairro || 'Itaiópolis - SC'}
                </p>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <p className="text-slate-500 font-semibold uppercase">Data do Registro</p>
                <p className="font-bold text-sm text-slate-900 mt-0.5">
                  {pet.dataProcedimento || new Date(pet.criadoEm).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </div>

            <div className="relative z-10 mt-3 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PawPrint className="w-4 h-4 text-[#0D6838] shrink-0" />
                <span className="font-medium">
                  {pet.origem?.includes('mutirao') || pet.origem === 'relatorio_consolidado_castracao'
                    ? 'Registrado no Mutirão Municipal de Castração e Microchipagem.'
                    : 'Registrado no Sistema Municipal ItaPet.'}
                </span>
              </div>
              {isPublicView && (
                <span className="font-bold text-[#0D6838] shrink-0">
                  Contato Prefeitura: (47) 3652-2211
                </span>
              )}
            </div>
          </div>

          {/* Vacinas */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Syringe className="w-4 h-4 text-[#0D6838]" />
                <span>Histórico de Vacinas & Procedimentos</span>
              </h4>
              <span className="text-xs font-medium text-slate-500">
                Registro exclusivo de Médico Veterinário
              </span>
            </div>

            {pet.vacinas && pet.vacinas.length > 0 ? (
              <div className="space-y-2">
                {pet.vacinas.map((vac, i) => (
                  <div
                    key={vac.id || i}
                    className="p-3.5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-slate-900 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#0D6838] shrink-0" />
                        <span>{vac.nome}</span>
                      </p>
                      {(vac.lote || vac.validade) && (
                        <p className="text-xs text-slate-600 pl-6 font-mono">
                          {vac.lote ? `Lote: ${vac.lote}` : ''}
                          {vac.lote && vac.validade ? ' • ' : ''}
                          {vac.validade ? `Validade: ${vac.validade}` : ''}
                        </p>
                      )}
                      {vac.observacao && <p className="text-xs text-slate-500 pl-6">{vac.observacao}</p>}
                      {vac.veterinarioNome && (
                        <p className="text-xs text-[#0D6838] font-semibold pl-6">
                          {vac.veterinarioNome} {vac.crmv ? `(${vac.crmv})` : ''}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                      {!isPublicView && vac.fotoUrl && (
                        <a
                          href={vac.fotoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-11 h-11 rounded-lg overflow-hidden border border-emerald-300"
                          title="Abrir foto do comprovante"
                        >
                          <img src={vac.fotoUrl} alt="Comprovante" className="w-full h-full object-cover" />
                        </a>
                      )}
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 font-mono font-semibold text-xs">
                        {vac.data}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-white border border-dashed border-slate-200 text-center text-xs sm:text-sm text-slate-500">
                Nenhuma vacina adicional averbada até o momento.
              </div>
            )}
          </div>

          {pet.fotosPet && pet.fotosPet.length > 1 && (
            <div className="no-print">
              <h4 className="text-xs font-bold text-slate-700 uppercase mb-2">Fotos do Animal</h4>
              <div className="grid grid-cols-4 gap-2">
                {pet.fotosPet.map((src, idx) => (
                  <img
                    key={idx}
                    src={src}
                    alt={`${pet.nomeAnimal} ${idx + 1}`}
                    className="w-full h-20 object-cover rounded-xl border border-slate-200"
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-4 sm:px-6 py-3.5 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 no-print shrink-0">
          <p className="text-xs font-medium text-slate-500 hidden sm:block">
            Documento municipal oficial • Salve em PDF ou imprima
          </p>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleShare()}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-4 h-4" />
              <span>{copiedLink ? 'Copiado!' : 'Compartilhar'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={isExportingPdf}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#0D6838] hover:bg-[#084725] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{isExportingPdf ? 'Gerando...' : 'PDF / WhatsApp'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#0B4F8A] hover:bg-[#083D6C] transition-colors flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 sm:border-transparent"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
