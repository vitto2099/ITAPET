import {
  MissingPetNotice,
  MuralModerationStatus,
  MuralNoticeType,
  PetRegistration
} from '../types';
import { isSupabaseConfigured, requireSupabase } from './supabaseClient';
import { getAllPreviewPets } from './petService';

const PREVIEW_MURAL_KEY = 'itapet_preview_mural_notices_v1';

function readPreviewMural(): MissingPetNotice[] {
  try {
    const raw = localStorage.getItem(PREVIEW_MURAL_KEY);
    return raw ? (JSON.parse(raw) as MissingPetNotice[]) : [];
  } catch {
    return [];
  }
}

function writePreviewMural(list: MissingPetNotice[]): void {
  localStorage.setItem(PREVIEW_MURAL_KEY, JSON.stringify(list));
}

function mapMuralRow(row: any): MissingPetNotice {
  return {
    id: String(row.id),
    tipo: row.tipo === 'encontrado' ? 'encontrado' : 'perdido',
    statusAprovacao: (row.status_aprovacao ?? row.statusAprovacao ?? 'pendente') as MuralModerationStatus,
    motivoRejeicao: row.motivo_rejeicao ?? row.motivoRejeicao ?? undefined,
    aprovadoPor: row.aprovado_por ?? row.aprovadoPor ?? undefined,
    aprovadoPorNome: row.aprovado_por_nome ?? row.aprovadoPorNome ?? undefined,
    aprovadoEm: row.aprovado_em ?? row.aprovadoEm ?? undefined,
    autorId: row.autor_id ?? row.autorId ?? undefined,
    autorNome: row.autor_nome ?? row.autorNome ?? 'Munícipe',
    autorVinculo: row.autor_vinculo ?? row.autorVinculo ?? 'tutor',
    petId: row.pet_id ?? row.petId ?? undefined,
    nomeAnimal: row.nome_animal ?? row.nomeAnimal ?? 'Animal sem identificação',
    especie: row.especie ?? 'Canino',
    raca: row.raca ?? 'SRD',
    sexo: row.sexo ?? 'Não informado',
    porte: row.porte ?? 'Médio',
    corPelagem: row.cor_pelagem ?? row.corPelagem ?? 'Não informada',
    caracteristicas: row.caracteristicas ?? undefined,
    bairro: row.bairro ?? 'Centro',
    localDetalhe: row.local_detalhe ?? row.localDetalhe ?? '',
    dataOcorrencia: row.data_ocorrencia ?? row.dataOcorrencia ?? '',
    telefoneContato: row.telefone_contato ?? row.telefoneContato ?? '',
    microchip: row.microchip ?? undefined,
    fotoUrl: row.foto_url ?? row.fotoUrl ?? null,
    fotosExtras: Array.isArray(row.fotos_extras)
      ? row.fotos_extras
      : Array.isArray(row.fotosExtras)
      ? row.fotosExtras
      : [],
    fotoAssinatura: row.foto_assinatura ?? row.fotoAssinatura ?? null,
    criadoEm: row.criado_em ?? row.criadoEm ?? new Date().toISOString(),
    atualizadoEm: row.atualizado_em ?? row.atualizadoEm ?? undefined
  };
}

