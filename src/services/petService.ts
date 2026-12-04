import {
  AdminPetFilters,
  MunicipalStats,
  PaginatedPetsResult,
  PetRegistration,
  UserProfile,
  VacinaRegistro
} from '../types';
import { isSupabaseConfigured, requireSupabase } from './supabaseClient';

// Cache opcional em memória apenas para o modo de prévia local (sem Supabase configurado)
let previewHistoricalCache: PetRegistration[] | null = null;
const PREVIEW_PETS_KEY = 'itapet_preview_pets_v2';
const PREVIEW_VACCINES_KEY = 'itapet_preview_vaccines_v2';
const PREVIEW_OVERRIDES_KEY = 'itapet_preview_overrides_v2';
const PREVIEW_CLAIMS_KEY = 'itapet_preview_claims_v2';

function mapVaccineRow(row: any): VacinaRegistro {
  return {
    id: row.id,
    nome: row.nome,
    data: row.data_aplicacao || row.data || '',
    lote: row.lote || undefined,
    validade: row.validade || undefined,
    observacao: row.observacao || undefined,
    fotoUrl: row.foto_comprovante_url || row.fotoUrl || null,
    veterinarioNome: row.veterinario_nome || row.veterinarioNome || undefined,
    crmv: row.crmv || undefined
  };
}

