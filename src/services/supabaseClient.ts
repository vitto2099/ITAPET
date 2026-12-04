import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = (): boolean => {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      supabaseUrl.startsWith('https://') &&
      !supabaseUrl.includes('SEU-PROJETO')
  );
};

export const isDemoModeAllowed = (): boolean => {
  return !isSupabaseConfigured() || import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';
};

let clientInstance: SupabaseClient | null = null;

if (isSupabaseConfigured()) {
  clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });
}

export const supabase = clientInstance;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase não configurado. Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.local.'
    );
  }
  return supabase;
}

/**
 * Converte CPF limpo (11 dígitos) em e-mail determinístico para login no Supabase Auth.
 */
export const cpfToAuthEmail = (cpf: string): string => {
  const clean = cpf.replace(/\D/g, '');
  return `${clean}@cidadao.itapet.gov.br`;
};
