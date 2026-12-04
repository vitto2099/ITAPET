# ItaPet 🐾 — Portal Web & PWA de Gestão Animal (Itaiópolis - SC)

O **ItaPet** é a plataforma web oficial da Prefeitura Municipal de **Itaiópolis - SC** (Secretaria de Agricultura e Meio Ambiente) para identificação animal, carteira digital com QR Code, registro de vacinas, controle de microchips, mutirão de castração e feira de adoção responsável.

O sistema funciona **100% como Web App (Desktop e Celular)**, com suporte **PWA instalável** na tela inicial do Android e iOS sem necessidade de publicar nas lojas de aplicativos.

---

## ✨ Principais Recursos

### 👨‍👩‍👧 Para o Munícipe (Tutor)
- **Acesso Web e Celular (PWA):** funciona no navegador do computador ou instalado na tela inicial do celular.
- **Cadastro & Edição do Pet:** envio de até 4 fotos comprimidas automaticamente para envio rápido, além de campo opcional para microchip e foto da carteira antiga.
- **Carteira Digital (Passaporte ItaPet):** documento oficial com **QR Code em tempo real**, exportação em PDF e compartilhamento direto no WhatsApp.
- **Vincular Pet Histórico:** busca nos **1.363 animais** dos mutirões anteriores para vincular à conta do tutor.
- **Solicitação de Castração:** formulário gratuito com geração de senha (`CAST-XXXX`) e prioridade para CadÚnico/NIS.

### 🩺 Para o Médico Veterinário (Prefeitura, ONG e Clínica Terceirizada)
- **Login & Credenciamento (`/entrar`):** seleção explícita entre acesso de Cidadão (CPF) ou Veterinário com vínculo institucional (`Prefeitura`, `ONG Parceira` ou `Clínica Terceirizada`) + aprovação por Vet ADM na aba **Equipe & ONGs**.
- **Mesa Veterinária Responsiva:** cards otimizados no celular (em campo) e tabela completa no computador.
- **Moderação do Mural de Perdidos:** fila dedicada para aprovar, recusar (com motivo) ou encerrar avisos comunitários antes da exibição pública.
- **Homologação & Implante de Microchip:** aprovação, solicitação de retificação com motivo, leitura de código de barras/QR por câmera ou leitor USB e atualização de microchip.
- **Lançamento de Vacinas com Foto:** registro exclusivo por veterinários com lote, validade, CRMV e foto do rótulo/comprovante.
- **Triagem CadÚnico & Exportação CSV:** ordenação prioritária, agendamento com data/hora e exportação em CSV.

### 🔍 Para a Comunidade (Mural & LGPD)
- **Mural de Perdidos & Cruzamento de Imagens (`/perdidos`):** painel de status em tempo real com avisos aprovados por veterinários ADM e comparação visual de fotos no navegador (`dHash` + `aHash` + histograma de cores) contra avisos aprovados e animais em adoção.
- **Consulta Pública de Microchip / QR Code (LGPD Estrita):** busca apenas por chip/código exato com mascaramento de dados do tutor, sem vitrine aberta de pets de terceiros.
- **Feira de Adoção (`/adocao`):** galeria de animais marcados pela equipe municipal como disponíveis para adoção responsável.

---

## 🛠️ Stack Tecnológica

- **Frontend Web / PWA:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, `vite-plugin-pwa`, Lucide React, QRCode, `@zxing/browser`, jsPDF + html2canvas (lazy).
- **Backend as a Service:** [Supabase](https://supabase.com/)
  - **PostgreSQL + RLS + RPCs:** controle de acesso por perfil (`citizen` / `admin`) e proteção LGPD no servidor.
  - **Supabase Auth:** autenticação de cidadãos via CPF + senha e veterinários via e-mail institucional.
  - **Supabase Storage:** buckets `pet-photos`, `vaccine-proofs` e `avatars`.

---

## 🚀 Como Configurar e Executar

### 1. Instalar dependências e rodar em Prévia Local
```bash
npm install
npm run dev
```
> Mesmo antes de configurar o Supabase, o sistema abre em **Modo Prévia Local** com a base histórica de 1.363 animais para testes de interface.

### 2. Conectar ao Supabase
1. Crie um projeto gratuito em [supabase.com](https://supabase.com/dashboard).
2. No painel do Supabase, acesse **SQL Editor** e execute o arquivo [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).
3. Em **Authentication → Providers → Email**, **desative "Confirm email"** (necessário para o login imediato dos cidadãos via CPF + senha).
4. Copie o arquivo de exemplo de ambiente:
   ```bash
   cp .env.example .env.local
   ```
   Preencha `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`.
5. Envie os **1.363 registros históricos** para o PostgreSQL:
   ```bash
   # Simular validação
   npm run seed:supabase -- --dry-run

   # Gravar no Supabase
   npm run seed:supabase -- --live
   ```
6. Para criar o primeiro usuário **Veterinário (`admin`)**:
   - Cadastre um usuário em **Authentication → Users** (com e-mail institucional e senha).
   - No **SQL Editor**, promova o perfil dele para `admin`:
     ```sql
     update public.profiles
     set role = 'admin',
         vet_status = 'aprovado',
         vet_vinculo = 'prefeitura',
         crmv = 'CRMV-SC 0000'
     where email = 'vet@itaiopolis.sc.gov.br';
     ```

---

## 🧪 Scripts Disponíveis

- `npm run dev` — inicia o servidor de desenvolvimento Vite.
- `npm run build` — valida TypeScript (`tsc -b`) e gera build de produção + Service Worker PWA em `dist/`.
- `npm run typecheck` — verificação de tipos TypeScript sem gerar arquivos.
- `npm run lint` — executa o linter (`oxlint`).
- `npm run test:qa` — executa a suíte de verificação automatizada (`scripts/test_qa_suite.js`).
- `npm run seed:supabase` — script ETL para popular os 1.363 registros no Supabase.

---

*Desenvolvido para a Secretaria de Agricultura e Meio Ambiente de Itaiópolis - SC.*