function mapPetRow(row: any): PetRegistration {
  const rawVaccines = Array.isArray(row.pet_vaccines)
    ? row.pet_vaccines
    : Array.isArray(row.vacinas)
    ? row.vacinas
    : [];

  return {
    id: String(row.id),
    idOriginal: row.id_original ?? row.idOriginal ?? undefined,
    nomeAnimal: row.nome_animal ?? row.nomeAnimal ?? 'Sem Nome',
    especie: row.especie ?? 'Canino',
    raca: row.raca ?? 'SRD',
    sexo: row.sexo ?? 'Não informado',
    pesoKg: row.peso_kg !== null && row.peso_kg !== undefined ? Number(row.peso_kg) : row.pesoKg,
    porte: row.porte ?? undefined,
    bairro: row.bairro ?? 'Itaiópolis',
    microchip: row.microchip ?? undefined,
    status: row.status ?? 'pendente',
    motivoRejeicao: row.motivo_rejeicao ?? row.motivoRejeicao ?? undefined,
    origem: row.origem ?? 'cadastro_online',
    codigoHistorico: row.codigo_historico ?? row.codigoHistorico ?? undefined,
    userId: row.tutor_id ?? row.userId ?? undefined,
    nomeTutor: row.nome_tutor ?? row.nomeTutor ?? 'Não informado',
    cpfTutor: row.cpf_tutor ?? row.cpfTutor ?? undefined,
    telefoneTutor: row.telefone_tutor ?? row.telefoneTutor ?? undefined,
    fotosPet: Array.isArray(row.fotos_pet)
      ? row.fotos_pet
      : Array.isArray(row.fotosPet)
      ? row.fotosPet
      : [],
    fotoUrl: row.foto_url ?? row.fotoUrl ?? null,
    fotoAssinatura: row.foto_assinatura ?? row.fotoAssinatura ?? null,
    carteiraUrl: row.carteira_url ?? row.carteiraUrl ?? null,
    vacinas: rawVaccines.map(mapVaccineRow),
    castrado: row.castrado ?? false,
    disponivelAdocao: row.disponivel_adocao ?? row.disponivelAdocao ?? false,
    desaparecido: row.desaparecido ?? false,
    desaparecidoDesde: row.desaparecido_desde ?? row.desaparecidoDesde ?? undefined,
    desaparecidoLocal: row.desaparecido_local ?? row.desaparecidoLocal ?? undefined,
    desaparecidoObs: row.desaparecido_obs ?? row.desaparecidoObs ?? undefined,
    senhaAtendimento: row.senha_atendimento ?? row.senhaAtendimento ?? undefined,
    valorProcedimento:
      row.valor_procedimento !== null && row.valor_procedimento !== undefined
        ? Number(row.valor_procedimento)
        : row.valorProcedimento,
    dataProcedimento: row.data_procedimento ?? row.dataProcedimento ?? undefined,
    alertaDuplicidadeMicrochip:
      row.alerta_duplicidade_microchip ?? row.alertaDuplicidadeMicrochip ?? false,
    criadoEm: row.criado_em ?? row.criadoEm ?? new Date().toISOString(),
    atualizadoEm: row.atualizado_em ?? row.atualizadoEm ?? undefined
  };
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function getPreviewHistoricalPets(): Promise<PetRegistration[]> {
  if (!previewHistoricalCache) {
    try {
      const res = await fetch('/data/registros_historicos.json');
      if (res.ok) {
        const data: PetRegistration[] = await res.json();
        previewHistoricalCache = data;
      } else {
        previewHistoricalCache = [];
      }
    } catch {
      previewHistoricalCache = [];
    }
  }

  const localVacs = readJsonStorage<Record<string, VacinaRegistro[]>>(PREVIEW_VACCINES_KEY, {});
  const overrides = readJsonStorage<Record<string, Partial<PetRegistration>>>(PREVIEW_OVERRIDES_KEY, {});

  return previewHistoricalCache.map((p) => {
    const extraVacs = localVacs[p.id] || [];
    const ov = overrides[p.id] || {};
    return {
      ...p,
      ...ov,
      vacinas: [...(p.vacinas || []), ...extraVacs]
    };
  });
}

export async function getAllPreviewPets(): Promise<PetRegistration[]> {
  const hist = await getPreviewHistoricalPets();
  const created = readJsonStorage<PetRegistration[]>(PREVIEW_PETS_KEY, []);
  const localVacs = readJsonStorage<Record<string, VacinaRegistro[]>>(PREVIEW_VACCINES_KEY, {});
  const overrides = readJsonStorage<Record<string, Partial<PetRegistration>>>(PREVIEW_OVERRIDES_KEY, {});

  const mergedCreated = created.map((p) => ({
    ...p,
    ...(overrides[p.id] || {}),
    vacinas: [...(p.vacinas || []), ...(localVacs[p.id] || [])]
  }));

  return [...mergedCreated, ...hist];
}

function maskTutorName(fullName?: string): string {
  const clean = (fullName || '').trim();
  if (!clean) return 'Não informado';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1][0]}***`;
}

// =============================================================================
// FUNÇÕES PÚBLICAS (LGPD-SAFE VIA RPC)
// =============================================================================

export async function fetchMissingPets(): Promise<PetRegistration[]> {
  if (!isSupabaseConfigured()) {
    const all = await getAllPreviewPets();
    return all.filter((p) => p.desaparecido);
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('public_missing_pets');
  if (error) {
    console.warn('Erro ao carregar alertas de desaparecidos:', error.message);
    return [];
  }
  return Array.isArray(data) ? data.map(mapPetRow) : [];
}

export async function togglePetMissingAlert(
  petId: string,
  missing: boolean,
  local?: string,
  obs?: string
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const overrides = readJsonStorage<Record<string, Partial<PetRegistration>>>(PREVIEW_OVERRIDES_KEY, {});
    overrides[petId] = {
      ...(overrides[petId] || {}),
      desaparecido: missing,
      desaparecidoDesde: missing ? new Date().toISOString() : undefined,
      desaparecidoLocal: missing ? local : undefined,
      desaparecidoObs: missing ? obs : undefined
    };
    localStorage.setItem(PREVIEW_OVERRIDES_KEY, JSON.stringify(overrides));
    return;
  }

  const supabase = requireSupabase();
  const { error } = await supabase.rpc('toggle_pet_missing_alert', {
    p_pet_id: petId,
    p_missing: missing,
    p_local: local || null,
    p_obs: obs || null
  });
  if (error) {
    throw new Error(error.message || 'Erro ao atualizar alerta de desaparecimento.');
  }
}

export async function fetchMunicipalStats(): Promise<MunicipalStats> {
  if (!isSupabaseConfigured()) {
    const all = await getAllPreviewPets();
    const total = all.length;
    let caninos = 0;
    let felinos = 0;
    let femeas = 0;
    let machos = 0;
    let microchipados = 0;
    const bairrosMap: Record<string, number> = {};

    all.forEach((p) => {
      const esp = (p.especie || '').toLowerCase();
      if (esp.includes('canin') || esp.includes('cão') || esp.includes('cachor')) caninos++;
      else if (esp.includes('felin') || esp.includes('gato')) felinos++;

      const sexo = (p.sexo || '').toLowerCase();
      if (sexo.includes('fêm') || sexo.includes('fem')) femeas++;
      else if (sexo.includes('mach')) machos++;

      if (p.microchip && p.microchip.length >= 10) microchipados++;
      const bairro = p.bairro?.trim() || 'Itaiópolis Geral';
      bairrosMap[bairro] = (bairrosMap[bairro] || 0) + 1;
    });

    const topBairros = Object.entries(bairrosMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([bairro, count]) => ({ bairro, total: count }));

    return { total, caninos, felinos, femeas, machos, microchipados, topBairros };
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('public_municipal_stats');
  if (error || !data) {
    console.warn('Erro ao carregar indicadores municipais:', error?.message);
    return {
      total: 0,
      caninos: 0,
      felinos: 0,
      femeas: 0,
      machos: 0,
      microchipados: 0,
      topBairros: []
    };
  }
  return data as MunicipalStats;
}

export async function searchPublicPets(term: string): Promise<PetRegistration[]> {
  const clean = term.trim();
  if (!clean) return [];

  if (!isSupabaseConfigured()) {
    const all = await getAllPreviewPets();
    return all
      .filter((p) => p.microchip === clean || p.id === clean)
      .slice(0, 20)
      .map((p) => ({
        ...p,
        nomeTutor: maskTutorName(p.nomeTutor),
        cpfTutor: undefined,
        telefoneTutor: undefined
      }));
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('public_lookup_pet', { termo: clean });
  if (error) {
    throw new Error(`Erro na consulta pública: ${error.message}`);
  }
  return Array.isArray(data) ? data.map(mapPetRow) : [];
}

export async function searchPetByMicrochip(microchip: string): Promise<PetRegistration | null> {
  const results = await searchPublicPets(microchip);
  return results[0] || null;
}

export async function fetchAdoptionPets(): Promise<PetRegistration[]> {
  if (!isSupabaseConfigured()) {
    const all = await getAllPreviewPets();
    return all.filter((p) => p.disponivelAdocao);
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('public_adoption_pets');
  if (error) {
    console.warn('Erro ao buscar animais para adoção:', error.message);
    return [];
  }
  return Array.isArray(data) ? data.map(mapPetRow) : [];
}

// =============================================================================
// FUNÇÕES DO CIDADÃO (TUTOR)
// =============================================================================

export async function fetchUserPets(userId: string, userCpf?: string): Promise<PetRegistration[]> {
  if (!isSupabaseConfigured()) {
    const all = await getAllPreviewPets();
    const claimedIds = readJsonStorage<string[]>(`${PREVIEW_CLAIMS_KEY}_${userId}`, []);
    const cleanCpf = (userCpf || '').replace(/\D/g, '');
    return all.filter(
      (p) =>
        p.userId === userId ||
        claimedIds.includes(p.id) ||
        (cleanCpf.length === 11 && p.cpfTutor?.replace(/\D/g, '') === cleanCpf)
    );
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('pets')
    .select('*, pet_vaccines(*)')
    .eq('tutor_id', userId)
    .order('criado_em', { ascending: false });

  if (error) {
    throw new Error(`Erro ao carregar seus animais: ${error.message}`);
  }

  return (data || []).map(mapPetRow);
}

export async function createPetRegistration(
  petData: Omit<PetRegistration, 'id' | 'criadoEm' | 'status'>
): Promise<PetRegistration> {
  const newId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? `pet_${crypto.randomUUID()}`
      : `pet_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const nowIso = new Date().toISOString();
  const porte =
    petData.porte ||
    (petData.pesoKg
      ? petData.pesoKg <= 10
        ? 'Pequeno'
        : petData.pesoKg <= 25
        ? 'Médio'
        : 'Grande'
      : petData.especie === 'Felino'
      ? 'Pequeno'
      : 'Médio');

  if (!isSupabaseConfigured()) {
    const createdItem: PetRegistration = {
      ...petData,
      id: newId,
      porte,
      status: 'pendente',
      origem: 'cadastro_online',
      criadoEm: nowIso
    };
    const existing = readJsonStorage<PetRegistration[]>(PREVIEW_PETS_KEY, []);
    existing.unshift(createdItem);
    localStorage.setItem(PREVIEW_PETS_KEY, JSON.stringify(existing));
    return createdItem;
  }

  const supabase = requireSupabase();
  const payload = {
    id: newId,
    tutor_id: petData.userId || null,
    nome_animal: petData.nomeAnimal,
    especie: petData.especie,
    raca: petData.raca || 'SRD',
    sexo: petData.sexo || 'Macho',
    peso_kg: petData.pesoKg ?? null,
    porte,
    bairro: petData.bairro || 'Centro',
    microchip: petData.microchip?.trim() || null,
    status: 'pendente',
    origem: 'cadastro_online',
    nome_tutor: petData.nomeTutor || 'Munícipe Responsável',
    cpf_tutor: petData.cpfTutor?.replace(/\D/g, '') || null,
    telefone_tutor: petData.telefoneTutor || null,
    fotos_pet: petData.fotosPet || [],
    foto_url: petData.fotoUrl || petData.fotosPet?.[0] || null,
    foto_assinatura: petData.fotoAssinatura || null,
    carteira_url: petData.carteiraUrl || null,
    castrado: Boolean(petData.castrado),
    disponivel_adocao: false
  };

  const { data, error } = await supabase
    .from('pets')
    .insert(payload)
    .select('*, pet_vaccines(*)')
    .single();

  if (error) {
    throw new Error(`Erro ao cadastrar animal: ${error.message}`);
  }

  return mapPetRow(data);
}

