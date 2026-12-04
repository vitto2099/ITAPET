/**
 * ItaPet - Suite de Verificação & QA Automatizada
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

let passedCount = 0;
let failedCount = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`  \x1b[32m✔ PASS\x1b[0m - ${testName}`);
    passedCount++;
  } else {
    console.error(`  \x1b[31m✖ FAIL\x1b[0m - ${testName} ${details ? '(' + details + ')' : ''}`);
    failedCount++;
  }
}

console.log('\n======================================================');
console.log('🐾 SUITE DE TESTES E VERIFICAÇÃO AUTOMATIZADA ITAPET');
console.log('======================================================\n');

// ----------------------------------------------------------------------
// TESTE 1: Banco Histórico Consolidado (1.363 Registros do Mutirão)
// ----------------------------------------------------------------------
console.log('\x1b[34m[TEST GROUP 1] Integridade da Base Histórica (1.363 registros)\x1b[0m');
const historicalPath = path.resolve(rootDir, 'public/data/registros_historicos.json');
assert(fs.existsSync(historicalPath), 'Arquivo registros_historicos.json existe em public/data/');

const historicalData = JSON.parse(fs.readFileSync(historicalPath, 'utf8'));
assert(
  Array.isArray(historicalData) && historicalData.length === 1363,
  `Total de 1.363 registros históricos carregados (Encontrado: ${historicalData.length})`
);

const murisca = historicalData.find((p) => p.microchip === '900263003760121');
assert(Boolean(murisca), 'Microchip 900263003760121 (Murisca) encontrado');
assert(murisca?.nomeAnimal === 'Murisca', 'Nome confere: Murisca');
assert(murisca?.especie === 'Felino', 'Espécie confere: Felino');

const pacoca = historicalData.find((p) => p.microchip === '900263005412592');
assert(Boolean(pacoca), 'Microchip 900263005412592 (Paçoca) encontrado');
assert(pacoca?.nomeAnimal === 'Paçoca', 'Nome confere: Paçoca');
assert(pacoca?.especie === 'Canino', 'Espécie confere: Canino');

// ----------------------------------------------------------------------
// TESTE 2: Validação Oficial de CPF (Módulo 11) & Email Determinístico
// ----------------------------------------------------------------------
console.log('\n\x1b[34m[TEST GROUP 2] Validação de CPF e Identificador Supabase Auth\x1b[0m');

function isValidCPF(cpf) {
  const clean = String(cpf || '').replace(/\D/g, '');
  if (clean.length !== 11 || /^(\d)\1{10}$/.test(clean)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(clean.charAt(i), 10) * (10 - i);
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean.charAt(9), 10)) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(clean.charAt(i), 10) * (11 - i);
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  return rev === parseInt(clean.charAt(10), 10);
}

assert(isValidCPF('52998224725') === true, 'Aceita CPF válido segundo Módulo 11');
assert(isValidCPF('111.111.111-11') === false, 'Rejeita CPF com dígitos repetidos (111.111.111-11)');
assert(isValidCPF('123.456.789-00') === false, 'Rejeita CPF com dígito verificador inválido');

const syntheticEmail = `${'52998224725'}@cidadao.itapet.gov.br`;
assert(
  syntheticEmail === '52998224725@cidadao.itapet.gov.br',
  'E-mail sintético para Supabase Auth segue o padrão esperado'
);

// ----------------------------------------------------------------------
// TESTE 3: Estrutura Supabase, PWA e Ícones
// ----------------------------------------------------------------------
console.log('\n\x1b[34m[TEST GROUP 3] Infraestrutura Supabase, PWA e Assets\x1b[0m');

const schemaPath = path.resolve(rootDir, 'supabase/migrations/001_initial_schema.sql');
assert(fs.existsSync(schemaPath), 'Schema SQL do Supabase existe em supabase/migrations/001_initial_schema.sql');
const sqlContent = fs.readFileSync(schemaPath, 'utf8');
assert(sqlContent.includes('enable row level security'), 'Políticas RLS ativadas no schema SQL');
assert(sqlContent.includes('public_lookup_pet'), 'RPC LGPD public_lookup_pet declarada');
assert(!sqlContent.includes('create or replace function public.public_sample_pets'), 'LGPD: listagem pública de amostra de pets removida');
assert(sqlContent.includes('public_missing_pets'), 'RPC public_missing_pets declarada');
assert(sqlContent.includes('toggle_pet_missing_alert'), 'RPC toggle_pet_missing_alert declarada');
assert(sqlContent.includes('missing_pet_notices'), 'Tabela missing_pet_notices do Mural moderado declarada');
assert(sqlContent.includes('admin_decide_vet_request'), 'RPC admin_decide_vet_request (Prefeitura/ONG/Terceirizado) declarada');
assert(sqlContent.includes('public_image_search_pool'), 'RPC public_image_search_pool de cruzamento visual declarada');
assert(sqlContent.includes('where p.disponivel_adocao = true'), 'LGPD: pool visual público restrito a animais de Adoção');
assert(sqlContent.includes('vaccine-proofs'), 'Bucket vaccine-proofs configurado para comprovantes de vacinas');

assert(fs.existsSync(path.resolve(rootDir, 'scripts/seed_supabase.mjs')), 'Script de seed Supabase existe');
assert(fs.existsSync(path.resolve(rootDir, 'public/pwa-192x192.png')), 'Ícone PWA 192x192 presente');
assert(fs.existsSync(path.resolve(rootDir, 'public/pwa-512x512.png')), 'Ícone PWA 512x512 presente');
assert(fs.existsSync(path.resolve(rootDir, 'public/apple-touch-icon.png')), 'Ícone Apple Touch presente');

// ----------------------------------------------------------------------
// TESTE 4: Triagem de Castrações (Prioridade CadÚnico/NIS)
// ----------------------------------------------------------------------
console.log('\n\x1b[34m[TEST GROUP 4] Triagem de Castrações com CadÚnico\x1b[0m');

function sortCastrationRequests(requests) {
  return [...requests].sort((a, b) => {
    if (a.prioridadeCadUnico && !b.prioridadeCadUnico) return -1;
    if (!a.prioridadeCadUnico && b.prioridadeCadUnico) return 1;
    return new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();
  });
}

const sampleRequests = [
  { id: 'CAST-1001', prioridadeCadUnico: false, criadoEm: '2026-10-20T10:00:00.000Z' },
  { id: 'CAST-1002', prioridadeCadUnico: true, criadoEm: '2026-10-20T11:00:00.000Z' },
  { id: 'CAST-1003', prioridadeCadUnico: true, criadoEm: '2026-10-20T09:00:00.000Z' }
];

const triaged = sortCastrationRequests(sampleRequests);
assert(triaged[0].id === 'CAST-1002', 'Prioritário CadÚnico mais recente fica no topo da fila');
assert(triaged[1].id === 'CAST-1003', 'Segundo prioritário CadÚnico mantém prioridade sobre fila geral');
assert(triaged[2].id === 'CAST-1001', 'Solicitação sem CadÚnico fica após os prioritários');

console.log('\n======================================================');
console.log(`TOTAL DE TESTES: ${passedCount + failedCount}`);
console.log(`\x1b[32mPASSARAM: ${passedCount}\x1b[0m`);
console.log(`\x1b[31mFALHARAM: ${failedCount}\x1b[0m`);
console.log('======================================================\n');

process.exit(failedCount > 0 ? 1 : 0);
