import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  supabase,
  isSupabaseConfigured,
  isDemoModeAllowed,
  cpfToAuthEmail,
  requireSupabase
} from '../services/supabaseClient';
import { UserProfile, UserRole, VetApprovalStatus, VetVinculo } from '../types';
import { formatCPF, isValidCPF } from '../utils/cpfValidator';

export function buildDemoVetProfile(vinculo: VetVinculo = 'prefeitura'): UserProfile {
  if (vinculo === 'ong') {
    return {
      uid: 'demo-vet-ong-itaiopolis',
      nome: 'Dr(a). ONG Parceira (Prévia)',
      cpf: '',
      telefone: '(47) 99988-1122',
      email: 'veterinario@ongitaiopolis.org.br',
      role: 'admin',
      bairro: 'Centro',
      crmv: 'CRMV-SC ONG (Prévia)',
      vetVinculo: 'ong',
      vetOrganizacao: 'ONG Protetores Parceiros',
      vetStatus: 'aprovado'
    };
  }
  if (vinculo === 'terceirizado') {
    return {
      uid: 'demo-vet-terc-itaiopolis',
      nome: 'Dr(a). Clínica Conveniada (Prévia)',
      cpf: '',
      telefone: '(47) 3652-4000',
      email: 'clinica@conveniadaitapet.com.br',
      role: 'admin',
      bairro: 'Centro',
      crmv: 'CRMV-SC CONV (Prévia)',
      vetVinculo: 'terceirizado',
      vetOrganizacao: 'Clínica Veterinária Terceirizada',
      vetStatus: 'aprovado'
    };
  }
  return {
    uid: 'demo-vet-itaiopolis',
    nome: 'Dr(a). Secretaria Meio Ambiente (Prévia)',
    cpf: '',
    telefone: '(47) 3652-2211',
    email: 'meioambiente@itaiopolis.sc.gov.br',
    role: 'admin',
    bairro: 'Centro',
    crmv: 'CRMV-SC (Prévia)',
    vetVinculo: 'prefeitura',
    vetOrganizacao: 'Prefeitura de Itaiópolis',
    vetStatus: 'aprovado'
  };
}

export const DEMO_ADMIN_PROFILE: UserProfile = buildDemoVetProfile('prefeitura');

export const DEMO_CITIZEN_PROFILE: UserProfile = {
  uid: 'demo-citizen-itaiopolis',
  nome: 'Munícipe (Modo Prévia)',
  cpf: '000.000.000-00',
  telefone: '(47) 99999-0000',
  email: 'demo@cidadao.itapet.gov.br',
  role: 'citizen',
  bairro: 'Centro',
  vetStatus: 'nenhum'
};

export interface RegisterVetParams {
  email: string;
  password: string;
  nome: string;
  crmv: string;
  vetVinculo: VetVinculo;
  vetOrganizacao: string;
  telefone?: string;
  bairro?: string;
}

const DEMO_SESSION_KEY = 'itapet_demo_role_v2';
const PREVIEW_VET_REQUESTS_KEY = 'itapet_preview_vet_requests_v1';

export type AuthUser = (User & { uid: string }) | { uid: string; email?: string };