export async function updateOwnPet(
  petId: string,
  updates: Partial<
    Pick<
      PetRegistration,
      'nomeAnimal' | 'especie' | 'raca' | 'sexo' | 'pesoKg' | 'bairro' | 'microchip' | 'fotosPet' | 'fotoUrl' | 'fotoAssinatura' | 'carteiraUrl'
    >
  >
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const overrides = readJsonStorage<Record<string, Partial<PetRegistration>>>(PREVIEW_OVERRIDES_KEY, {});
    overrides[petId] = {
      ...(overrides[petId] || {}),
      ...updates,
      status: 'pendente',
      motivoRejeicao: undefined
    };
    localStorage.setItem(PREVIEW_OVERRIDES_KEY, JSON.stringify(overrides));
    return;
  }

  const supabase = requireSupabase();
  const payload: Record<string, unknown> = {
    status: 'pendente',
    motivo_rejeicao: null
  };

  if (updates.nomeAnimal !== undefined) payload.nome_animal = updates.nomeAnimal;
  if (updates.especie !== undefined) payload.especie = updates.especie;
  if (updates.raca !== undefined) payload.raca = updates.raca;
  if (updates.sexo !== undefined) payload.sexo = updates.sexo;
  if (updates.pesoKg !== undefined) payload.peso_kg = updates.pesoKg ?? null;
  if (updates.bairro !== undefined) payload.bairro = updates.bairro;
  if (updates.microchip !== undefined) payload.microchip = updates.microchip?.trim() || null;
  if (updates.fotosPet !== undefined) {
    payload.fotos_pet = updates.fotosPet;
    payload.foto_url = updates.fotosPet[0] || null;
  }
  if (updates.fotoAssinatura !== undefined) payload.foto_assinatura = updates.fotoAssinatura;
  if (updates.carteiraUrl !== undefined) payload.carteira_url = updates.carteiraUrl;

  const { error } = await supabase.from('pets').update(payload).eq('id', petId);
  if (error) {
    throw new Error(`Erro ao atualizar animal: ${error.message}`);
  }
}

