-- =============================================================================
-- ItaPet Itaiópolis - Schema Inicial Supabase (PostgreSQL + RLS LGPD + Storage)
-- Execute este script no SQL Editor do projeto Supabase antes de rodar o seed.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABELA DE PERFIS (profiles)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default 'Munícipe',
  cpf_clean text unique,
  cpf_formatado text,
  telefone text,
  email text not null,
  role text not null default 'citizen' check (role in ('citizen', 'admin')),
  bairro text default 'Centro',
  crmv text,
  vet_vinculo text check (vet_vinculo in ('prefeitura', 'ong', 'terceirizado')),
  vet_organizacao text,
  vet_status text not null default 'nenhum' check (vet_status in ('nenhum', 'pendente', 'aprovado', 'rejeitado')),
  foto_perfil_url text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_profiles_cpf_clean on public.profiles(cpf_clean);

-- -----------------------------------------------------------------------------
-- 2. TABELA DE ANIMAIS (pets)
-- -----------------------------------------------------------------------------
create table if not exists public.pets (
  id text primary key,
  tutor_id uuid references public.profiles(id) on delete set null,
  nome_animal text not null,
  especie text not null default 'Canino',
  raca text not null default 'SRD',
  sexo text default 'Não informado',
  peso_kg numeric(6,2),
  porte text,
  bairro text default 'Centro',
  microchip text,
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'concluido', 'rejeitado')),
  motivo_rejeicao text,
  origem text not null default 'cadastro_online',
  id_original text,
  senha_atendimento text,
  codigo_historico text,
  nome_tutor text not null default 'Não informado',
  cpf_tutor text,
  telefone_tutor text,
  fotos_pet text[] not null default '{}',
  foto_url text,
  foto_assinatura jsonb,
  carteira_url text,
  castrado boolean not null default false,
  disponivel_adocao boolean not null default false,
  desaparecido boolean not null default false,
  desaparecido_desde timestamptz,
  desaparecido_local text,
  desaparecido_obs text,
  alerta_duplicidade_microchip boolean not null default false,
  valor_procedimento numeric(10,2),
  data_procedimento text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_pets_tutor_id on public.pets(tutor_id);
create index if not exists idx_pets_microchip on public.pets(microchip);
create index if not exists idx_pets_status on public.pets(status);
create index if not exists idx_pets_bairro on public.pets(bairro);
create index if not exists idx_pets_criado_em on public.pets(criado_em desc);
create index if not exists idx_pets_adocao on public.pets(disponivel_adocao) where disponivel_adocao = true;
create index if not exists idx_pets_desaparecido on public.pets(desaparecido) where desaparecido = true;

-- -----------------------------------------------------------------------------
-- 3. TABELA DE VACINAS & PROCEDIMENTOS (pet_vaccines)
-- Apenas médicos veterinários (role = 'admin') podem inserir/editar/remover.
-- -----------------------------------------------------------------------------
create table if not exists public.pet_vaccines (
  id uuid primary key default gen_random_uuid(),
  pet_id text not null references public.pets(id) on delete cascade,
  nome text not null,
  data_aplicacao text not null,
  lote text,
  validade text,
  observacao text,
  foto_comprovante_url text,
  veterinario_id uuid references public.profiles(id) on delete set null,
  veterinario_nome text,
  crmv text,
  criado_em timestamptz not null default now()
);

create index if not exists idx_pet_vaccines_pet_id on public.pet_vaccines(pet_id);
create unique index if not exists idx_pet_vaccines_dedup on public.pet_vaccines(pet_id, nome, data_aplicacao);

-- -----------------------------------------------------------------------------
-- 4. TABELA DE SOLICITAÇÕES DE CASTRAÇÃO (castration_requests)
-- -----------------------------------------------------------------------------
create table if not exists public.castration_requests (
  id text primary key,
  tutor_id uuid references public.profiles(id) on delete set null,
  pet_id text references public.pets(id) on delete set null,
  nome_animal text not null,
  especie text not null check (especie in ('Canino', 'Felino')),
  sexo text not null check (sexo in ('Fêmea', 'Macho')),
  peso_aprox text,
  bairro text not null,
  nis text,
  prioridade_cadunico boolean not null default false,
  telefone text not null,
  nome_tutor text,
  cpf_tutor text,
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'agendado', 'concluido', 'rejeitado')),
  motivo_rejeicao text,
  data_agendamento text,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_castration_tutor_id on public.castration_requests(tutor_id);
