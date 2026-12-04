import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import {
  PawPrint,
  LogOut,
  Search,
  Stethoscope,
  Syringe,
  TrendingUp,
  Heart,
  Download,
  Home,
  Megaphone
} from 'lucide-react';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenPublicSearch: () => void;
  onOpenCastration: () => void;
  onOpenAuthModal: (mode: 'login' | 'register') => void;
  onOpenExecutiveStats?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPath,
  onNavigate,
  onOpenPublicSearch,
  onOpenCastration,
  onOpenAuthModal,
  onOpenExecutiveStats
}) => {
  const { user, userData, role, logout } = useAuth();
  const { canInstallAndroid, promptInstall } = usePwaInstall();

  const navBtnClass = (active: boolean) =>
    `min-h-[44px] px-2 xl:px-2.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 shrink-0 ${
      active
        ? 'bg-emerald-50 text-[#0D6838] border border-emerald-200 font-bold'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
    }`;

  return (
    <header className="sticky top-0 z-40 shadow-xs">
      {/* Faixa Institucional Municipal (Dual Branding Separado e Limpo) */}
      <div className="bg-[#084725] text-emerald-50 border-b border-emerald-950/30">
        <div className="max-w-[1380px] mx-auto px-3 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-bold tracking-wide truncate">
            <img
              src="/brasao_itaiopolis.png"
              alt="Brasão de Itaiópolis - SC"
              className="h-5 w-auto object-contain bg-white rounded p-0.5 shrink-0"
            />
            <span className="truncate">PREFEITURA DE ITAIÓPOLIS - SC</span>
          </div>
          <span className="hidden sm:inline text-emerald-200/90 font-medium whitespace-nowrap">
            Secretaria de Agricultura e Meio Ambiente
          </span>
        </div>
      </div>

      {/* Navbar Principal do Serviço ItaPet */}
      <div className="bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-[1380px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 xl:gap-3">
          {/* Marca ItaPet */}
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="min-h-[44px] py-1 flex items-center gap-2.5 text-left shrink-0 group"
            title="ItaPet - Sistema Municipal de Identificação Animal"
          >
            <img
              src="/logo.png"
              alt="Logo ItaPet"
              className="w-9 h-9 sm:w-10 sm:h-10 object-contain group-hover:scale-105 transition-transform shrink-0"
            />
            <div className="leading-none">
              <div className="flex items-center gap-2">
                <span className="font-black text-xl tracking-tight text-[#0B4F8A]">ItaPet</span>
                <span className="hidden 2xl:inline-flex text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-[#0D6838] border border-emerald-200 whitespace-nowrap">
                  SinPatinhas
                </span>
              </div>
              <p className="hidden sm:block text-xs text-slate-500 font-medium mt-0.5 whitespace-nowrap">
                Identificação Animal
              </p>
            </div>
          </button>

          {/* Navegação Desktop (sem quebra de linha ou colisão) */}
          <nav aria-label="Navegação principal" className="hidden lg:flex items-center gap-1 shrink-0">
            <button type="button" onClick={() => onNavigate('/')} className={navBtnClass(currentPath === '/')}>
              <Home className="w-4 h-4 text-[#0D6838]" />
              <span>Início</span>
            </button>

            {role === 'admin' ? (
              <button
                type="button"
                onClick={() => onNavigate('/base-geral')}
                className={navBtnClass(currentPath === '/base-geral')}
              >
                <Search className="w-4 h-4 text-[#0B4F8A]" />
                <span>Base Geral</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenPublicSearch}
                className={navBtnClass(false)}
              >
                <Search className="w-4 h-4 text-[#0B4F8A]" />
                <span>Consultar Chip</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/perdidos')}
              className={navBtnClass(currentPath === '/perdidos')}
            >
              <Megaphone className="w-4 h-4 text-rose-600" />
              <span>Perdidos</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/adocao')}
              className={navBtnClass(currentPath === '/adocao')}
            >
              <Heart className="w-4 h-4 text-rose-600" />
              <span>Adoção</span>
            </button>

            <button type="button" onClick={onOpenCastration} className={navBtnClass(false)}>
              <Syringe className="w-4 h-4 text-rose-600" />
              <span>Castração</span>
            </button>

            <button
              type="button"
              onClick={() => (user ? onNavigate('/meus-pets') : onOpenAuthModal('login'))}
              className={navBtnClass(currentPath === '/meus-pets')}
            >
              <PawPrint className="w-4 h-4 text-amber-600" />
              <span>Meus Pets</span>
            </button>

            {role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('/painel-vet')}
                className={navBtnClass(currentPath === '/painel-vet')}
              >
                <Stethoscope className="w-4 h-4 text-[#0D6838]" />
                <span>Mesa Vet</span>
              </button>
            )}

            {onOpenExecutiveStats && (
              <button type="button" onClick={onOpenExecutiveStats} className={navBtnClass(false)}>
                <TrendingUp className="w-4 h-4 text-[#0D6838]" />
                <span>Indicadores</span>
              </button>
            )}
          </nav>

          {/* Ações à Direita */}
          <div className="flex items-center gap-2 shrink-0">
            {canInstallAndroid && (
              <button
                type="button"
                onClick={() => void promptInstall()}
                className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold text-[#0D6838] bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Instalar App</span>
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden xl:block text-right">
                  <p className="text-xs font-bold text-slate-900 leading-tight max-w-[140px] truncate">
                    {userData?.nome || user.email?.split('@')[0]}
                  </p>
                  <p className="text-xs text-[#0D6838] font-semibold">
                    {role === 'admin'
                      ? userData?.vetVinculo === 'ong'
                        ? 'Vet • ONG'
                        : userData?.vetVinculo === 'terceirizado'
                        ? 'Vet • Terceirizado'
                        : 'Vet • Prefeitura'
                      : 'Tutor'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void logout()}
                  title="Sair da conta"
                  aria-label="Sair da conta"
                  className="min-h-[44px] px-3 py-2 text-slate-600 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 sm:border-transparent rounded-xl transition-colors flex items-center justify-center gap-1.5 text-xs font-bold whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sair</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAuthModal('login')}
                  className="min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 sm:bg-transparent hover:bg-slate-100 rounded-xl transition-colors whitespace-nowrap"
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuthModal('register')}
                  className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-bold text-white bg-[#0D6838] hover:bg-[#084725] rounded-xl shadow-xs transition-colors whitespace-nowrap"
                >
                  <span className="sm:hidden">Cadastrar</span>
                  <span className="hidden sm:inline">Cadastrar Pet</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
