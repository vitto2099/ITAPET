# Documentação Técnica — ItaPet (Web App / PWA + Supabase)

Este documento detalha a estrutura do projeto, o modelo de dados no PostgreSQL (Supabase), as políticas de segurança LGPD (RLS/RPC), o fluxo de mídias no Storage e a configuração PWA para acesso via computador e celular.

---

## 📂 1. Estrutura de Diretórios

```text
ITAPET/
├── docs/
│   └── DESIGN_SPECIFICATION.md     # Diretrizes visuais, contraste WCAG e mobile-first
├── public/
│   ├── brasao_itaiopolis.png       # Brasão Oficial do Município
│   ├── logo.png                    # Logo ItaPet
│   ├── pwa-192x192.png             # Ícone PWA 192x192
│   ├── pwa-512x512.png             # Ícone PWA 512x512 (any + maskable)
│   ├── apple-touch-icon.png        # Ícone iOS Safari (180x180)
│   ├── _redirects                  # Fallback SPA para hospedagem estática
│   └── data/registros_historicos.json # Base consolidada de 1.363 registros do mutirão
├── scripts/
│   ├── seed_supabase.mjs           # Carga ETL dos 1.363 registros para o Supabase
│   ├── test_qa_suite.js            # Suíte automatizada de QA e integridade
│   └── ...                         # Scripts Python/JS de higienização de CSV/PDFs
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql  # Tabelas, triggers, RLS, RPCs LGPD e buckets Storage
├── src/
│   ├── components/
│   │   ├── common/ActionInputModal.tsx
│   │   ├── vet/MuralModerationPanel.tsx  # Moderação de avisos do Mural de Perdidos (Vet ADM)
│   │   ├── vet/PetAdminEditModal.tsx     # Edição/homologação rápida na Mesa Vet
│   │   ├── vet/VaccineEntryModal.tsx     # Lançamento de vacinas com comprovante
│   │   ├── vet/VetTeamApprovalPanel.tsx  # Aprovação de Vets (Prefeitura/ONG/Terceirizado)
│   │   ├── AdminDashboard.tsx      # Mesa Veterinária (animais, castrações, mural e equipe)
│   │   ├── AdoptionGallery.tsx     # Feira de Adoção pública (/adocao)
│   │   ├── AnimalExplorer.tsx      # Base Geral restrita à equipe Vet (/base-geral)
│   │   ├── AuthFormPanel.tsx       # Formulário unificado Dual Login (Cidadão CPF / Veterinário)
│   │   ├── AuthModal.tsx           # Modal de autenticação e solicitação de credenciamento Vet
│   │   ├── BarcodeScannerModal.tsx # Leitor câmera (BarcodeDetector + @zxing/browser)
│   │   ├── CastrationRequestModal.tsx
│   │   ├── CitizenDashboard.tsx    # Área do Tutor (/meus-pets)
│   │   ├── ExecutiveDashboardModal.tsx
│   │   ├── LandingPage.tsx         # Portal Bento inicial e consulta rápida LGPD (/)
│   │   ├── MissingMuralPage.tsx    # Mural moderado de perdidos & cruzamento por foto (/perdidos)
│   │   ├── Navbar.tsx              # Cabeçalho Dual Branding + botão Instalar App
│   │   ├── PetCardModal.tsx        # Carteira Digital, QR Code e PDF
│   │   ├── PetCategoryBadge.tsx
│   │   ├── PetRegistrationWizard.tsx # Cadastro e edição/retificação (/cadastrar-pet, /editar-pet)
│   │   └── PublicSearchModal.tsx
│   ├── constants/
│   │   ├── bairros.ts
│   │   └── designTokens.ts
│   ├── contexts/
│   │   ├── AuthContext.tsx         # Sessão Supabase Auth + perfil + solicitação Vet ONG/Terceirizado
│   │   └── ToastContext.tsx        # Notificações não-bloqueantes (sem alert/prompt)
│   ├── hooks/
│   │   └── usePwaInstall.ts        # Prompt de instalação PWA Android/iOS
│   ├── services/
│   │   ├── supabaseClient.ts
│   │   ├── castrationService.ts    # Fila de castrações com prioridade CadÚnico/NIS
│   │   ├── muralService.ts         # Avisos do Mural moderado + pool visual LGPD
│   │   ├── petService.ts           # Consultas paginadas, RPCs LGPD e CRUD de animais/vacinas
│   │   └── storageService.ts       # Upload comprimido para buckets Supabase Storage
│   ├── types/index.ts
│   ├── utils/
│   │   ├── cpfValidator.ts         # Validação Módulo 11 Receita Federal
│   │   ├── imageCompression.ts     # Redimensionamento e conversão WebP/JPEG via Canvas
│   │   ├── imageMatcher.ts         # Assinatura perceptual (dHash + aHash + histograma) client-side
│   │   ├── masks.ts                # Máscaras de entrada CPF, telefone e peso
│   │   ├── pdfExport.ts            # Importação dinâmica de html2canvas + jsPDF
│   │   ├── petCategory.ts
│   │   └── petEmoji.ts
│   ├── App.tsx                     # BrowserRouter, rotas protegidas e barra mobile fixa
│   ├── index.css
│   └── main.tsx
├── index.html                      # Viewport mobile + meta tags PWA
└── vite.config.ts                  # Build + VitePWA (Workbox)
```