export async function fetchApprovedMuralNotices(): Promise<MissingPetNotice[]> {
  if (!isSupabaseConfigured()) {
    return readPreviewMural()
      .filter((n) => n.statusAprovacao === 'aprovado')
      .sort((a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime());
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('missing_pet_notices')
    .select('*')
    .eq('status_aprovacao', 'aprovado')
    .order('criado_em', { ascending: false });

  if (error) {
    console.warn('Erro ao carregar Mural de Avisos:', error.message);
    return [];
  }

  return (data || []).map(mapMuralRow);
}

export async function fetchMyMuralNotices(userId: string): Promise<MissingPetNotice[]> {
  if (!userId) return [];
  if (!isSupabaseConfigured()) {
    return readPreviewMural()
      .filter((n) => n.autorId === userId)
      .sort((a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime());
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('missing_pet_notices')
    .select('*')
    .eq('autor_id', userId)
    .order('criado_em', { ascending: false });

  if (error) {
    throw new Error(`Erro ao carregar seus avisos no Mural: ${error.message}`);
  }

  return (data || []).map(mapMuralRow);
}

export async function fetchAdminMuralNotices(): Promise<MissingPetNotice[]> {
  if (!isSupabaseConfigured()) {
    return readPreviewMural().sort((a, b) => {
      if (a.statusAprovacao === 'pendente' && b.statusAprovacao !== 'pendente') return -1;
      if (b.statusAprovacao === 'pendente' && a.statusAprovacao !== 'pendente') return 1;
      return new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();
    });
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('missing_pet_notices')
    .select('*')
    .order('criado_em', { ascending: false });

  if (error) {
    throw new Error(`Erro ao carregar moderação do Mural: ${error.message}`);
  }

  return (data || [])
    .map(mapMuralRow)
    .sort((a, b) => {
      if (a.statusAprovacao === 'pendente' && b.statusAprovacao !== 'pendente') return -1;
      if (b.statusAprovacao === 'pendente' && a.statusAprovacao !== 'pendente') return 1;
      return new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();
    });
}

export interface CreateMuralNoticeInput {
  tipo: MuralNoticeType;
  autorId?: string;
  autorNome: string;
  autorVinculo?: string;
  petId?: string;
  nomeAnimal: string;
  especie: string;
  raca?: string;
  sexo?: string;
  porte?: string;
  corPelagem: string;
  caracteristicas?: string;
  bairro: string;
  localDetalhe: string;
  dataOcorrencia: string;
  telefoneContato: string;
  microchip?: string;
  fotoUrl?: string | null;
  fotosExtras?: string[];
  fotoAssinatura?: MissingPetNotice['fotoAssinatura'];
}

export async function createMuralNotice(
  input: CreateMuralNoticeInput,
  options?: { isAdminUser?: boolean; approvedByName?: string }
): Promise<MissingPetNotice> {
  const isAdminUser = Boolean(options?.isAdminUser);
  const ticketId = `AVS-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString(36).slice(-3).toUpperCase()}`;
  const nowIso = new Date().toISOString();
  const initialStatus: MuralModerationStatus = isAdminUser ? 'aprovado' : 'pendente';

  if (!isSupabaseConfigured()) {
    const newItem: MissingPetNotice = {
      id: ticketId,
      tipo: input.tipo,
      statusAprovacao: initialStatus,
      aprovadoPor: isAdminUser ? input.autorId : undefined,
      aprovadoPorNome: isAdminUser ? options?.approvedByName || input.autorNome : undefined,
      aprovadoEm: isAdminUser ? nowIso : undefined,
      autorId: input.autorId,
      autorNome: input.autorNome,
      autorVinculo: input.autorVinculo || 'tutor',
      petId: input.petId,
      nomeAnimal: input.nomeAnimal.trim() || 'Animal sem identificação',
      especie: input.especie,
      raca: input.raca?.trim() || 'SRD',
      sexo: input.sexo || 'Não informado',
      porte: input.porte || 'Médio',
      corPelagem: input.corPelagem || 'Não informada',
      caracteristicas: input.caracteristicas?.trim() || undefined,
      bairro: input.bairro,
      localDetalhe: input.localDetalhe.trim(),
      dataOcorrencia: input.dataOcorrencia.trim() || new Date().toLocaleDateString('pt-BR'),
      telefoneContato: input.telefoneContato.trim(),
      microchip: input.microchip?.trim() || undefined,
      fotoUrl: input.fotoUrl || null,
      fotosExtras: input.fotosExtras || [],
      fotoAssinatura: input.fotoAssinatura || null,
      criadoEm: nowIso
    };
    const existing = readPreviewMural();
    existing.unshift(newItem);
    writePreviewMural(existing);
    return newItem;
  }

  const supabase = requireSupabase();
  const payload = {
    id: ticketId,
    tipo: input.tipo,
    status_aprovacao: initialStatus,
    aprovado_por: isAdminUser ? input.autorId || null : null,
    aprovado_por_nome: isAdminUser ? options?.approvedByName || input.autorNome : null,
    aprovado_em: isAdminUser ? nowIso : null,
    autor_id: input.autorId || null,
    autor_nome: input.autorNome,
    autor_vinculo: input.autorVinculo || 'tutor',
    pet_id: input.petId || null,
    nome_animal: input.nomeAnimal.trim() || 'Animal sem identificação',
    especie: input.especie,
    raca: input.raca?.trim() || 'SRD',
    sexo: input.sexo || 'Não informado',
    porte: input.porte || 'Médio',
    cor_pelagem: input.corPelagem || 'Não informada',
    caracteristicas: input.caracteristicas?.trim() || null,
    bairro: input.bairro,
    local_detalhe: input.localDetalhe.trim(),
    data_ocorrencia: input.dataOcorrencia.trim() || new Date().toLocaleDateString('pt-BR'),
    telefone_contato: input.telefoneContato.trim(),
    microchip: input.microchip?.trim() || null,
    foto_url: input.fotoUrl || null,
    fotos_extras: input.fotosExtras || [],
    foto_assinatura: input.fotoAssinatura || null
  };

  const { data, error } = await supabase
    .from('missing_pet_notices')
    .insert(payload)
    .select()
    .single();

  if (error) {
    throw new Error(`Erro ao enviar aviso para o Mural: ${error.message}`);
  }

  return mapMuralRow(data);
}

export async function moderateMuralNotice(
  noticeId: string,
  status: 'aprovado' | 'rejeitado' | 'resolvido',
  options?: { motivo?: string; vetId?: string; vetNome?: string }
): Promise<void> {
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const list = readPreviewMural();
    const updated = list.map((item) =>
      item.id === noticeId
        ? {
            ...item,
            statusAprovacao: status,
            motivoRejeicao: status === 'rejeitado' ? options?.motivo : undefined,
            aprovadoPor: status === 'aprovado' ? options?.vetId : item.aprovadoPor,
            aprovadoPorNome: status === 'aprovado' ? options?.vetNome : item.aprovadoPorNome,
            aprovadoEm: status === 'aprovado' ? nowIso : item.aprovadoEm,
            atualizadoEm: nowIso
          }
        : item
    );
    writePreviewMural(updated);
    return;
  }

  const supabase = requireSupabase();
  const payload: Record<string, unknown> = {
    status_aprovacao: status,
    motivo_rejeicao: status === 'rejeitado' ? options?.motivo || 'Não aprovado pela moderação.' : null
  };
  if (status === 'aprovado') {
    payload.aprovado_por = options?.vetId || null;
    payload.aprovado_por_nome = options?.vetNome || 'Veterinário Administrador';
    payload.aprovado_em = nowIso;
  }

  const { error } = await supabase
    .from('missing_pet_notices')
    .update(payload)
    .eq('id', noticeId);

  if (error) {
    throw new Error(`Erro ao moderar aviso: ${error.message}`);
  }
}

export async function markOwnMuralNoticeResolved(noticeId: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const list = readPreviewMural();
    writePreviewMural(
      list.map((item) =>
        item.id === noticeId ? { ...item, statusAprovacao: 'resolvido', atualizadoEm: new Date().toISOString() } : item
      )
    );
    return;
  }

  const supabase = requireSupabase();
  const { error } = await supabase
    .from('missing_pet_notices')
    .update({ status_aprovacao: 'resolvido' })
    .eq('id', noticeId);

  if (error) {
    throw new Error(`Erro ao finalizar aviso: ${error.message}`);
  }
}

export async function fetchImageSearchPool(isAdminUser: boolean): Promise<{
  notices: MissingPetNotice[];
  pets: PetRegistration[];
}> {
  if (!isSupabaseConfigured()) {
    const allMural = readPreviewMural();
    const visibleNotices = isAdminUser
      ? allMural.filter((n) => n.statusAprovacao !== 'rejeitado' && n.statusAprovacao !== 'resolvido')
      : allMural.filter((n) => n.statusAprovacao === 'aprovado');
    const allPets = await getAllPreviewPets();
    // LGPD: cidadãos só comparam com avisos aprovados do Mural e animais disponíveis para Adoção;
    // apenas Veterinários ADMs têm acesso ao banco completo de fotos para localizar tutores.
    const allowedPets = isAdminUser ? allPets : allPets.filter((p) => p.disponivelAdocao);
    return { notices: visibleNotices, pets: allowedPets };
  }

  const supabase = requireSupabase();
  const noticesPromise = isAdminUser
    ? fetchAdminMuralNotices().then((list) =>
        list.filter((n) => n.statusAprovacao === 'aprovado' || n.statusAprovacao === 'pendente')
      )
    : fetchApprovedMuralNotices();

  const petsPromise = isAdminUser
    ? supabase
        .from('pets')
        .select('*')
        .or('foto_url.not.is.null,desaparecido.eq.true,disponivel_adocao.eq.true')
        .order('criado_em', { ascending: false })
        .limit(400)
        .then(({ data, error }) => {
          if (error) return [] as PetRegistration[];
          return (data || []).map((row) => ({
            id: String(row.id),
            nomeAnimal: row.nome_animal,
            especie: row.especie,
            raca: row.raca,
            sexo: row.sexo,
            porte: row.porte,
            bairro: row.bairro,
            microchip: row.microchip,
            status: row.status,
            nomeTutor: row.nome_tutor,
            fotosPet: row.fotos_pet || [],
            fotoUrl: row.foto_url,
            fotoAssinatura: row.foto_assinatura,
            desaparecido: row.desaparecido,
            desaparecidoLocal: row.desaparecido_local,
            disponivelAdocao: row.disponivel_adocao,
            criadoEm: row.criado_em
          }));
        })
    : supabase.rpc('public_image_search_pool').then(({ data, error }) => {
        if (error || !Array.isArray(data)) return [] as PetRegistration[];
        return data as PetRegistration[];
      });

  const [notices, pets] = await Promise.all([noticesPromise, petsPromise]);
  return { notices, pets };
}