interface AuthContextType {
  user: AuthUser | null;
  userData: UserProfile | null;
  role: UserRole | null;
  loading: boolean;
  isDemoSession: boolean;
  canUseDemo: boolean;
  login: (identifier: string, pass: string) => Promise<UserRole>;
  loginAsDemo: (roleType: 'citizen' | 'admin', vetVinculo?: VetVinculo) => void;
  registerWithCpf: (
    cpf: string,
    pass: string,
    nome?: string,
    extra?: { telefone?: string; bairro?: string }
  ) => Promise<void>;
  registerVeterinarianRequest: (params: RegisterVetParams) => Promise<{ autoSignedIn: boolean }>;
  fetchPendingVetRequests: () => Promise<UserProfile[]>;
  decideVetRequest: (profileId: string, approve: boolean) => Promise<void>;
  updateProfile: (
    updates: Partial<Pick<UserProfile, 'nome' | 'telefone' | 'bairro' | 'fotoPerfil'>>
  ) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

function normalizeVinculo(val: unknown): VetVinculo | undefined {
  if (val === 'prefeitura' || val === 'ong' || val === 'terceirizado') return val;
  return undefined;
}

function normalizeVetStatus(val: unknown): VetApprovalStatus {
  if (val === 'pendente' || val === 'aprovado' || val === 'rejeitado') return val;
  return 'nenhum';
}

function mapProfileRow(row: any, fallbackUser?: User): UserProfile {
  return {
    uid: row?.id || fallbackUser?.id || '',
    nome: row?.nome || fallbackUser?.user_metadata?.nome || 'Munícipe',
    cpf: row?.cpf_formatado || formatCPF(row?.cpf_clean || ''),
    telefone: row?.telefone || '',
    email: row?.email || fallbackUser?.email || '',
    role: row?.role === 'admin' ? 'admin' : 'citizen',
    bairro: row?.bairro || 'Centro',
    crmv: row?.crmv || undefined,
    vetVinculo: normalizeVinculo(row?.vet_vinculo),
    vetOrganizacao: row?.vet_organizacao || undefined,
    vetStatus: normalizeVetStatus(row?.vet_status),
    fotoPerfil: row?.foto_perfil_url || undefined,
    criadoEm: row?.criado_em || undefined
  };
}

function parseSavedDemoSession(saved: string | null): { roleType: 'citizen' | 'admin'; vetVinculo: VetVinculo } | null {
  if (!saved) return null;
  if (saved === 'citizen') return { roleType: 'citizen', vetVinculo: 'prefeitura' };
  if (saved === 'admin') return { roleType: 'admin', vetVinculo: 'prefeitura' };
  if (saved.startsWith('admin:')) {
    const v = normalizeVinculo(saved.split(':')[1]) || 'prefeitura';
    return { roleType: 'admin', vetVinculo: v };
  }
  return null;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userData, setUserData] = useState<UserProfile | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoSession, setIsDemoSession] = useState(false);

  const canUseDemo = isDemoModeAllowed();

  const applyDemoSession = useCallback((roleType: 'citizen' | 'admin', vetVinculo: VetVinculo = 'prefeitura') => {
    const profile = roleType === 'admin' ? buildDemoVetProfile(vetVinculo) : DEMO_CITIZEN_PROFILE;
    localStorage.setItem(DEMO_SESSION_KEY, roleType === 'admin' ? `admin:${vetVinculo}` : 'citizen');
    setUser({ uid: profile.uid, email: profile.email });
    setUserData(profile);
    setRole(roleType);
    setIsDemoSession(true);
    setLoading(false);
  }, []);

  const loadSupabaseProfile = useCallback(async (sbUser: User): Promise<UserRole> => {
    const client = requireSupabase();
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', sbUser.id)
      .maybeSingle();

    if (error) {
      console.warn('Aviso ao ler perfil no Supabase:', error.message);
    }

    const mapped = mapProfileRow(data, sbUser);
    setUser({ ...sbUser, uid: sbUser.id } as User & { uid: string });
    setUserData(mapped);
    setRole(mapped.role);
    setIsDemoSession(false);
    return mapped.role;
  }, []);

  useEffect(() => {
    let active = true;

    async function initAuth() {
      if (!isSupabaseConfigured()) {
        const parsed = parseSavedDemoSession(localStorage.getItem(DEMO_SESSION_KEY));
        if (parsed && active) {
          applyDemoSession(parsed.roleType, parsed.vetVinculo);
          return;
        }
        if (active) setLoading(false);
        return;
      }

      const client = requireSupabase();
      try {
        const { data } = await client.auth.getSession();
        if (data.session?.user && active) {
          await loadSupabaseProfile(data.session.user);
        } else if (canUseDemo) {
          const parsed = parseSavedDemoSession(localStorage.getItem(DEMO_SESSION_KEY));
          if (parsed && active) {
            applyDemoSession(parsed.roleType, parsed.vetVinculo);
            return;
          }
        }
      } catch (err) {
        console.warn('Erro ao restaurar sessão:', err);
      } finally {
        if (active) setLoading(false);
      }
    }

    initAuth();

    if (!supabase) return () => { active = false; };

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        localStorage.removeItem(DEMO_SESSION_KEY);
        void loadSupabaseProfile(session.user);
      } else {
        const parsed = canUseDemo ? parseSavedDemoSession(localStorage.getItem(DEMO_SESSION_KEY)) : null;
        if (!parsed) {
          setUser(null);
          setUserData(null);
          setRole(null);
          setIsDemoSession(false);
        }
      }
      setLoading(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [applyDemoSession, canUseDemo, loadSupabaseProfile]);

  const loginAsDemo = (roleType: 'citizen' | 'admin', vetVinculo: VetVinculo = 'prefeitura') => {
    if (!canUseDemo) return;
    applyDemoSession(roleType, vetVinculo);
  };

  const login = async (identifier: string, pass: string): Promise<UserRole> => {
    const trimmed = identifier.trim();

    if (!isSupabaseConfigured()) {
      throw new Error(
        'O projeto Supabase ainda não foi conectado no .env.local. Use o botão de Prévia Local abaixo ou configure seu Supabase.'
      );
    }

    const client = requireSupabase();
    const isEmail = trimmed.includes('@');
    const cleanCpf = trimmed.replace(/\D/g, '');

    let emailToUse = trimmed;
    if (!isEmail) {
      if (cleanCpf.length !== 11 || !isValidCPF(cleanCpf)) {
        throw new Error('Informe um CPF válido (11 dígitos) ou o e-mail profissional do veterinário.');
      }
      emailToUse = cpfToAuthEmail(cleanCpf);
    }

    const { data, error } = await client.auth.signInWithPassword({
      email: emailToUse,
      password: pass
    });

    if (error) {
      if (error.message.toLowerCase().includes('email not confirmed')) {
        throw new Error(
          'Cadastro pendente de confirmação de e-mail. Verifique sua caixa de entrada ou desative "Confirm email" no painel do Supabase.'
        );
      }
      throw new Error('CPF/e-mail ou senha incorretos.');
    }

    if (!data.user) {
      throw new Error('Não foi possível iniciar sessão.');
    }

    localStorage.removeItem(DEMO_SESSION_KEY);
    return loadSupabaseProfile(data.user);
  };

  const registerWithCpf = async (
    cpf: string,
    pass: string,
    nome?: string,
    extra?: { telefone?: string; bairro?: string }
  ) => {
    const cleanCpf = cpf.replace(/\D/g, '');
    if (!isValidCPF(cpf)) {
      throw new Error(
        'CPF inválido segundo o algoritmo oficial da Receita Federal (dígitos verificadores incorretos).'
      );
    }
    if (pass.length < 6) {
      throw new Error('A senha deve conter no mínimo 6 dígitos.');
    }

    if (!isSupabaseConfigured()) {
      throw new Error(
        'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env.local para criar contas reais no Supabase.'
      );
    }

    const client = requireSupabase();
    const formattedCpf = formatCPF(cleanCpf);
    const syntheticEmail = cpfToAuthEmail(cleanCpf);

    const { data, error } = await client.auth.signUp({
      email: syntheticEmail,
      password: pass,
      options: {
        data: {
          nome: nome?.trim() || `Munícipe (${formattedCpf})`,
          cpf_clean: cleanCpf,
          telefone: extra?.telefone?.trim() || '',
          bairro: extra?.bairro || 'Centro'
        }
      }
    });

    if (error) {
      if (error.message.toLowerCase().includes('already registered')) {
        throw new Error('Este CPF já possui cadastro! Utilize a aba "Entrar".');
      }
      throw new Error(error.message || 'Falha ao cadastrar CPF.');
    }

    if (data.user && !data.session) {
      throw new Error(
        'Conta criada, mas o Supabase está exigindo confirmação de e-mail. Desative "Confirm email" em Authentication → Providers → Email no painel do Supabase.'
      );
    }

    if (data.user) {
      localStorage.removeItem(DEMO_SESSION_KEY);
      await loadSupabaseProfile(data.user);
    }
  };

  const registerVeterinarianRequest = async (
    params: RegisterVetParams
  ): Promise<{ autoSignedIn: boolean }> => {
    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Informe um e-mail profissional válido.');
    }
    if (!params.nome.trim()) {
      throw new Error('Informe o nome completo do médico veterinário.');
    }
    if (!params.crmv.trim()) {
      throw new Error('Informe o número do CRMV (ex: CRMV-SC 12345).');
    }
    if (params.password.length < 6) {
      throw new Error('A senha deve conter no mínimo 6 caracteres.');
    }

    if (!isSupabaseConfigured()) {
      const existingRaw = localStorage.getItem(PREVIEW_VET_REQUESTS_KEY);
      const list: UserProfile[] = existingRaw ? JSON.parse(existingRaw) : [];
      const newReq: UserProfile = {
        uid: `preview-vet-${Date.now()}`,
        nome: params.nome.trim(),
        cpf: '',
        telefone: params.telefone?.trim() || '',
        email: cleanEmail,
        role: 'citizen',
        bairro: params.bairro || 'Centro',
        crmv: params.crmv.trim().toUpperCase(),
        vetVinculo: params.vetVinculo,
        vetOrganizacao: params.vetOrganizacao.trim(),
        vetStatus: 'pendente',
        criadoEm: new Date().toISOString()
      };
      list.unshift(newReq);
      localStorage.setItem(PREVIEW_VET_REQUESTS_KEY, JSON.stringify(list));
      return { autoSignedIn: false };
    }

    const client = requireSupabase();
    const { data, error } = await client.auth.signUp({
      email: cleanEmail,
      password: params.password,
      options: {
        data: {
          vet_request: 'true',
          nome: params.nome.trim(),
          crmv: params.crmv.trim().toUpperCase(),
          vet_vinculo: params.vetVinculo,
          vet_organizacao: params.vetOrganizacao.trim(),
          telefone: params.telefone?.trim() || '',
          bairro: params.bairro || 'Centro'
        }
      }
    });

    if (error) {
      if (error.message.toLowerCase().includes('already registered')) {
        throw new Error('Este e-mail já está cadastrado. Faça login na aba Veterinário.');
      }
      throw new Error(error.message || 'Não foi possível enviar a solicitação.');
    }

    if (data.session?.user) {
      localStorage.removeItem(DEMO_SESSION_KEY);
      await loadSupabaseProfile(data.session.user);
      return { autoSignedIn: true };
    }

    return { autoSignedIn: false };
  };

  const fetchPendingVetRequests = async (): Promise<UserProfile[]> => {
    if (!isSupabaseConfigured()) {
      try {
        const raw = localStorage.getItem(PREVIEW_VET_REQUESTS_KEY);
        return raw ? (JSON.parse(raw) as UserProfile[]) : [];
      } catch {
        return [];
      }
    }

    const client = requireSupabase();
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .in('vet_status', ['pendente', 'aprovado', 'rejeitado'])
      .order('criado_em', { ascending: false });

    if (error) {
      throw new Error(`Erro ao listar equipe veterinária: ${error.message}`);
    }

    return (data || []).map((r) => mapProfileRow(r));
  };

  const decideVetRequest = async (profileId: string, approve: boolean): Promise<void> => {
    if (!isSupabaseConfigured()) {
      const raw = localStorage.getItem(PREVIEW_VET_REQUESTS_KEY);
      const list: UserProfile[] = raw ? JSON.parse(raw) : [];
      const updated = list.map((item) =>
        item.uid === profileId
          ? {
              ...item,
              role: (approve ? 'admin' : 'citizen') as UserRole,
              vetStatus: (approve ? 'aprovado' : 'rejeitado') as VetApprovalStatus
            }
          : item
      );
      localStorage.setItem(PREVIEW_VET_REQUESTS_KEY, JSON.stringify(updated));
      return;
    }

    const client = requireSupabase();
    const { error } = await client.rpc('admin_decide_vet_request', {
      p_profile_id: profileId,
      p_approve: approve
    });
    if (error) {
      throw new Error(error.message || 'Não foi possível atualizar a solicitação.');
    }
  };

  const updateProfile = async (
    updates: Partial<Pick<UserProfile, 'nome' | 'telefone' | 'bairro' | 'fotoPerfil'>>
  ) => {
    if (!userData) return;

    if (isDemoSession || !isSupabaseConfigured()) {
      setUserData({ ...userData, ...updates });
      return;
    }

    const client = requireSupabase();
    const payload: Record<string, unknown> = {};
    if (updates.nome !== undefined) payload.nome = updates.nome.trim();
    if (updates.telefone !== undefined) payload.telefone = updates.telefone.trim();
    if (updates.bairro !== undefined) payload.bairro = updates.bairro;
    if (updates.fotoPerfil !== undefined) payload.foto_perfil_url = updates.fotoPerfil;

    const { error } = await client.from('profiles').update(payload).eq('id', userData.uid);
    if (error) {
      throw new Error(`Erro ao atualizar perfil: ${error.message}`);
    }

    setUserData({ ...userData, ...updates });
  };

  const logout = async () => {
    localStorage.removeItem(DEMO_SESSION_KEY);
    setUser(null);
    setUserData(null);
    setRole(null);
    setIsDemoSession(false);

    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {}
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userData,
        role,
        loading,
        isDemoSession,
        canUseDemo,
        login,
        loginAsDemo,
        registerWithCpf,
        registerVeterinarianRequest,
        fetchPendingVetRequests,
        decideVetRequest,
        updateProfile,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