create index if not exists idx_castration_priority on public.castration_requests(prioridade_cadunico desc, criado_em desc);

-- Idempotência para atualizações em bancos já existentes
alter table public.profiles add column if not exists vet_vinculo text;
alter table public.profiles add column if not exists vet_organizacao text;
alter table public.profiles add column if not exists vet_status text not null default 'nenhum';
alter table public.pets add column if not exists foto_assinatura jsonb;

-- -----------------------------------------------------------------------------
-- 4B. TABELA DO MURAL DE ANIMAIS PERDIDOS E ENCONTRADOS (missing_pet_notices)
-- Todos os avisos enviados por cidadãos/ONGs passam por aprovação de ADM Vet.
-- -----------------------------------------------------------------------------
create table if not exists public.missing_pet_notices (
  id text primary key,
  tipo text not null check (tipo in ('perdido', 'encontrado')),
  status_aprovacao text not null default 'pendente' check (status_aprovacao in ('pendente', 'aprovado', 'rejeitado', 'resolvido')),
  motivo_rejeicao text,
  aprovado_por uuid references public.profiles(id) on delete set null,
  aprovado_por_nome text,
  aprovado_em timestamptz,
  autor_id uuid references public.profiles(id) on delete set null,
  autor_nome text not null,
  autor_vinculo text default 'tutor',
  pet_id text references public.pets(id) on delete set null,
  nome_animal text not null default 'Animal sem identificação',
  especie text not null default 'Canino',
  raca text default 'SRD',
  sexo text default 'Não informado',
  porte text default 'Médio',
  cor_pelagem text not null default 'Não informada',
  caracteristicas text,
  bairro text not null default 'Centro',
  local_detalhe text not null,
  data_ocorrencia text not null,
  telefone_contato text not null,
  microchip text,
  foto_url text,
  fotos_extras text[] not null default '{}',
  foto_assinatura jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_missing_notices_status on public.missing_pet_notices(status_aprovacao, criado_em desc);
create index if not exists idx_missing_notices_autor on public.missing_pet_notices(autor_id);

drop trigger if exists trg_missing_notices_updated_at on public.missing_pet_notices;
create trigger trg_missing_notices_updated_at
  before update on public.missing_pet_notices
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. TRIGGERS E FUNÇÕES AUXILIARES DE SEGURANÇA
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_pets_updated_at on public.pets;
create trigger trg_pets_updated_at
  before update on public.pets
  for each row execute function public.set_updated_at();

drop trigger if exists trg_castration_updated_at on public.castration_requests;
create trigger trg_castration_updated_at
  before update on public.castration_requests
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Impede escalonamento de privilégio pelo navegador
create or replace function public.guard_profile_role_and_pet_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_table_name = 'profiles' then
      if new.role is distinct from old.role then
        raise exception 'Apenas administradores podem alterar o nível de permissão.';
      end if;
      if new.vet_status is distinct from old.vet_status then
        raise exception 'Apenas administradores podem aprovar ou alterar o status veterinário.';
      end if;
    end if;

    if tg_table_name = 'pets' then
      if new.status not in ('pendente') and new.status is distinct from old.status then
        raise exception 'Tutores não podem aprovar ou concluir o próprio cadastro.';
      end if;
      if old.status in ('aprovado', 'concluido') then
        raise exception 'Cadastros já homologados só podem ser alterados pelo veterinário municipal.';
      end if;
    end if;

    if tg_table_name = 'missing_pet_notices' then
      if new.status_aprovacao = 'aprovado' and old.status_aprovacao is distinct from 'aprovado' then
        raise exception 'Apenas médicos veterinários administradores podem aprovar avisos no Mural.';
      end if;
      if new.status_aprovacao is distinct from old.status_aprovacao
         and not (old.status_aprovacao = 'aprovado' and new.status_aprovacao = 'resolvido' and old.autor_id = auth.uid()) then
        raise exception 'Alteração de status de moderação permitida apenas aos veterinários administradores.';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role on public.profiles;
create trigger trg_guard_profile_role
  before update on public.profiles
  for each row execute function public.guard_profile_role_and_pet_fields();

drop trigger if exists trg_guard_pet_fields on public.pets;
create trigger trg_guard_pet_fields
  before update on public.pets
  for each row execute function public.guard_profile_role_and_pet_fields();

drop trigger if exists trg_guard_missing_notices on public.missing_pet_notices;
create trigger trg_guard_missing_notices
  before update on public.missing_pet_notices
  for each row execute function public.guard_profile_role_and_pet_fields();

-- Criação automática do perfil quando um usuário se cadastra no Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cpf_clean text;
  v_cpf_fmt text;
  v_nome text;
  v_is_vet_req boolean;
  v_vet_vinculo text;
  v_vet_org text;
  v_crmv text;
begin
  v_cpf_clean := regexp_replace(coalesce(new.raw_user_meta_data->>'cpf_clean', ''), '\D', '', 'g');
  if length(v_cpf_clean) = 11 then
    v_cpf_fmt := substring(v_cpf_clean, 1, 3) || '.' ||
                 substring(v_cpf_clean, 4, 3) || '.' ||
                 substring(v_cpf_clean, 7, 3) || '-' ||
                 substring(v_cpf_clean, 10, 2);
  else
    v_cpf_clean := null;
    v_cpf_fmt := null;
  end if;

  v_nome := nullif(trim(coalesce(new.raw_user_meta_data->>'nome', '')), '');
  if v_nome is null then
    if v_cpf_fmt is not null then
      v_nome := 'Munícipe (' || v_cpf_fmt || ')';
    else
      v_nome := split_part(coalesce(new.email, 'Munícipe'), '@', 1);
    end if;
  end if;

  v_is_vet_req := lower(coalesce(new.raw_user_meta_data->>'vet_request', '')) = 'true';
  v_vet_vinculo := nullif(trim(coalesce(new.raw_user_meta_data->>'vet_vinculo', '')), '');
  if v_vet_vinculo not in ('prefeitura', 'ong', 'terceirizado') then
    v_vet_vinculo := null;
  end if;
  v_vet_org := nullif(trim(coalesce(new.raw_user_meta_data->>'vet_organizacao', '')), '');
  v_crmv := nullif(trim(coalesce(new.raw_user_meta_data->>'crmv', '')), '');

  insert into public.profiles (
    id, nome, cpf_clean, cpf_formatado, telefone, email, bairro, role,
    crmv, vet_vinculo, vet_organizacao, vet_status
  )
  values (
    new.id,
    v_nome,
    v_cpf_clean,
    v_cpf_fmt,
    nullif(trim(coalesce(new.raw_user_meta_data->>'telefone', '')), ''),
    coalesce(new.email, ''),
    coalesce(nullif(trim(coalesce(new.raw_user_meta_data->>'bairro', '')), ''), 'Centro'),
    'citizen',
    v_crmv,
    v_vet_vinculo,
    v_vet_org,
    case when v_is_vet_req then 'pendente' else 'nenhum' end
  )
  on conflict (id) do update set
    nome = excluded.nome,
    cpf_clean = coalesce(public.profiles.cpf_clean, excluded.cpf_clean),
    cpf_formatado = coalesce(public.profiles.cpf_formatado, excluded.cpf_formatado),
    email = excluded.email,
    crmv = coalesce(public.profiles.crmv, excluded.crmv),
    vet_vinculo = coalesce(public.profiles.vet_vinculo, excluded.vet_vinculo),
    vet_organizacao = coalesce(public.profiles.vet_organizacao, excluded.vet_organizacao);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) COM PROTEÇÃO LGPD
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.pets enable row level security;
alter table public.pet_vaccines enable row level security;
alter table public.castration_requests enable row level security;
alter table public.missing_pet_notices enable row level security;

