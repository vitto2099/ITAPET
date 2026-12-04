/**
 * Script de Carga Inicial (ETL -> Supabase PostgreSQL)
 * Envia os 1.363 registros históricos higienizados de public/data/registros_historicos.json
 * para as tabelas `pets` e `pet_vaccines` no Supabase.
 *
 * Uso:
 *   node scripts/seed_supabase.mjs --dry-run   (Simula a validação e os lotes sem gravar)
 *   node scripts/seed_supabase.mjs --live      (Executa upsert real no Supabase)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function loadEnvFiles() {
  for (const envName of ['.env.local', '.env']) {
    const envPath = path.join(rootDir, envName);
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

function normalizeSpecies(especie) {
  const e = String(especie || '').toLowerCase();
  if (e.includes('felin') || e.includes('gato')) return 'Felino';
  if (e.includes('canin') || e.includes('cão') || e.includes('cao') || e.includes('cachor')) return 'Canino';
  return especie || 'Canino';
}

loadEnvFiles();

const isLive = process.argv.includes('--live');
const jsonPath = path.join(rootDir, 'public', 'data', 'registros_historicos.json');

async function main() {
  console.log('🐾 ItaPet - Migrador de Dados Históricos para o Supabase');
  console.log('==========================================================');
  console.log(`Modo: ${isLive ? '🔴 AO VIVO (Gravação no Supabase)' : '🟡 DRY-RUN (Simulação Segura)'}`);

  if (!fs.existsSync(jsonPath)) {
    console.error(`❌ Arquivo não encontrado: ${jsonPath}`);
    process.exit(1);
  }

  const rawRecords = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  console.log(`📊 Registros lidos do JSON: ${rawRecords.length}`);

  const petRows = [];
  const vaccineRows = [];

  for (const item of rawRecords) {
    const especie = normalizeSpecies(item.especie);
    const peso = typeof item.pesoKg === 'number' && !Number.isNaN(item.pesoKg) ? item.pesoKg : null;
    const porte = item.porte || (peso ? (peso <= 10 ? 'Pequeno' : peso <= 25 ? 'Médio' : 'Grande') : (especie === 'Felino' ? 'Pequeno' : 'Médio'));

    petRows.push({
      id: String(item.id),
      tutor_id: null,
      nome_animal: item.nomeAnimal || 'Sem Nome',
      especie,
      raca: item.raca || 'SRD',
      sexo: item.sexo || 'Não informado',
      peso_kg: peso,
      porte,
      bairro: item.bairro || 'Itaiópolis (Mutirão Municipal)',
      microchip: item.microchip ? String(item.microchip).trim() : null,
      status: item.status || 'concluido',
      origem: item.origem || 'relatorio_consolidado_castracao',
      id_original: item.idOriginal ? String(item.idOriginal) : null,
      senha_atendimento: item.senhaAtendimento ? String(item.senhaAtendimento) : null,
      codigo_historico: item.codigoHistorico ? String(item.codigoHistorico) : null,
      nome_tutor: item.nomeTutor || 'Não informado',
      cpf_tutor: item.cpfTutor ? String(item.cpfTutor) : null,
      telefone_tutor: item.telefoneTutor ? String(item.telefoneTutor) : null,
      fotos_pet: Array.isArray(item.fotosPet) ? item.fotosPet : [],
      foto_url: item.fotoUrl || null,
      carteira_url: item.carteiraUrl || null,
      castrado: item.castrado !== undefined ? Boolean(item.castrado) : true,
      disponivel_adocao: false,
      alerta_duplicidade_microchip: Boolean(item.alertaDuplicidadeMicrochip),
      valor_procedimento: typeof item.valorProcedimento === 'number' ? item.valorProcedimento : null,
      data_procedimento: item.dataProcedimento || null,
      criado_em: item.criadoEm || item.dataProcedimentoISO || new Date().toISOString()
    });

    if (Array.isArray(item.vacinas)) {
      for (const vac of item.vacinas) {
        if (!vac?.nome) continue;
        vaccineRows.push({
          pet_id: String(item.id),
          nome: String(vac.nome),
          data_aplicacao: String(vac.data || item.dataProcedimento || new Date().toLocaleDateString('pt-BR')),
          lote: vac.lote || null,
          validade: vac.validade || null,
          observacao: vac.observacao || null,
          foto_comprovante_url: vac.fotoUrl || null,
          veterinario_nome: vac.veterinarioNome || 'Secretaria de Meio Ambiente de Itaiópolis',
          crmv: vac.crmv || null
        });
      }
    }
  }

  console.log(`🐶 Pets preparados: ${petRows.length}`);
  console.log(`💉 Procedimentos/vacinas preparados: ${vaccineRows.length}`);

  if (!isLive) {
    console.log('\nExemplo de registro mapeado para `pets`:');
    console.log(JSON.stringify(petRows[0], null, 2));
    console.log('\nExemplo de registro mapeado para `pet_vaccines`:');
    console.log(JSON.stringify(vaccineRows[0], null, 2));
    console.log('\n✅ Dry-run concluído. Para gravar no Supabase:');
    console.log('   1. Configure VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local');
    console.log('   2. Execute supabase/migrations/001_initial_schema.sql no SQL Editor');
    console.log('   3. Rode: npm run seed:supabase -- --live\n');
    return;
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('❌ Defina VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no arquivo .env.local antes de usar --live.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const BATCH_SIZE = 200;

  for (let i = 0; i < petRows.length; i += BATCH_SIZE) {
    const batch = petRows.slice(i, i + BATCH_SIZE);
    const { error } = await supabase.from('pets').upsert(batch, { onConflict: 'id' });
    if (error) {
      console.error(`❌ Erro ao enviar lote de pets (${i}-${i + batch.length}):`, error.message);
      process.exit(1);
    }
    console.log(`✓ Pets sincronizados: ${Math.min(i + BATCH_SIZE, petRows.length)}/${petRows.length}`);
  }

  for (let i = 0; i < vaccineRows.length; i += BATCH_SIZE) {
    const batch = vaccineRows.slice(i, i + BATCH_SIZE);
    const { error } = await supabase
      .from('pet_vaccines')
      .upsert(batch, { onConflict: 'pet_id,nome,data_aplicacao', ignoreDuplicates: true });
    if (error) {
      console.error(`❌ Erro ao enviar lote de vacinas (${i}-${i + batch.length}):`, error.message);
      process.exit(1);
    }
    console.log(`✓ Procedimentos/vacinas sincronizados: ${Math.min(i + BATCH_SIZE, vaccineRows.length)}/${vaccineRows.length}`);
  }

  console.log('\n🎉 Migração para o Supabase concluída com sucesso!');
}

main().catch((err) => {
  console.error('❌ Erro inesperado na migração:', err);
  process.exit(1);
});