---

## 💾 2. Banco de Dados Supabase (PostgreSQL)

Definido em [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql):

- **`public.profiles`**: estende `auth.users` com `nome`, `cpf_clean`, `cpf_formatado`, `telefone`, `bairro`, `crmv`, `vet_vinculo` (`'prefeitura' | 'ong' | 'terceirizado'`), `vet_organizacao`, `vet_status` (`'nenhum' | 'pendente' | 'aprovado' | 'rejeitado'`) e `role` (`'citizen'` | `'admin'`). O trigger `guard_profile_role_and_pet_fields()` impede auto-promoção pelo frontend.
- **`public.pets`**: unifica os **1.363 registros históricos** (`hist_0001`..`hist_1363`) e os novos cadastros online (`pet_<uuid>`), incluindo `foto_assinatura` (jsonb), `disponivel_adocao`, `alerta_duplicidade_microchip` e `motivo_rejeicao`.
- **`public.pet_vaccines`**: histórico normalizado de vacinas e procedimentos (`lote`, `validade`, `observacao`, `foto_comprovante_url`, `veterinario_id`, `crmv`).
- **`public.castration_requests`**: chave primária usando o próprio ticket `CAST-XXXX`, com índice ordenado por `prioridade_cadunico desc, criado_em desc`.
- **`public.missing_pet_notices`**: avisos comunitários de animais perdidos ou encontrados com `status_aprovacao` (`'pendente' | 'aprovado' | 'rejeitado' | 'resolvido'`), foto e assinatura perceptual `foto_assinatura`, exibidos ao público somente após aprovação por um Veterinário ADM.

---

## 🔒 3. Segurança, RBAC e Privacidade LGPD

1. **Tabelas privadas por padrão (RLS):** apenas o tutor dono (`tutor_id = auth.uid()`) ou o médico veterinário (`public.is_admin()`) acessam diretamente as linhas da tabela `pets`; não há listagem pública de animais de cidadãos terceiros nem na Home nem no cruzamento visual.
2. **Consultas Públicas via RPC (`SECURITY DEFINER`):**
   - `public_lookup_pet(termo)`: busca estrita por número exato de microchip, ID do animal ou CPF completo (apenas pelo próprio usuário autenticado / Vet ADM) e retorna os dados da carteirinha com `nome_tutor` mascarado (`mask_tutor_name`), sem expor `cpf_tutor` ou `telefone_tutor`.
   - `public_municipal_stats()`: retorna apenas totais agregados para o painel executivo sem transferir a base inteira para o cliente.
   - `public_adoption_pets()` e `public_image_search_pool()`: retornam apenas vitrine mascarada de animais marcados em adoção responsável (`disponivel_adocao = true`), protegendo a privacidade de pets domésticos comuns.
   - `admin_decide_vet_request(target_user_id, approve)`: aprova ou recusa solicitações de acesso veterinário (Prefeitura, ONG ou Clínica Terceirizada) na aba **Equipe & ONGs**.
3. **Vacinas e Moderação restritas:** políticas de `pet_vaccines` e do bucket `vaccine-proofs` permitem escrita **exclusivamente** para usuários com `role = 'admin'`, assim como a aprovação/recusa em `missing_pet_notices`.

---

## 📱 4. Web App Mobile-First e PWA

- **Rotas reais (`BrowserRouter`):** `/`, `/entrar`, `/perdidos`, `/adocao`, `/meus-pets`, `/cadastrar-pet`, `/editar-pet`, `/painel-vet`, `/base-geral` (restrita a Vet ADM), `/consulta/:codigo` e fallback `/?consulta=...`. Garante funcionamento nativo do botão "Voltar" no celular.
- **PWA (`vite-plugin-pwa`):** gera `manifest.webmanifest` e Service Worker (`sw.js`) com cache de casca da aplicação e fontes, além de compressão automática de imagens no navegador (`imageCompression.ts`) antes do upload no Supabase Storage.