-- PROFILES
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (id = auth.uid() and role = 'citizen');

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- PETS (Tabela privada: leitura direta apenas para o próprio tutor ou veterinário)
drop policy if exists "pets_select_owner_or_admin" on public.pets;
create policy "pets_select_owner_or_admin" on public.pets
  for select using (tutor_id = auth.uid() or public.is_admin());

drop policy if exists "pets_insert_owner_or_admin" on public.pets;
create policy "pets_insert_owner_or_admin" on public.pets
  for insert with check (
    auth.uid() is not null and (
      public.is_admin() or (tutor_id = auth.uid() and status = 'pendente')
    )
  );

drop policy if exists "pets_update_owner_or_admin" on public.pets;
create policy "pets_update_owner_or_admin" on public.pets
  for update using (
    public.is_admin() or (tutor_id = auth.uid() and status in ('pendente', 'rejeitado'))
  )
  with check (
    public.is_admin() or (tutor_id = auth.uid() and status = 'pendente')
  );

drop policy if exists "pets_delete_owner_or_admin" on public.pets;
create policy "pets_delete_owner_or_admin" on public.pets
  for delete using (
    public.is_admin() or (tutor_id = auth.uid() and status in ('pendente', 'rejeitado'))
  );

-- PET VACCINES (Somente veterinário modifica; tutor dono e vet leem)
drop policy if exists "vaccines_select_owner_or_admin" on public.pet_vaccines;
create policy "vaccines_select_owner_or_admin" on public.pet_vaccines
  for select using (
    public.is_admin() or exists (
      select 1 from public.pets p where p.id = pet_vaccines.pet_id and p.tutor_id = auth.uid()
    )
  );

