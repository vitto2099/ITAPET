import { CastrationRequest } from '../types';
import { isSupabaseConfigured, requireSupabase } from './supabaseClient';

const PREVIEW_CASTRATION_KEY = 'itapet_preview_castrations_v2';

function mapCastrationRow(row: any): CastrationRequest {
  return {
    id: String(row.id),
    petId: row.pet_id ?? row.petId ?? undefined,
    userId: row.tutor_id ?? row.userId ?? undefined,
    nomeAnimal: row.nome_animal ?? row.nomeAnimal ?? '',
    especie: row.especie ?? 'Canino',
    sexo: row.sexo ?? 'Fêmea',
    pesoAprox: row.peso_aprox ?? row.pesoAprox ?? undefined,
    bairro: row.bairro ?? 'Centro',
    nis: row.nis ?? undefined,
    prioridadeCadUnico: Boolean(row.prioridade_cadunico ?? row.prioridadeCadUnico),
    telefone: row.telefone ?? '',
    nomeTutor: row.nome_tutor ?? row.nomeTutor ?? undefined,
    cpfTutor: row.cpf_tutor ?? row.cpfTutor ?? undefined,
    status: row.status ?? 'pendente',
    motivoRejeicao: row.motivo_rejeicao ?? row.motivoRejeicao ?? undefined,
    dataAgendamento: row.data_agendamento ?? row.dataAgendamento ?? undefined,
    observacoes: row.observacoes ?? undefined,
    criadoEm: row.criado_em ?? row.criadoEm ?? new Date().toISOString(),
    atualizadoEm: row.atualizado_em ?? row.atualizadoEm ?? undefined
  };
}

function readPreviewList(): CastrationRequest[] {
  try {
    return JSON.parse(localStorage.getItem(PREVIEW_CASTRATION_KEY) || '[]');
  } catch {
    return [];
  }
}

export async function createCastrationRequest(
  requestData: Omit<CastrationRequest, 'id' | 'criadoEm' | 'status' | 'prioridadeCadUnico'>
): Promise<string> {
  const hasNis = Boolean(requestData.nis && requestData.nis.replace(/\D/g, '').length >= 5);
  const ticket = `CAST-${Math.floor(1000 + Math.random() * 9000)}`;
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const existing = readPreviewList();
    existing.unshift({
      ...requestData,
      id: ticket,
      prioridadeCadUnico: hasNis,
      status: 'pendente',
      criadoEm: nowIso
    });
    localStorage.setItem(PREVIEW_CASTRATION_KEY, JSON.stringify(existing));
    return ticket;
  }

  const supabase = requireSupabase();
  const { error } = await supabase.from('castration_requests').insert({
    id: ticket,
    tutor_id: requestData.userId || null,
    pet_id: requestData.petId || null,
    nome_animal: requestData.nomeAnimal,
    especie: requestData.especie,
    sexo: requestData.sexo,
    peso_aprox: requestData.pesoAprox || null,
    bairro: requestData.bairro,
    nis: requestData.nis || null,
    prioridade_cadunico: hasNis,
    telefone: requestData.telefone,
    nome_tutor: requestData.nomeTutor || 'Munícipe Responsável',
    cpf_tutor: requestData.cpfTutor?.replace(/\D/g, '') || null,
    status: 'pendente'
  });

  if (error) {
    throw new Error(`Erro ao enviar solicitação de castração: ${error.message}`);
  }

  return ticket;
}

export async function fetchCastrationRequests(): Promise<CastrationRequest[]> {
  if (!isSupabaseConfigured()) {
    return readPreviewList().sort((a, b) => {
      if (a.prioridadeCadUnico && !b.prioridadeCadUnico) return -1;
      if (!a.prioridadeCadUnico && b.prioridadeCadUnico) return 1;
      return new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();
    });
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('castration_requests')
    .select('*')
    .order('prioridade_cadunico', { ascending: false })
    .order('criado_em', { ascending: false });

  if (error) {
    throw new Error(`Erro ao carregar fila de castração: ${error.message}`);
  }

  return (data || []).map(mapCastrationRow);
}

export async function fetchUserCastrationRequests(userId?: string): Promise<CastrationRequest[]> {
  if (!userId) return [];

  if (!isSupabaseConfigured()) {
    return readPreviewList().filter((r) => r.userId === userId);
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('castration_requests')
    .select('*')
    .eq('tutor_id', userId)
    .order('criado_em', { ascending: false });

  if (error) {
    console.warn('Erro ao buscar solicitações do cidadão:', error.message);
    return [];
  }

  return (data || []).map(mapCastrationRow);
}

export async function updateCastrationStatus(
  requestId: string,
  status: CastrationRequest['status'],
  options?: { motivo?: string; dataAgendamento?: string; observacoes?: string }
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const list = readPreviewList();
    const updated = list.map((r) => {
      if (r.id !== requestId) return r;
      return {
        ...r,
        status,
        motivoRejeicao: options?.motivo ?? r.motivoRejeicao,
        dataAgendamento: options?.dataAgendamento ?? r.dataAgendamento,
        observacoes: options?.observacoes ?? r.observacoes,
        atualizadoEm: new Date().toISOString()
      };
    });
    localStorage.setItem(PREVIEW_CASTRATION_KEY, JSON.stringify(updated));
    return;
  }

  const supabase = requireSupabase();
  const payload: Record<string, unknown> = { status };
  if (options?.motivo !== undefined) payload.motivo_rejeicao = options.motivo || null;
  if (options?.dataAgendamento !== undefined) payload.data_agendamento = options.dataAgendamento || null;
  if (options?.observacoes !== undefined) payload.observacoes = options.observacoes || null;

  const { error } = await supabase
    .from('castration_requests')
    .update(payload)
    .eq('id', requestId);

  if (error) {
    throw new Error(`Erro ao atualizar solicitação: ${error.message}`);
  }
}
