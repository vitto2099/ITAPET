import React, { useState, useEffect, Suspense, lazy } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
  useParams
} from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { Navbar } from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { searchPetByMicrochip } from './services/petService';
import { isSupabaseConfigured } from './services/supabaseClient';
import { PetRegistration, UserRole } from './types';
import {
  PawPrint,
  MapPin,
  Phone,
  Home,
  Search,
  Syringe,
  Stethoscope,
  Loader2,
  Heart,
  Info,
  Megaphone
} from 'lucide-react';
import { ItaiopolisCoatOfArms } from './components/ItaiopolisCoatOfArms';

const CitizenDashboard = lazy(() =>
  import('./components/CitizenDashboard').then((m) => ({ default: m.CitizenDashboard }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const PetRegistrationWizard = lazy(() =>
  import('./components/PetRegistrationWizard').then((m) => ({ default: m.PetRegistrationWizard }))
);
const AnimalExplorer = lazy(() =>
  import('./components/AnimalExplorer').then((m) => ({ default: m.AnimalExplorer }))
);
const AdoptionGallery = lazy(() =>
  import('./components/AdoptionGallery').then((m) => ({ default: m.AdoptionGallery }))
);
const MissingMuralPage = lazy(() =>
  import('./components/MissingMuralPage').then((m) => ({ default: m.MissingMuralPage }))
);
const AuthFormPanel = lazy(() =>
  import('./components/AuthFormPanel').then((m) => ({ default: m.AuthFormPanel }))
);
const PetCardModal = lazy(() =>
  import('./components/PetCardModal').then((m) => ({ default: m.PetCardModal }))
);
const PublicSearchModal = lazy(() =>
  import('./components/PublicSearchModal').then((m) => ({ default: m.PublicSearchModal }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const CastrationRequestModal = lazy(() =>
  import('./components/CastrationRequestModal').then((m) => ({ default: m.CastrationRequestModal }))
);
const ExecutiveDashboardModal = lazy(() =>
  import('./components/ExecutiveDashboardModal').then((m) => ({ default: m.ExecutiveDashboardModal }))
);

const CURRENT_YEAR = new Date().getFullYear();

function ComponentFallback() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[300px] p-8 text-emerald-800">
      <Loader2 className="w-8 h-8 animate-spin text-[#0D6838] mb-3" />
      <p className="text-xs font-bold text-stone-600 tracking-wide uppercase">
        Carregando módulo ItaPet...
      </p>
    </div>
  );
}

function ConsultaDeepLink({
  onResolved,
  onNotFound
}: {
  onResolved: (pet: PetRegistration) => void;
  onNotFound: () => void;
}) {
  const { codigo } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (!codigo) {
      navigate('/', { replace: true });
      return;
    }
    searchPetByMicrochip(codigo)
      .then((pet) => {
        if (pet) onResolved(pet);
        else onNotFound();
      })
      .finally(() => navigate('/', { replace: true }));
  }, [codigo, navigate, onResolved, onNotFound]);

  return <ComponentFallback />;
}

function AppContent() {
  const { user, role, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [editingPet, setEditingPet] = useState<PetRegistration | null>(null);
  const [cardModalPet, setCardModalPet] = useState<PetRegistration | null>(null);
  const [isPublicSearchOpen, setIsPublicSearchOpen] = useState(false);
  const [isCastrationModalOpen, setIsCastrationModalOpen] = useState(false);
  const [isExecutiveStatsOpen, setIsExecutiveStatsOpen] = useState(false);
  const [showSetupNotice, setShowSetupNotice] = useState(!isSupabaseConfigured());
  const [authModal, setAuthModal] = useState<{
    isOpen: boolean;
    mode: 'login' | 'register';
    profileType?: 'citizen' | 'vet';
    redirectPath?: string;
  }>({
    isOpen: false,
    mode: 'login',
    profileType: 'citizen'
  });

  // Checar ?consulta=... na URL (QR Code das coleiras / links compartilhados)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const chipParam = params.get('consulta');
    if (chipParam) {
      searchPetByMicrochip(chipParam).then((pet) => {
        if (pet) {
          setCardModalPet(pet);
        } else {
          showToast('Nenhum animal encontrado para este QR Code.', 'info');
          setIsPublicSearchOpen(true);
        }
      });
    }
  }, [location.search, showToast]);

  const handleSearchDirectly = async (chip: string) => {
    try {
      const pet = await searchPetByMicrochip(chip);
      if (pet) {
        setCardModalPet(pet);
      } else {
        showToast('Registro não encontrado. Confira o número ou busque pelo CPF.', 'info');
        setIsPublicSearchOpen(true);
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao buscar registro.', 'error');
    }
  };

  const handleAuthSuccess = (loggedRole: UserRole) => {
    if (authModal.redirectPath) {
      navigate(authModal.redirectPath);
      return;
    }
    navigate(loggedRole === 'admin' ? '/painel-vet' : '/meus-pets');
  };

  const handleCastrationSuccess = (ticket: string) => {
    showToast(
      `Solicitação enviada! Senha de agendamento: ${ticket}. Acompanhe na área "Meus Pets" ou aguarde contato via WhatsApp.`,
      'success',
      6500
    );
  };

  const isPublicPetCard =
    Boolean(cardModalPet) &&
    role !== 'admin' &&
    (!user || cardModalPet?.userId !== user.uid);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-800 selection:bg-[#F9C72C] selection:text-slate-900 font-sans">
      {showSetupNotice && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-950 px-4 py-1 text-xs font-medium flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 max-w-7xl mx-auto">
            <Info className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>Modo Prévia Local:</strong> configure <code>.env.local</code> com seu projeto Supabase para sincronizar dados entre Web e Celular.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowSetupNotice(false)}
            className="min-h-[44px] px-3 py-2 rounded-lg font-semibold text-amber-900 hover:bg-amber-100 underline shrink-0"
          >
            Ocultar
          </button>
        </div>
      )}

      <Navbar
        currentPath={location.pathname}
        onNavigate={(path) => navigate(path)}
        onOpenPublicSearch={() => setIsPublicSearchOpen(true)}
        onOpenCastration={() => setIsCastrationModalOpen(true)}
        onOpenAuthModal={(mode) =>
          setAuthModal({ isOpen: true, mode, profileType: 'citizen' })
        }
        onOpenExecutiveStats={() => setIsExecutiveStatsOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 pb-24 lg:pb-14">
        <Suspense fallback={<ComponentFallback />}>
          <Routes>
            <Route
              path="/"
              element={
                <LandingPage
                  onCadastrarPet={() => {
                    setEditingPet(null);
                    if (user) navigate('/cadastrar-pet');
                    else setAuthModal({ isOpen: true, mode: 'register', redirectPath: '/cadastrar-pet' });
                  }}
                  onConsultarMicrochip={() => setIsPublicSearchOpen(true)}
                  onLoginCidadao={() => {
                    if (user) navigate('/meus-pets');
                    else setAuthModal({ isOpen: true, mode: 'login', redirectPath: '/meus-pets' });
                  }}
                  onLoginVeterinario={() => {
                    if (user && role === 'admin') navigate('/painel-vet');
                    else
                      setAuthModal({
                        isOpen: true,
                        mode: 'login',
                        profileType: 'vet',
                        redirectPath: '/painel-vet'
                      });
                  }}
                  onGoToAdoption={() => navigate('/adocao')}
                  onGoToMural={() => navigate('/perdidos')}
                  onOpenCastration={() => setIsCastrationModalOpen(true)}
                  onSearchChipDirectly={(chip) => void handleSearchDirectly(chip)}
                />
              }
            />

            <Route
              path="/perdidos"
              element={
                <MissingMuralPage
                  onOpenPetCard={(pet) => setCardModalPet(pet)}
                  onRequireAuth={(redirectPath) =>
                    setAuthModal({
                      isOpen: true,
                      mode: 'login',
                      profileType: 'citizen',
                      redirectPath: redirectPath || '/perdidos'
                    })
                  }
                />
              }
            />

            <Route
              path="/entrar"
              element={
                <div className="max-w-md mx-auto py-8 sm:py-12">
                  <AuthFormPanel onSuccess={handleAuthSuccess} />
                </div>
              }
            />

            <Route
              path="/adocao"
              element={<AdoptionGallery onOpenPetCard={(pet) => setCardModalPet(pet)} />}
            />

            <Route
              path="/meus-pets"
              element={
                authLoading ? (
                  <ComponentFallback />
                ) : user ? (
                  <CitizenDashboard
                    onCadastrarNovo={() => {
                      setEditingPet(null);
                      navigate('/cadastrar-pet');
                    }}
                    onEditPet={(pet) => {
                      setEditingPet(pet);
                      navigate('/editar-pet');
                    }}
                    onOpenPetCard={(pet) => setCardModalPet(pet)}
                  />
                ) : (
                  <div className="py-12 max-w-md mx-auto text-center space-y-4 bg-white p-8 rounded-3xl border border-slate-200 my-8 shadow-sm">
                    <PawPrint className="w-10 h-10 text-[#0D6838] mx-auto" />
                    <h2 className="text-xl font-bold text-slate-900">Entre para ver seus animais</h2>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Acesse com seu CPF e senha para visualizar carteirinhas, vacinas e agendamentos.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setAuthModal({ isOpen: true, mode: 'login', redirectPath: '/meus-pets' })
                      }
                      className="min-h-[46px] px-6 py-3 rounded-2xl bg-[#0D6838] text-white font-black text-sm"
                    >
                      Entrar com CPF
                    </button>
                  </div>
                )
              }
            />

            <Route
              path="/cadastrar-pet"
              element={
                authLoading ? (
                  <ComponentFallback />
                ) : user ? (
                  <PetRegistrationWizard
                    onSuccess={() => navigate('/meus-pets')}
                    onCancel={() => navigate('/meus-pets')}
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/editar-pet"
              element={
                authLoading ? (
                  <ComponentFallback />
                ) : user && editingPet ? (
                  <PetRegistrationWizard
                    initialPet={editingPet}
                    onSuccess={() => {
                      setEditingPet(null);
                      navigate('/meus-pets');
                    }}
                    onCancel={() => {
                      setEditingPet(null);
                      navigate('/meus-pets');
                    }}
                  />
                ) : (
                  <Navigate to="/meus-pets" replace />
                )
              }
            />

            <Route
              path="/painel-vet"
              element={
                authLoading ? (
                  <ComponentFallback />
                ) : role === 'admin' ? (
                  <AdminDashboard onOpenPetCard={(pet) => setCardModalPet(pet)} />
                ) : (
                  <AnimalExplorer
                    onOpenPetCard={(pet) => setCardModalPet(pet)}
                    onOpenVetLogin={() =>
                      setAuthModal({
                        isOpen: true,
                        mode: 'login',
                        profileType: 'vet',
                        redirectPath: '/painel-vet'
                      })
                    }
                    onGoToCitizen={() =>
                      user
                        ? navigate('/meus-pets')
                        : setAuthModal({
                            isOpen: true,
                            mode: 'login',
                            profileType: 'citizen',
                            redirectPath: '/meus-pets'
                          })
                    }
                  />
                )
              }
            />

            <Route
              path="/base-geral"
              element={
                authLoading ? (
                  <ComponentFallback />
                ) : (
                  <AnimalExplorer
                    onOpenPetCard={(pet) => setCardModalPet(pet)}
                    onOpenVetLogin={() =>
                      setAuthModal({
                        isOpen: true,
                        mode: 'login',
                        profileType: 'vet',
                        redirectPath: '/base-geral'
                      })
                    }
                    onGoToCitizen={() =>
                      user
                        ? navigate('/meus-pets')
                        : setAuthModal({
                            isOpen: true,
                            mode: 'login',
                            profileType: 'citizen',
                            redirectPath: '/meus-pets'
                          })
                    }
                  />
                )
              }
            />

            <Route
              path="/consulta/:codigo"
              element={
                <ConsultaDeepLink
                  onResolved={(pet) => setCardModalPet(pet)}
                  onNotFound={() => setIsPublicSearchOpen(true)}
                />
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      {/* Barra Inferior Mobile Fixa com Safe Area (100% Web App Mobile) */}
      <nav
        aria-label="Navegação Rápida no Celular"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200 px-2 pt-1.5 pb-safe flex items-center justify-around shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
      >
        <button
          type="button"
          onClick={() => navigate('/')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
            location.pathname === '/'
              ? 'text-[#0D6838] bg-emerald-50 border border-emerald-200 font-bold'
              : 'text-slate-600 font-semibold'
          }`}
        >
          <Home className="w-5 h-5 text-[#0D6838]" />
          <span className="text-xs">Início</span>
        </button>

        {role === 'admin' ? (
          <button
            type="button"
            onClick={() => navigate('/base-geral')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
              location.pathname === '/base-geral'
                ? 'text-[#0B4F8A] bg-sky-50 border border-sky-200 font-bold'
                : 'text-slate-600 font-semibold'
            }`}
          >
            <Search className="w-5 h-5 text-[#0B4F8A]" />
            <span className="text-xs">Base Geral</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/perdidos')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
              location.pathname === '/perdidos'
                ? 'text-rose-800 bg-rose-50 border border-rose-200 font-bold'
                : 'text-slate-600 font-semibold'
            }`}
          >
            <Megaphone className="w-5 h-5 text-rose-600" />
            <span className="text-xs">Perdidos</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setIsCastrationModalOpen(true)}
          className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl text-slate-600 font-semibold hover:bg-slate-50"
        >
          <Syringe className="w-5 h-5 text-rose-600" />
          <span className="text-xs">Castração</span>
        </button>

        <button
          type="button"
          onClick={() =>
            user
              ? navigate('/meus-pets')
              : setAuthModal({ isOpen: true, mode: 'login', redirectPath: '/meus-pets' })
          }
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
            location.pathname === '/meus-pets'
              ? 'text-[#0D6838] bg-emerald-50 border border-emerald-200 font-bold'
              : 'text-slate-600 font-semibold'
          }`}
        >
          <PawPrint className="w-5 h-5 text-[#0D6838]" />
          <span className="text-xs">Meus Pets</span>
        </button>

        {role === 'admin' ? (
          <button
            type="button"
            onClick={() => navigate('/painel-vet')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
              location.pathname === '/painel-vet'
                ? 'text-[#0D6838] bg-emerald-50 border border-emerald-200 font-bold'
                : 'text-slate-600 font-semibold'
            }`}
          >
            <Stethoscope className="w-5 h-5 text-[#0D6838]" />
            <span className="text-xs">Mesa Vet</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/adocao')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
              location.pathname === '/adocao'
                ? 'text-rose-800 bg-rose-50 border border-rose-200 font-bold'
                : 'text-slate-600 font-semibold'
            }`}
          >
            <Heart className="w-5 h-5 text-rose-600" />
            <span className="text-xs">Adoção</span>
          </button>
        )}
      </nav>

      {/* Rodapé Oficial */}
      <footer className="mt-auto bg-slate-50 text-slate-600 py-10 border-t border-slate-200 text-xs mb-16 lg:mb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-3 text-slate-900 font-bold text-lg mb-2">
              <ItaiopolisCoatOfArms size={36} />
              <div>
                <span>ItaPet • SinPatinhas</span>
                <p className="text-xs font-semibold text-[#0D6838]">Prefeitura de Itaiópolis - SC</p>
              </div>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Sistema de Identificação e Controle de Zoonoses da Secretaria de Agricultura e Meio Ambiente.
            </p>
          </div>

          <div>
            <p className="text-slate-900 font-bold text-sm mb-2">
              Secretaria de Agricultura e Meio Ambiente
            </p>
            <p className="flex items-center gap-2 text-slate-600 mb-1.5">
              <MapPin className="w-4 h-4 text-[#0D6838] shrink-0" />
              <span>Praça Roberto Ehlke, Centro - Itaiópolis - SC</span>
            </p>
            <p className="flex items-center gap-2 text-slate-600">
              <Phone className="w-4 h-4 text-[#0D6838] shrink-0" />
              <span>(47) 3652-2211 • Atendimento Oficial</span>
            </p>
          </div>

          <div>
            <p className="text-slate-900 font-bold text-sm mb-2">Segurança & Privacidade LGPD</p>
            <p className="text-slate-600 leading-relaxed">
              Dados protegidos conforme a Lei nº 13.709/2018 (LGPD), com acesso restrito por perfil e consultas públicas mascaradas.
            </p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 mt-6 border-t border-slate-200 text-center text-slate-500 text-xs font-medium">
          Prefeitura Municipal de Itaiópolis - SC • © {CURRENT_YEAR} ItaPet Municipal
        </div>
      </footer>

      {/* Modais Globais */}
      <Suspense fallback={null}>
        {cardModalPet && (
          <PetCardModal
            pet={cardModalPet}
            isPublicView={isPublicPetCard}
            onClose={() => setCardModalPet(null)}
          />
        )}

        {isPublicSearchOpen && (
          <PublicSearchModal
            isOpen={isPublicSearchOpen}
            onClose={() => setIsPublicSearchOpen(false)}
            onSelectPet={(pet) => setCardModalPet(pet)}
          />
        )}

        {isCastrationModalOpen && (
          <CastrationRequestModal
            isOpen={isCastrationModalOpen}
            onClose={() => setIsCastrationModalOpen(false)}
            onSuccess={handleCastrationSuccess}
          />
        )}

        {authModal.isOpen && (
          <AuthModal
            isOpen={authModal.isOpen}
            initialMode={authModal.mode}
            initialProfileType={authModal.profileType}
            onClose={() => setAuthModal({ isOpen: false, mode: 'login', profileType: 'citizen' })}
            onSuccess={handleAuthSuccess}
          />
        )}

        {isExecutiveStatsOpen && (
          <ExecutiveDashboardModal
            isOpen={isExecutiveStatsOpen}
            onClose={() => setIsExecutiveStatsOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