drop policy if exists "vaccines_admin_write" on public.pet_vaccines;
create policy "vaccines_admin_write" on public.pet_vaccines
  for all using (public.is_admin())
  with check (public.is_admin());

-- CASTRATION REQUESTS
drop policy if exists "castration_select_owner_or_admin" on public.castration_requests;
create policy "castration_select_owner_or_admin" on public.castration_requests
  for select using (tutor_id = auth.uid() or public.is_admin());

drop policy if exists "castration_insert_public_or_owner" on public.castration_requests;
create policy "castration_insert_public_or_owner" on public.castration_requests
  for insert with check (
    public.is_admin()
    or (tutor_id is null and auth.uid() is null and status = 'pendente')
    or (tutor_id = auth.uid() and status = 'pendente')
  );

drop policy if exists "castration_update_admin" on public.castration_requests;
create policy "castration_update_admin" on public.castration_requests
  for update using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "castration_delete_admin" on public.castration_requests;
create policy "castration_delete_admin" on public.castration_requests
  for delete using (public.is_admin());

-- MISSING PET NOTICES (Mural de Perdidos / Encontrados moderado por ADM)
drop policy if exists "mural_select_approved_owner_or_admin" on public.missing_pet_notices;
create policy "mural_select_approved_owner_or_admin" on public.missing_pet_notices
  for select using (
    status_aprovacao = 'aprovado'
    or autor_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "mural_insert_auth" on public.missing_pet_notices;
create policy "mural_insert_auth" on public.missing_pet_notices
  for insert with check (
    auth.uid() is not null and (
      public.is_admin()
      or (autor_id = auth.uid() and status_aprovacao = 'pendente')
    )
  );

drop policy if exists "mural_update_owner_or_admin" on public.missing_pet_notices;
create policy "mural_update_owner_or_admin" on public.missing_pet_notices
  for update using (
    public.is_admin() or autor_id = auth.uid()
  )
  with check (
    public.is_admin() or autor_id = auth.uid()
  );

drop policy if exists "mural_delete_owner_or_admin" on public.missing_pet_notices;
create policy "mural_delete_owner_or_admin" on public.missing_pet_notices
  for delete using (
    public.is_admin() or (autor_id = auth.uid() and status_aprovacao in ('pendente', 'rejeitado'))
  );

-- -----------------------------------------------------------------------------
-- 7. FUNÇÕES RPC PÚBLICAS E LGPD-SAFE (SEM EXPOR CPF/TELEFONE)
-- -----------------------------------------------------------------------------
create or replace function public.mask_tutor_name(full_name text)
returns text
language plpgsql
immutable
as $$
declare
  parts text[];
begin
  if full_name is null or trim(full_name) = '' then
    return 'Não informado';
  end if;
  parts := regexp_split_to_array(trim(full_name), '\s+');
  if array_length(parts, 1) = 1 then
    return parts[1];
  end if;
  return parts[1] || ' ' || left(parts[2], 1) || '***';
end;
$$;

-- Consulta pública LGPD-safe: apenas por microchip exato ou QR Code (ID do pet),
-- ou pelo próprio CPF do usuário logado / perfil veterinário admin.
create or replace function public.public_lookup_pet(termo text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_clean text := trim(coalesce(termo, ''));
  v_digits text := regexp_replace(v_clean, '\D', '', 'g');
  v_uid uuid := auth.uid();
  v_is_admin boolean := public.is_admin();
  v_own_cpf boolean := false;
  v_result jsonb;
begin
  if v_clean = '' then
    return '[]'::jsonb;
  end if;

  if length(v_digits) = 11 and v_uid is not null then
    select exists (
      select 1 from public.profiles pr
      where pr.id = v_uid and pr.cpf_clean = v_digits
    ) into v_own_cpf;
  end if;

  select coalesce(jsonb_agg(item order by item->>'criadoEm' desc), '[]'::jsonb)
  into v_result
  from (
    select jsonb_build_object(
      'id', p.id,
      'idOriginal', p.id_original,
      'nomeAnimal', p.nome_animal,
      'especie', p.especie,
      'raca', p.raca,
      'sexo', p.sexo,
      'pesoKg', p.peso_kg,
      'porte', p.porte,
      'bairro', p.bairro,
      'microchip', p.microchip,
      'status', p.status,
      'origem', p.origem,
      'codigoHistorico', p.codigo_historico,
      'userId', case when v_is_admin or p.tutor_id = v_uid then p.tutor_id::text else null end,
      'nomeTutor', case when v_is_admin or p.tutor_id = v_uid then p.nome_tutor else public.mask_tutor_name(p.nome_tutor) end,
      'fotosPet', to_jsonb(p.fotos_pet),
      'fotoUrl', p.foto_url,
      'castrado', p.castrado,
      'disponivelAdocao', p.disponivel_adocao,
      'desaparecido', p.desaparecido,
      'desaparecidoDesde', p.desaparecido_desde,
      'desaparecidoLocal', p.desaparecido_local,
      'desaparecidoObs', p.desaparecido_obs,
      'senhaAtendimento', p.senha_atendimento,
      'dataProcedimento', p.data_procedimento,
      'criadoEm', p.criado_em,
      'vacinas', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', v.id,
          'nome', v.nome,
          'data', v.data_aplicacao,
          'lote', v.lote,
          'validade', v.validade,
          'observacao', v.observacao,
          'fotoUrl', case when v_is_admin or p.tutor_id = v_uid then v.foto_comprovante_url else null end,
          'veterinarioNome', v.veterinario_nome,
          'crmv', v.crmv
        ) order by v.criado_em asc)
        from public.pet_vaccines v
        where v.pet_id = p.id
      ), '[]'::jsonb)
    ) as item
    from public.pets p
    where p.microchip = v_clean
       or p.id = v_clean
       or (length(v_digits) = 11 and (v_is_admin or v_own_cpf) and regexp_replace(coalesce(p.cpf_tutor, ''), '\D', '', 'g') = v_digits)
    limit 20
  ) sub;

  return v_result;
