import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { isValidCPF, formatCPF } from '../utils/cpfValidator';
import { formatPhoneInput } from '../utils/masks';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { BAIRROS_ITAIOPOLIS } from '../constants/bairros';
import { UserRole, VetVinculo } from '../types';
import {
  UserCheck,
  AlertCircle,
  ShieldCheck,
  Stethoscope,
  HelpCircle,
  Landmark,
  Heart,
  Building2,
  User,
  CheckCircle2,
  X,
  Eye,
  EyeOff
} from 'lucide-react';

interface AuthFormPanelProps {
  initialMode?: 'login' | 'register';
  initialProfileType?: 'citizen' | 'vet';
  onSuccess: (role: UserRole) => void;
  onClose?: () => void;
}

const DEFAULT_ORG_BY_VINCULO: Record<VetVinculo, string> = {
  prefeitura: 'Prefeitura Municipal de Itaiópolis',
  ong: 'ONG Protetora Parceira',
  terceirizado: 'Clínica Veterinária Conveniada'
};

export const AuthFormPanel: React.FC<AuthFormPanelProps> = ({
  initialMode = 'login',
  initialProfileType = 'citizen',
  onSuccess,
  onClose
}) => {
  const { login, registerWithCpf, registerVeterinarianRequest, loginAsDemo, canUseDemo } = useAuth();

  const [profileType, setProfileType] = useState<'citizen' | 'vet'>(initialProfileType);
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [vetVinculo, setVetVinculo] = useState<VetVinculo>('prefeitura');
  const [vetOrganizacao, setVetOrganizacao] = useState(DEFAULT_ORG_BY_VINCULO.prefeitura);
  const [crmv, setCrmv] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [cpfInput, setCpfInput] = useState('');
  const [vetEmail, setVetEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [bairro, setBairro] = useState(BAIRROS_ITAIOPOLIS[0]);

  const cleanCpfDigits = cpfInput.replace(/\D/g, '');
  const isCpfComplete = profileType === 'citizen' && cleanCpfDigits.length === 11;
  const isCpfValid = isCpfComplete && isValidCPF(cpfInput);

  const handleSelectProfile = (next: 'citizen' | 'vet') => {
    setProfileType(next);
    setErrorMsg('');
    setInfoMsg('');
    setShowForgotHelp(false);
  };

  const handleSelectVinculo = (next: VetVinculo) => {
    const prevDefault = DEFAULT_ORG_BY_VINCULO[vetVinculo];
    setVetVinculo(next);
    if (!vetOrganizacao.trim() || vetOrganizacao === prevDefault) {
      setVetOrganizacao(DEFAULT_ORG_BY_VINCULO[next]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (profileType === 'citizen') {
      if (!isValidCPF(cpfInput)) {
        setErrorMsg('CPF inválido. Verifique os 11 dígitos segundo a validação da Receita Federal.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('A senha deve conter no mínimo 6 caracteres.');
        return;
      }

      setLoading(true);
      try {
        if (mode === 'login') {
          const loggedRole = await login(cpfInput, password);
          onSuccess(loggedRole);
        } else {
          await registerWithCpf(cpfInput, password, nome, { telefone, bairro });
          onSuccess('citizen');
        }
        onClose?.();
      } catch (err: any) {
        console.error(err);
        setErrorMsg(err?.message || 'Falha ao autenticar.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Fluxo Veterinário (Prefeitura / ONG / Terceirizado)
    if (!vetEmail.trim() || !vetEmail.includes('@')) {
      setErrorMsg('Informe um e-mail profissional válido.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('A senha deve conter no mínimo 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const loggedRole = await login(vetEmail, password);
        onSuccess(loggedRole);
        onClose?.();
      } else {
        const res = await registerVeterinarianRequest({
          email: vetEmail,
          password,
          nome,
          crmv,
          vetVinculo,
          vetOrganizacao: vetOrganizacao.trim() || DEFAULT_ORG_BY_VINCULO[vetVinculo],
          telefone,
          bairro
        });
        setInfoMsg(
          res.autoSignedIn
            ? 'Solicitação enviada! Seu acesso veterinário ficará pendente até aprovação de um Vet Administrador.'
            : 'Solicitação de credenciamento registrada com sucesso! Aguarde a aprovação de um Veterinário Administrador.'
        );
        setMode('login');
        setPassword('');
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.message || 'Falha no acesso veterinário.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetInstitutionalEmail = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (profileType !== 'vet' || !vetEmail.includes('@') || !supabase) {
      setShowForgotHelp((prev) => !prev);
      return;
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(vetEmail.trim(), {
        redirectTo: window.location.origin
      });
      if (error) throw error;
      setInfoMsg('Enviamos instruções de redefinição de senha para o seu e-mail profissional.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível enviar o e-mail de recuperação.');
    }
  };

  const isSubmitDisabled =
    loading ||
    !password ||
    (profileType === 'citizen'
      ? !cpfInput || (isCpfComplete && !isCpfValid)
      : !vetEmail || (mode === 'register' && (!nome.trim() || !crmv.trim())));

  return (
    <div className="w-full bg-white text-slate-900 rounded-2xl shadow-xl overflow-hidden border border-slate-200 flex flex-col">
      {/* Cabeçalho Institucional */}
      <div
        className={`flex items-center justify-between px-5 sm:px-6 py-4 text-white shrink-0 transition-colors ${
          profileType === 'vet' ? 'bg-[#0B4F8A]' : 'bg-[#0D6838]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/logo.png"
            alt="ItaPet"
            className="h-10 w-10 rounded-xl bg-white p-1 object-contain shrink-0"
          />
          <div className="min-w-0">
            <h3 className="font-bold text-sm sm:text-base text-white truncate">
              {profileType === 'vet'
                ? mode === 'login'
                  ? 'Acesso Veterinário'
                  : 'Credenciamento Veterinário'
                : mode === 'login'
                ? 'Acesso do Cidadão / Tutor'
                : 'Cadastro de Tutor (CPF)'}
            </h3>
            <p className="text-xs text-white/85 truncate">
              Itaiópolis • Prefeitura, ONGs e Clínicas
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar login"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Seletor Principal de Perfil (Cidadão vs Veterinário) */}
      <div className="p-3 sm:px-6 sm:pt-5 sm:pb-3 bg-slate-50 border-b border-slate-200 space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectProfile('citizen')}
            className={`min-h-[52px] p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
              profileType === 'citizen'
                ? 'bg-emerald-50 border-[#0D6838] ring-1 ring-[#0D6838] text-[#0D6838]'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                profileType === 'citizen' ? 'bg-[#0D6838] text-white' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold leading-tight truncate">Sou Cidadão</p>
              <p className="text-xs opacity-80 truncate">Acesso por CPF</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectProfile('vet')}
            className={`min-h-[52px] p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
              profileType === 'vet'
                ? 'bg-sky-50 border-[#0B4F8A] ring-1 ring-[#0B4F8A] text-[#0B4F8A]'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                profileType === 'vet' ? 'bg-[#0B4F8A] text-white' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Stethoscope className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold leading-tight truncate">Sou Veterinário</p>
              <p className="text-xs opacity-80 truncate">Prefeitura / ONG / Clínicas</p>
            </div>
          </button>
        </div>

        {/* Sub-abas Entrar vs Cadastrar */}
        <div className="flex p-1 bg-slate-200/70 rounded-xl text-xs sm:text-sm font-semibold gap-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg('');
              setInfoMsg('');
            }}
            className={`flex-1 min-h-[44px] py-2 rounded-lg transition-colors ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {profileType === 'vet' ? 'Já sou credenciado' : 'Já tenho conta'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
              setInfoMsg('');
              setShowForgotHelp(false);
            }}
            className={`flex-1 min-h-[44px] py-2 rounded-lg transition-colors ${
              mode === 'register' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {profileType === 'vet' ? 'Pedir Acesso Vet' : 'Primeira vez (Criar)'}
          </button>
        </div>
      </div>

      {/* Formulário */}
      <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm font-semibold space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            {profileType === 'citizen' && mode === 'login' && (
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-rose-300 text-[#0D6838] font-bold text-xs hover:bg-emerald-50 transition-colors"
              >
                É sua primeira vez aqui? Criar senha com este CPF agora
              </button>
            )}
          </div>
        )}

        {infoMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold flex items-start gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[#0D6838] mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {profileType === 'vet' && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                Vínculo de Atuação Veterinária
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'prefeitura' as const, label: 'Prefeitura', Icon: Landmark },
                  { id: 'ong' as const, label: 'ONG', Icon: Heart },
                  { id: 'terceirizado' as const, label: 'Terceirizado', Icon: Building2 }
                ].map(({ id, label, Icon }) => {
                  const active = vetVinculo === id;
                  return (
                    <button
                      type="button"
                      key={id}
                      onClick={() => handleSelectVinculo(id)}
                      className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 transition-colors ${
                        active
                          ? 'bg-sky-50 border-[#0B4F8A] text-[#0B4F8A] font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {profileType === 'citizen' ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Seu CPF *
                </label>
                {isCpfComplete && (
                  <span className={`text-xs font-bold ${isCpfValid ? 'text-[#0D6838]' : 'text-rose-600'}`}>
                    {isCpfValid ? 'CPF Válido' : 'CPF Inválido'}
                  </span>
                )}
              </div>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="000.000.000-00"
                value={cpfInput}
                onChange={(e) => {
                  setCpfInput(formatCPF(e.target.value));
                  if (errorMsg) setErrorMsg('');
                }}
                className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border text-base text-slate-900 placeholder-slate-400 font-mono font-semibold outline-none focus:bg-white transition-all ${
                  isCpfComplete
                    ? isCpfValid
                      ? 'border-emerald-500'
                      : 'border-rose-400'
                    : 'border-slate-300 focus:border-[#0D6838]'
                }`}
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                E-mail Profissional / Institucional *
              </label>
              <input
                type="email"
                required
                placeholder="veterinario@clinica.com.br"
                value={vetEmail}
                onChange={(e) => {
                  setVetEmail(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-base text-slate-900 placeholder-slate-400 font-semibold outline-none focus:bg-white focus:border-[#0B4F8A]"
              />
            </div>
          )}

          {mode === 'register' && profileType === 'citizen' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  Seu Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Maria Aparecida"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0D6838] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    WhatsApp (Opcional)
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    placeholder="(47) 99999-9999"
                    value={telefone}
                    onChange={(e) => setTelefone(formatPhoneInput(e.target.value))}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0D6838] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    Bairro
                  </label>
                  <select
                    value={bairro}
                    onChange={(e) => setBairro(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold text-slate-900 focus:bg-white focus:border-[#0D6838] outline-none"
                  >
                    {BAIRROS_ITAIOPOLIS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {mode === 'register' && profileType === 'vet' && (
            <>
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 leading-relaxed">
                Veterinários da Prefeitura, ONGs e terceirizados enviam CRMV e vínculo para aprovação prévia de um Administrador Municipal.
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  Nome do Médico Veterinário *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Dr(a). Nome Completo"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold text-slate-900 focus:bg-white focus:border-[#0B4F8A] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    CRMV / UF *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="CRMV-SC 12345"
                    value={crmv}
                    onChange={(e) => setCrmv(e.target.value)}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-base font-mono font-semibold text-slate-900 focus:bg-white focus:border-[#0B4F8A] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    WhatsApp Profissional
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    placeholder="(47) 99999-9999"
                    value={telefone}
                    onChange={(e) => setTelefone(formatPhoneInput(e.target.value))}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold text-slate-900 focus:bg-white focus:border-[#0B4F8A] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  Instituição / ONG / Clínica Conveniada *
                </label>
                <input
                  type="text"
                  required
                  value={vetOrganizacao}
                  onChange={(e) => setVetOrganizacao(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold text-slate-900 focus:bg-white focus:border-[#0B4F8A] outline-none"
                />
              </div>
            </>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                {mode === 'register' ? 'Crie uma Senha * (mín. 6 dígitos)' : 'Senha *'}
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => void handleResetInstitutionalEmail()}
                  className="min-h-[44px] px-2 text-xs font-semibold text-[#0B4F8A] hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Esqueci minha senha</span>
                </button>
              )}
            </div>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Mínimo 6 letras ou números"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-3.5 pr-12 py-2.5 min-h-[44px] rounded-xl bg-slate-50 border border-slate-300 text-base font-semibold text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0D6838] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-1 min-h-[44px] min-w-[44px] rounded-lg text-slate-500 hover:text-slate-800 flex items-center justify-center"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {showForgotHelp && mode === 'login' && (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-slate-700 leading-relaxed">
              {profileType === 'citizen'
                ? 'Tutores cadastrados com CPF devem solicitar a redefinição de senha diretamente com a Secretaria de Agricultura e Meio Ambiente pelo telefone (47) 3652-2211.'
                : 'Preencha seu e-mail profissional acima e clique novamente em "Esqueci minha senha" para receber o link de redefinição.'}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitDisabled}
            className={`w-full py-3 min-h-[46px] rounded-xl font-bold text-sm text-white shadow-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-2 ${
              profileType === 'vet' ? 'bg-[#0B4F8A] hover:bg-[#083D6C]' : 'bg-[#0D6838] hover:bg-[#084725]'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>
              {loading
                ? 'Verificando...'
                : mode === 'login'
                ? profileType === 'vet'
                  ? 'Entrar no Painel Veterinário'
                  : 'Entrar no ItaPet'
                : profileType === 'vet'
                ? 'Enviar Solicitação Vet'
                : 'Concluir Cadastro'}
            </span>
          </button>
        </form>

        {canUseDemo && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-700">
                {isSupabaseConfigured()
                  ? 'Modo Demonstração (1 clique):'
                  : 'Testar sem senha (Prévia Local):'}
              </p>
              {profileType === 'vet' && (
                <span className="text-xs font-semibold text-[#0B4F8A]">
                  Vínculo selecionado: {vetVinculo === 'prefeitura' ? 'Prefeitura' : vetVinculo === 'ong' ? 'ONG' : 'Terceirizado'}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  loginAsDemo('citizen');
                  onSuccess('citizen');
                  onClose?.();
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 transition-colors"
              >
                Prévia Tutor
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosenVinculo = profileType === 'vet' ? vetVinculo : 'prefeitura';
                  loginAsDemo('admin', chosenVinculo);
                  onSuccess('admin');
                  onClose?.();
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold bg-[#0B4F8A] text-white hover:bg-[#083D6C] transition-colors flex items-center justify-center gap-1.5"
              >
                <Stethoscope className="w-4 h-4" />
                <span>Prévia Vet</span>
              </button>
            </div>
          </div>
        )}

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0D6838] shrink-0 mt-0.5" />
          <span>
            Dados protegidos conforme a LGPD. Solicitações de veterinários (Prefeitura, ONG ou Terceirizado) exigem aprovação do Administrador Municipal.
          </span>
        </div>
      </div>
    </div>
  );
};