export async function deleteOwnPet(petId: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const existing = readJsonStorage<PetRegistration[]>(PREVIEW_PETS_KEY, []);
    localStorage.setItem(PREVIEW_PETS_KEY, JSON.stringify(existing.filter((p) => p.id !== petId)));
    return;
  }

  const supabase = requireSupabase();
  const { error } = await supabase.from('pets').delete().eq('id', petId);
  if (error) {
    throw new Error(`Erro ao excluir cadastro: ${error.message}`);
  }
}

export async function searchClaimableHistoricalPets(term: string): Promise<PetRegistration[]> {
  const clean = term.trim();
  const digits = clean.replace(/\D/g, '');
  if (clean.length < 4) return [];

  if (!isSupabaseConfigured()) {
    const historical = await getPreviewHistoricalPets();
    return historical
      .filter(
        (p) =>
          (digits.length >= 8 && p.microchip === digits) ||
          p.microchip === clean ||
          p.codigoHistorico === clean
      )
      .slice(0, 12)
      .map((p) => ({
        ...p,
        nomeTutor: maskTutorName(p.nomeTutor),
        cpfTutor: undefined,
        telefoneTutor: undefined
      }));
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('search_claimable_historical_pets', {
    p_term: clean
  });
  if (error) {
    throw new Error(`Erro ao buscar no histórico: ${error.message}`);
  }
  return Array.isArray(data) ? data.map(mapPetRow) : [];
}

export async function claimHistoricalPet(petId: string, userId: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const key = `${PREVIEW_CLAIMS_KEY}_${userId}`;
    const existing = readJsonStorage<string[]>(key, []);
    if (!existing.includes(petId)) {
      existing.push(petId);
      localStorage.setItem(key, JSON.stringify(existing));
    }
    return;
  }

  const supabase = requireSupabase();
  const { error } = await supabase.rpc('claim_historical_pet', { p_pet_id: petId });
  if (error) {
    throw new Error(error.message || 'Não foi possível vincular este animal.');
  }
}