end;
$$;

-- LGPD: remove qualquer listagem pública de amostra de pets de terceiros
drop function if exists public.public_sample_pets();

-- Indicadores públicos agregados para o Painel Executivo (sem baixar toda a base)
create or replace function public.public_municipal_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with base as (
    select
      especie,
      sexo,
      coalesce(nullif(trim(bairro), ''), 'Itaiópolis Geral') as bairro_clean,
      microchip
    from public.pets
  ),
  bairros as (
    select bairro_clean as bairro, count(*)::int as total
    from base
    group by bairro_clean
    order by count(*) desc
    limit 6
  )
  select jsonb_build_object(
    'total', (select count(*)::int from base),
    'caninos', (select count(*)::int from base where lower(especie) like '%canin%' or lower(especie) like '%cão%' or lower(especie) like '%cachor%'),
    'felinos', (select count(*)::int from base where lower(especie) like '%felin%' or lower(especie) like '%gato%'),
    'femeas', (select count(*)::int from base where lower(sexo) like '%fêm%' or lower(sexo) like '%fem%'),
    'machos', (select count(*)::int from base where lower(sexo) like '%mach%'),
    'microchipados', (select count(*)::int from base where length(coalesce(microchip, '')) >= 10),
    'topBairros', coalesce((select jsonb_agg(jsonb_build_object('bairro', bairro, 'total', total)) from bairros), '[]'::jsonb)
  );
$$;

-- Feira de Adoção Pública
create or replace function public.public_adoption_pets()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'nomeAnimal', p.nome_animal,
    'especie', p.especie,
    'raca', p.raca,
    'sexo', p.sexo,
    'pesoKg', p.peso_kg,
    'porte', p.porte,
    'bairro', p.bairro,
    'microchip', p.microchip,
    'status', p.status,
    'origem', p.origem,
    'nomeTutor', 'Prefeitura de Itaiópolis (Adoção)',
    'fotosPet', to_jsonb(p.fotos_pet),
    'fotoUrl', p.foto_url,
    'castrado', p.castrado,
    'disponivelAdocao', p.disponivel_adocao,
    'criadoEm', p.criado_em,
    'vacinas', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'nome', v.nome, 'data', v.data_aplicacao))
      from public.pet_vaccines v where v.pet_id = p.id
    ), '[]'::jsonb)
  ) order by p.criado_em desc), '[]'::jsonb)
  from public.pets p
  where p.disponivel_adocao = true;
$$;

-- Busca LGPD-safe de pets do mutirão disponíveis para o tutor vincular à própria conta:
-- exige microchip exato (>= 8 dígitos), código histórico exato ou o próprio CPF do tutor logado.
create or replace function public.search_claimable_historical_pets(p_term text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_term text := trim(coalesce(p_term, ''));
  v_digits text := regexp_replace(v_term, '\D', '', 'g');
  v_my_cpf text;
begin
  if v_uid is null or length(v_term) < 4 then
    return '[]'::jsonb;
  end if;

  select cpf_clean into v_my_cpf from public.profiles where id = v_uid;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id,
      'nomeAnimal', p.nome_animal,
      'especie', p.especie,
      'raca', p.raca,
      'sexo', p.sexo,
      'bairro', p.bairro,
      'microchip', p.microchip,
      'origem', p.origem,
      'status', p.status,
      'nomeTutor', public.mask_tutor_name(p.nome_tutor),
      'fotosPet', to_jsonb(p.fotos_pet),
      'criadoEm', p.criado_em
    )), '[]'::jsonb)
    from (
      select *
      from public.pets
      where tutor_id is null
        and (
          (length(v_digits) >= 8 and microchip = v_digits)
          or microchip = v_term
          or codigo_historico = v_term
          or (v_my_cpf is not null and regexp_replace(coalesce(cpf_tutor, ''), '\D', '', 'g') = v_my_cpf)
        )
      order by criado_em desc
      limit 12
    ) p
  );
end;
$$;

-- Vincula um registro histórico do mutirão ao usuário autenticado
create or replace function public.claim_historical_pet(p_pet_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_updated public.pets%rowtype;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;

  update public.pets
  set tutor_id = v_uid,
      cpf_tutor = coalesce(nullif(cpf_tutor, ''), v_profile.cpf_clean),
      telefone_tutor = coalesce(nullif(telefone_tutor, ''), v_profile.telefone),
      atualizado_em = now()
  where id = p_pet_id
    and (tutor_id is null or tutor_id = v_uid)
  returning * into v_updated;

  if v_updated.id is null then
    raise exception 'Este animal não está disponível para vinculação (já vinculado a outro tutor ou inexistente).';
  end if;

  return to_jsonb(v_updated);
end;
$$;

grant execute on function public.public_lookup_pet(text) to anon, authenticated;
grant execute on function public.public_municipal_stats() to anon, authenticated;
grant execute on function public.public_adoption_pets() to anon, authenticated;
grant execute on function public.search_claimable_historical_pets(text) to authenticated;
grant execute on function public.claim_historical_pet(text) to authenticated;

-- Lista pública de animais sinalizados como desaparecidos (LGPD-safe)
create or replace function public.public_missing_pets()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'nomeAnimal', p.nome_animal,
    'especie', p.especie,
    'raca', p.raca,
    'sexo', p.sexo,
    'bairro', p.bairro,
    'microchip', p.microchip,
    'origem', p.origem,
    'status', p.status,
    'nomeTutor', public.mask_tutor_name(p.nome_tutor),
    'fotosPet', to_jsonb(p.fotos_pet),
    'fotoUrl', p.foto_url,
    'desaparecido', p.desaparecido,
    'desaparecidoDesde', p.desaparecido_desde,
    'desaparecidoLocal', p.desaparecido_local,
    'desaparecidoObs', p.desaparecido_obs,
    'criadoEm', p.criado_em
  ) order by p.desaparecido_desde desc nulls last), '[]'::jsonb)
  from public.pets p
  where p.desaparecido = true;
$$;