// =============================================================================
// FUNÇÕES DO MÉDICO VETERINÁRIO / ADMIN (PAGINADAS NO SERVIDOR)
// =============================================================================

export async function fetchAdminPetsPaginated(
  filters: AdminPetFilters = {}
): Promise<PaginatedPetsResult> {
  const page = filters.page || 1;
  const pageSize = filters.pageSize || 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  if (!isSupabaseConfigured()) {
    const all = await getAllPreviewPets();
    const filtered = all.filter((p) => {
      if (filters.search) {
        const s = filters.search.toLowerCase();
        const hit =
          (p.microchip || '').toLowerCase().includes(s) ||
          (p.nomeAnimal || '').toLowerCase().includes(s) ||
          (p.nomeTutor || '').toLowerCase().includes(s);
        if (!hit) return false;
      }
      if (filters.nomeAnimal && !p.nomeAnimal.toLowerCase().includes(filters.nomeAnimal.toLowerCase())) {
        return false;
      }
      if (filters.nomeTutor && !(p.nomeTutor || '').toLowerCase().includes(filters.nomeTutor.toLowerCase())) {
        return false;
      }
      if (filters.microchip && !(p.microchip || '').includes(filters.microchip.trim())) {
        return false;
      }
      if (filters.bairro && filters.bairro !== 'Todos' && p.bairro !== filters.bairro) return false;
      if (filters.status && filters.status !== 'Todos' && p.status !== filters.status) return false;
      if (filters.especie && filters.especie !== 'Todos') {
        const esp = (p.especie || '').toLowerCase();
        if (filters.especie === 'Canino' && !esp.includes('canin') && !esp.includes('cão')) return false;
        if (filters.especie === 'Felino' && !esp.includes('felin') && !esp.includes('gato')) return false;
      }
      if (filters.origem && filters.origem !== 'Todos') {
        const isOnline = p.origem === 'cadastro_online';
        if (filters.origem === 'online' && !isOnline) return false;
        if (filters.origem === 'mutirao' && isOnline) return false;
      }
      if (filters.sexo && filters.sexo !== 'Todos') {
        const sx = (p.sexo || '').toLowerCase();
        if (filters.sexo === 'Fêmea' && !sx.startsWith('f')) return false;
        if (filters.sexo === 'Macho' && !sx.startsWith('m')) return false;
      }
      if (filters.raca && filters.raca !== 'Todas') {
        if ((p.raca || 'SRD').toLowerCase() !== filters.raca.toLowerCase()) return false;
      }
      if (filters.porte && filters.porte !== 'Todos' && p.pesoKg) {
        if (filters.porte === 'Pequeno' && p.pesoKg > 10) return false;
        if (filters.porte === 'Médio' && (p.pesoKg <= 10 || p.pesoKg > 25)) return false;
        if (filters.porte === 'Grande' && p.pesoKg <= 25) return false;
      }
      return true;
    });

    return {
      items: filtered.slice(from, to + 1),
      totalCount: filtered.length,
      metrics: {
        total: all.length,
        pendentes: all.filter((p) => p.status === 'pendente').length,
        microchipados: all.filter((p) => p.microchip && p.microchip.length >= 10).length,
        alertas: all.filter((p) => p.alertaDuplicidadeMicrochip).length
      }
    };
  }

  const supabase = requireSupabase();
  let query = supabase
    .from('pets')
    .select('*, pet_vaccines(*)', { count: 'exact' })
    .order('criado_em', { ascending: false });

  if (filters.search?.trim()) {
    const t = filters.search.trim().replace(/,/g, '');
    query = query.or(`microchip.ilike.%${t}%,nome_animal.ilike.%${t}%,nome_tutor.ilike.%${t}%`);
  }
  if (filters.nomeAnimal?.trim()) {
    query = query.ilike('nome_animal', `%${filters.nomeAnimal.trim()}%`);
  }
  if (filters.nomeTutor?.trim()) {
    query = query.ilike('nome_tutor', `%${filters.nomeTutor.trim()}%`);
  }
  if (filters.microchip?.trim()) {
    query = query.ilike('microchip', `%${filters.microchip.trim()}%`);
  }
  if (filters.bairro && filters.bairro !== 'Todos') {
    query = query.eq('bairro', filters.bairro);
  }
  if (filters.status && filters.status !== 'Todos') {
    query = query.eq('status', filters.status);
  }
  if (filters.especie && filters.especie !== 'Todos') {
    if (filters.especie === 'Canino') {
      query = query.in('especie', ['Canino', 'Cachorro', 'Cão']);
    } else if (filters.especie === 'Felino') {
      query = query.in('especie', ['Felino', 'Gato']);
    }
  }
  if (filters.origem && filters.origem !== 'Todos') {
    if (filters.origem === 'online') {
      query = query.eq('origem', 'cadastro_online');
    } else {
      query = query.neq('origem', 'cadastro_online');
    }
  }
  if (filters.sexo && filters.sexo !== 'Todos') {
    query = query.ilike('sexo', filters.sexo === 'Fêmea' ? 'F%' : 'M%');
  }
  if (filters.raca && filters.raca !== 'Todas') {
    query = query.ilike('raca', filters.raca);
  }
  if (filters.porte && filters.porte !== 'Todos') {
    if (filters.porte === 'Pequeno') query = query.lte('peso_kg', 10);
    if (filters.porte === 'Médio') query = query.gt('peso_kg', 10).lte('peso_kg', 25);
    if (filters.porte === 'Grande') query = query.gt('peso_kg', 25);
  }

  const [listRes, totalRes, pendRes, chipRes, alertRes] = await Promise.all([
    query.range(from, to),
    supabase.from('pets').select('*', { count: 'exact', head: true }),
    supabase.from('pets').select('*', { count: 'exact', head: true }).eq('status', 'pendente'),
    supabase
      .from('pets')
      .select('*', { count: 'exact', head: true })
      .not('microchip', 'is', null)
      .neq('microchip', ''),
    supabase
      .from('pets')
      .select('*', { count: 'exact', head: true })
      .eq('alerta_duplicidade_microchip', true)
  ]);

  if (listRes.error) {
    throw new Error(`Erro ao carregar base de animais: ${listRes.error.message}`);
  }

  return {
    items: (listRes.data || []).map(mapPetRow),
    totalCount: listRes.count || 0,
    metrics: {
      total: totalRes.count || 0,
      pendentes: pendRes.count || 0,
      microchipados: chipRes.count || 0,
      alertas: alertRes.count || 0
    }
  };
}

export async function exportFilteredPetsForCsv(filters: AdminPetFilters = {}): Promise<PetRegistration[]> {
  const result = await fetchAdminPetsPaginated({ ...filters, page: 1, pageSize: 2000 });
  return result.items;
}

export async function updatePetStatus(
  petId: string,
  status: 'aprovado' | 'rejeitado' | 'concluido',
  motivo?: string
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const overrides = readJsonStorage<Record<string, Partial<PetRegistration>>>(PREVIEW_OVERRIDES_KEY, {});
    overrides[petId] = {
      ...(overrides[petId] || {}),
      status,
      motivoRejeicao: motivo || undefined
    };
    localStorage.setItem(PREVIEW_OVERRIDES_KEY, JSON.stringify(overrides));
    return;
  }

  const supabase = requireSupabase();
  const { error } = await supabase
    .from('pets')
    .update({
      status,
      motivo_rejeicao: motivo || null
    })
    .eq('id', petId);

  if (error) {
    throw new Error(`Erro ao atualizar status: ${error.message}`);
  }
}

export async function updatePetAdminDetails(
  petId: string,
  updates: Partial<
    Pick<
      PetRegistration,
      | 'nomeAnimal'
      | 'especie'
      | 'raca'
      | 'sexo'
      | 'pesoKg'
      | 'bairro'
      | 'microchip'
      | 'status'
      | 'castrado'
      | 'disponivelAdocao'
      | 'motivoRejeicao'
    >
  >
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const overrides = readJsonStorage<Record<string, Partial<PetRegistration>>>(PREVIEW_OVERRIDES_KEY, {});
    overrides[petId] = { ...(overrides[petId] || {}), ...updates };
    localStorage.setItem(PREVIEW_OVERRIDES_KEY, JSON.stringify(overrides));
    return;
  }

  const supabase = requireSupabase();
  const payload: Record<string, unknown> = {};
  if (updates.nomeAnimal !== undefined) payload.nome_animal = updates.nomeAnimal;
  if (updates.especie !== undefined) payload.especie = updates.especie;
  if (updates.raca !== undefined) payload.raca = updates.raca;
  if (updates.sexo !== undefined) payload.sexo = updates.sexo;
  if (updates.pesoKg !== undefined) payload.peso_kg = updates.pesoKg ?? null;
  if (updates.bairro !== undefined) payload.bairro = updates.bairro;
  if (updates.microchip !== undefined) payload.microchip = updates.microchip?.trim() || null;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.castrado !== undefined) payload.castrado = updates.castrado;
  if (updates.disponivelAdocao !== undefined) payload.disponivel_adocao = updates.disponivelAdocao;
  if (updates.motivoRejeicao !== undefined) payload.motivo_rejeicao = updates.motivoRejeicao || null;

  const { error } = await supabase.from('pets').update(payload).eq('id', petId);
  if (error) {
    throw new Error(`Erro ao atualizar ficha técnica: ${error.message}`);
  }
}

export async function addVaccineToPet(
  petId: string,
  vacina: VacinaRegistro,
  vetProfile?: UserProfile | null
): Promise<VacinaRegistro> {
  const newVac: VacinaRegistro = {
    ...vacina,
    id: vacina.id || `vac_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    data: vacina.data || new Date().toLocaleDateString('pt-BR'),
    veterinarioNome: vacina.veterinarioNome || vetProfile?.nome || 'Médico Veterinário Municipal',
    crmv: vacina.crmv || vetProfile?.crmv || 'CRMV-SC'
  };

  if (!isSupabaseConfigured()) {
    const map = readJsonStorage<Record<string, VacinaRegistro[]>>(PREVIEW_VACCINES_KEY, {});
    if (!map[petId]) map[petId] = [];
    map[petId].push(newVac);
    localStorage.setItem(PREVIEW_VACCINES_KEY, JSON.stringify(map));

    const overrides = readJsonStorage<Record<string, Partial<PetRegistration>>>(PREVIEW_OVERRIDES_KEY, {});
    overrides[petId] = { ...(overrides[petId] || {}), status: 'concluido' };
    localStorage.setItem(PREVIEW_OVERRIDES_KEY, JSON.stringify(overrides));
    return newVac;
  }

  const supabase = requireSupabase();
  const { data: inserted, error: vacError } = await supabase
    .from('pet_vaccines')
    .insert({
      pet_id: petId,
      nome: newVac.nome,
      data_aplicacao: newVac.data,
      lote: newVac.lote || null,
      validade: newVac.validade || null,
      observacao: newVac.observacao || null,
      foto_comprovante_url: newVac.fotoUrl || null,
      veterinario_id: vetProfile?.uid || null,
      veterinario_nome: newVac.veterinarioNome,
      crmv: newVac.crmv
    })
    .select()
    .single();

  if (vacError) {
    throw new Error(`Erro ao registrar vacina: ${vacError.message}`);
  }

  // Garante que o pet passe ao status concluído se estava pendente/aprovado
  await supabase.from('pets').update({ status: 'concluido' }).eq('id', petId);

  return mapVaccineRow(inserted);
}