-- Permite ao tutor dono (ou vet) sinalizar ou encerrar alerta de pet desaparecido mesmo após homologação
create or replace function public.toggle_pet_missing_alert(
  p_pet_id text,
  p_missing boolean,
  p_local text default null,
  p_obs text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_updated public.pets%rowtype;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado.';
  end if;

  update public.pets
  set desaparecido = p_missing,
      desaparecido_desde = case when p_missing then now() else null end,
      desaparecido_local = case when p_missing then nullif(trim(coalesce(p_local, '')), '') else null end,
      desaparecido_obs = case when p_missing then nullif(trim(coalesce(p_obs, '')), '') else null end,
      atualizado_em = now()
  where id = p_pet_id
    and (tutor_id = v_uid or public.is_admin())
  returning * into v_updated;

  if v_updated.id is null then
    raise exception 'Pet não encontrado ou sem permissão.';
  end if;

  return to_jsonb(v_updated);
end;
$$;

grant execute on function public.public_missing_pets() to anon, authenticated;
grant execute on function public.toggle_pet_missing_alert(text, boolean, text, text) to authenticated;

-- Aprovação/rejeição de credenciamento de veterinários (Prefeitura / ONG / Terceirizado) por ADM
create or replace function public.admin_decide_vet_request(
  p_profile_id uuid,
  p_approve boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.profiles%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Acesso restrito aos administradores veterinários.';
  end if;

  update public.profiles
  set role = case when p_approve then 'admin' else 'citizen' end,
      vet_status = case when p_approve then 'aprovado' else 'rejeitado' end,
      atualizado_em = now()
  where id = p_profile_id
  returning * into v_updated;

  if v_updated.id is null then
    raise exception 'Perfil veterinário não encontrado.';
  end if;

  return to_jsonb(v_updated);
end;
$$;

-- Pool público LGPD-safe para cruzamento visual pelo cidadão:
-- expõe apenas animais públicos de Adoção (nunca os pets privados de outros tutores).
create or replace function public.public_image_search_pool()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'nomeAnimal', p.nome_animal,
    'especie', p.especie,
    'raca', p.raca,
    'sexo', p.sexo,
    'porte', p.porte,
    'bairro', p.bairro,
    'microchip', p.microchip,
    'status', p.status,
    'origem', p.origem,
    'nomeTutor', 'Prefeitura de Itaiópolis (Adoção)',
    'fotosPet', to_jsonb(p.fotos_pet),
    'fotoUrl', p.foto_url,
    'fotoAssinatura', p.foto_assinatura,
    'desaparecido', false,
    'disponivelAdocao', p.disponivel_adocao,
    'criadoEm', p.criado_em
  ) order by p.criado_em desc), '[]'::jsonb)
  from public.pets p
  where p.disponivel_adocao = true
  limit 200;
$$;

grant execute on function public.admin_decide_vet_request(uuid, boolean) to authenticated;
grant execute on function public.public_image_search_pool() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 8. SUPABASE STORAGE (BUCKETS E POLÍTICAS DE UPLOAD)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('pet-photos', 'pet-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('vaccine-proofs', 'vaccine-proofs', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Leitura pública das imagens
drop policy if exists "storage_public_read" on storage.objects;
create policy "storage_public_read" on storage.objects
  for select using (bucket_id in ('pet-photos', 'vaccine-proofs', 'avatars'));

-- Tutores e admins sobem fotos dos pets em sua própria pasta {uid}/...
drop policy if exists "pet_photos_auth_upload" on storage.objects;
create policy "pet_photos_auth_upload" on storage.objects
  for insert with check (
    bucket_id = 'pet-photos'
    and auth.uid() is not null
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "pet_photos_owner_delete" on storage.objects;
create policy "pet_photos_owner_delete" on storage.objects
  for delete using (
    bucket_id = 'pet-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- Comprovantes/fotos de vacinas: APENAS veterinários (admin)
drop policy if exists "vaccine_proofs_admin_write" on storage.objects;
create policy "vaccine_proofs_admin_write" on storage.objects
  for all using (bucket_id = 'vaccine-proofs' and public.is_admin())
  with check (bucket_id = 'vaccine-proofs' and public.is_admin());

-- Avatares: próprio usuário
drop policy if exists "avatars_owner_write" on storage.objects;
create policy "avatars_owner_write" on storage.objects
  for all using (
    bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  )
  with check (
    bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );
