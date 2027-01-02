#!/usr/bin/env node
/**
 * Auditoria automatizada do acervo visual (sem alterar runtime).
 *
 * Uso: node scripts/auditar-acervo-imagens.mjs
 *
 * - Valida integridade do gerador de /assets/img/indice.json (zero links quebrados, zero órfãos).
 * - Imprime a cobertura exata por categoria:
 *   Capitão, Navio, NPCs procedurais, 156 fichas do banco de pessoas, 74 ilhas (e atlas), e Bandeiras.
 * - Gera uma lista limpa dos lotes faltantes para a Parte 4 do fichas.py no Kaggle.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { fileURLToPath } from 'node:url';
import { buildAcervoIndex } from '../src/server/acervoIndex.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const IMG_ROOT = path.join(PUBLIC_DIR, 'assets', 'img');
const FICHAS_DIR = path.join(IMG_ROOT, 'fichas');
const IMG_FOLDERS = ['bandeiras', 'criaturas', 'ilhas', 'itens', 'personagens', 'pessoas', 'poderes'];

const normal = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const plainName = (t) => String(t || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
const pct = (done, total) => (total > 0 ? `${((done / total) * 100).toFixed(1)}%` : '0.0%');

// 1. Constrói o índice exatamente como /assets/img/indice.json e audita arquivos em disco
const warnings = [];
const indexEntries = buildAcervoIndex(PUBLIC_DIR, (msg) => warnings.push(msg));

const acervo = new Map();
for (const e of indexEntries) {
  for (const key of [
    `${e.kind}:${normal(e.name)}`,
    e.id && `${e.kind}:#${e.id}`,
    `${e.kind}:~${normal(plainName(e.name))}`
  ]) {
    if (key && !acervo.has(key)) acervo.set(key, e.src);
  }
}
const hasMatch = (kind, name, id = '') => Boolean(
  (id && acervo.get(`${kind}:#${id}`))
  || acervo.get(`${kind}:${normal(name)}`)
  || acervo.get(`${kind}:~${normal(plainName(name))}`)
);

const indexedSrcs = new Set(indexEntries.map((e) => e.src));
const diskFiles = [];
const orphansByFolder = {};
for (const folder of IMG_FOLDERS) {
  const dir = path.join(IMG_ROOT, folder);
  if (!fs.existsSync(dir)) continue;
  const files = fs.readdirSync(dir).filter((f) => /\.(webp|png|jpe?g)$/i.test(f)).sort();
  for (const f of files) {
    const url = `/assets/img/${folder}/${encodeURIComponent(f)}`;
    diskFiles.push({ folder, file: f, url });
    if (!indexedSrcs.has(url)) {
      (orphansByFolder[folder] ||= []).push(f);
    }
  }
}

// 2. Lê todas as fichas de public/assets/img/fichas/*.json
const fichasByGroup = new Map();
const brokenLinks = [];
const missingFichasByFile = [];

for (const file of fs.readdirSync(FICHAS_DIR).filter((f) => f.endsWith('.json')).sort()) {
  const list = JSON.parse(fs.readFileSync(path.join(FICHAS_DIR, file), 'utf8'));
  const group = file.startsWith('exp-') ? file.split('-').slice(0, 2).join('-') : file.split('-')[0];
  if (!fichasByGroup.has(group)) fichasByGroup.set(group, { files: 0, total: 0, withImg: 0, missing: [] });
  const g = fichasByGroup.get(group);
  g.files += 1;
  const missingInFile = [];
  for (const item of list) {
    g.total += 1;
    if (item.arquivo) {
      const abs = path.join(PUBLIC_DIR, String(item.arquivo).replace(/^\/+/, ''));
      if (fs.existsSync(abs)) {
        g.withImg += 1;
      } else {
        brokenLinks.push({ file, id: item.id, nome: item.nome, arquivo: item.arquivo });
        g.missing.push({ file, ...item });
        missingInFile.push(item);
      }
    } else {
      g.missing.push({ file, ...item });
      missingInFile.push(item);
    }
  }
  if (missingInFile.length) {
    missingFichasByFile.push({ file, group, count: missingInFile.length, ids: missingInFile.map((x) => x.id) });
  }
}

// 3. Carrega catálogos do jogo/códex em VM isolada (somente leitura, sem alterar runtime)
const html = fs.readFileSync(path.join(PUBLIC_DIR, 'game.html'), 'utf8');
const boot = bootGameInIsolatedVm(html);
const sb = boot.sandbox;
const col = sb.window?.UVP_CODEX_DADOS?.colecoes || {};

const allIslands = vm.runInContext('typeof ALL_ISLANDS !== "undefined" ? ALL_ISLANDS : []', sb);
const atlasNovas = vm.runInContext('typeof ATLAS_NOVAS !== "undefined" ? ATLAS_NOVAS : []', sb);
const allIslandsByKey = new Map();
for (const isl of [...allIslands, ...atlasNovas]) {
  const k = isl.code || normal(isl.name);
  if (!allIslandsByKey.has(k)) allIslandsByKey.set(k, isl);
}
const uniqueIslands = [...allIslandsByKey.values()];
const core74Islands = allIslands.slice(0, 74);
const core74Covered = core74Islands.filter((i) => hasMatch('ilha', i.name, i.code));
const uniqueIslandsCovered = uniqueIslands.filter((i) => hasMatch('ilha', i.name, i.code));
const missingIslands = uniqueIslands.filter((i) => !hasMatch('ilha', i.name, i.code));

const npcBank = Array.isArray(col.NPC_BANK) ? col.NPC_BANK : (Array.isArray(sb.NPC_BANK) ? sb.NPC_BANK : []);
const worldFolk = Array.isArray(col.WORLD_FOLK) ? col.WORLD_FOLK : [];
const npcBankCovered = npcBank.filter((n) => hasMatch('pessoa', n.name, n.id));
const worldFolkCovered = worldFolk.filter((n) => hasMatch('pessoa', n.name, n.id));

const persFichas = fichasByGroup.get('personagem') || { total: 0, withImg: 0, missing: [] };
const expPersFichas = fichasByGroup.get('exp-personagem') || { total: 0, withImg: 0, missing: [] };

const codexTrips = Array.isArray(col.CODEX_TRIPULACOES) ? col.CODEX_TRIPULACOES : [];
const codexFaccoes = Array.isArray(col.CODEX_FACCOES) ? col.CODEX_FACCOES : [];
const factionSheets = Array.isArray(col.FACTION_SHEETS) ? col.FACTION_SHEETS : (Array.isArray(sb.FACTION_SHEETS) ? sb.FACTION_SHEETS : []);
const supernovaCrews = Array.isArray(col.SUPERNOVA_CREWS_BASE) ? col.SUPERNOVA_CREWS_BASE : [];
const livingCrews = Array.isArray(col.LIVING_CREWS_600) ? col.LIVING_CREWS_600 : [];

const flagTargets = [
  ...codexTrips.map((x) => ({ id: x.id, name: x.nome || x.name, srcCat: 'tripulacoes' })),
  ...codexFaccoes.map((x) => ({ id: x.id, name: x.nome || x.name, srcCat: 'faccoes' })),
  ...factionSheets.map((x) => ({ id: x.id, name: x.name || x.nome, srcCat: 'faccoes_base' })),
  ...supernovaCrews.map((x) => ({ id: x.id || x.code, name: x.name || x.nome, srcCat: 'supernovas' }))
];
const flagsCovered = flagTargets.filter((f) => hasMatch('bandeira', f.name, f.id));
const flagsMissing = flagTargets.filter((f) => !hasMatch('bandeira', f.name, f.id));
const livingCrewsCovered = livingCrews.filter((c) => hasMatch('bandeira', c.name || c.nome, c.id));

const navioDiskCount = fs.existsSync(path.join(IMG_ROOT, 'navios'))
  ? fs.readdirSync(path.join(IMG_ROOT, 'navios')).filter((f) => /\.(webp|png|jpe?g)$/i.test(f)).length
  : 0;
const capitaoDiskCount = indexEntries.filter((e) => e.kind === 'pessoa' && /capitao/i.test(e.name)).length;

// 4. Relatório legível no stdout
const totalOrphans = Object.values(orphansByFolder).reduce((acc, arr) => acc + arr.length, 0);

console.log('========================================================================');
console.log('AUDITORIA DO ACERVO VISUAL — UMA VIDA DE PIRATA');
console.log('========================================================================');
console.log(`Arquivos de imagem em disco: ${diskFiles.length}`);
console.log(`Entradas válidas em /assets/img/indice.json: ${indexEntries.length}`);
console.log(`Avisos do indexador: ${warnings.length}`);
console.log(`Links quebrados: ${brokenLinks.length}`);
console.log(`Arquivos órfãos (em disco fora do índice): ${totalOrphans}`);
if (totalOrphans > 0) {
  for (const [folder, list] of Object.entries(orphansByFolder)) {
    console.log(`  [ÓRFÃOS] ${folder}: ${list.join(', ')}`);
  }
}
if (brokenLinks.length > 0) {
  for (const b of brokenLinks) {
    console.log(`  [QUEBRADO] ${b.file} (${b.id}): ${b.arquivo}`);
  }
}

console.log('\n--- COBERTURA POR CATEGORIA ---');
const rows = [
  {
    Categoria: 'Capitão (customizável)',
    Cobertos: capitaoDiskCount,
    Total: 1,
    Cobertura: pct(capitaoDiskCount, 1),
    Observacao: 'Fallback SVG (retrato dinâmico do jogador)'
  },
  {
    Categoria: 'Navio (embarcação do bando)',
    Cobertos: navioDiskCount,
    Total: 1,
    Cobertura: pct(navioDiskCount, 1),
    Observacao: 'Fallback SVG (sem pasta/fichas de navios)'
  },
  {
    Categoria: 'NPCs procedurais (rollProceduralNpc)',
    Cobertos: 0,
    Total: 0,
    Cobertura: '0.0% (SVG)',
    Observacao: `Nomes aleatórios usam SVG; civis fixos WORLD_FOLK: ${worldFolkCovered.length}/${worldFolk.length} (${pct(worldFolkCovered.length, worldFolk.length)})`
  },
  {
    Categoria: '156 fichas do banco de pessoas (personagem-*.json)',
    Cobertos: persFichas.withImg,
    Total: persFichas.total,
    Cobertura: pct(persFichas.withImg, persFichas.total),
    Observacao: `Faltam ${persFichas.missing.length} fichas | NPC_BANK no índice: ${npcBankCovered.length}/${npcBank.length} (${pct(npcBankCovered.length, npcBank.length)})`
  },
  {
    Categoria: '74 ilhas (lote base do atlas)',
    Cobertos: core74Covered.length,
    Total: core74Islands.length,
    Cobertura: pct(core74Covered.length, core74Islands.length),
    Observacao: `Atlas completo (ALL_ISLANDS+ATLAS_NOVAS): ${uniqueIslandsCovered.length}/${uniqueIslands.length} (${pct(uniqueIslandsCovered.length, uniqueIslands.length)})`
  },
  {
    Categoria: 'Bandeiras (tripulações + facções)',
    Cobertos: flagsCovered.length,
    Total: flagTargets.length,
    Cobertura: pct(flagsCovered.length, flagTargets.length),
    Observacao: `No disco: 1 arquivo | Bandos vivos (600): ${livingCrewsCovered.length}/${livingCrews.length}`
  }
];
console.table(rows);

console.log('--- RESUMO COMPLEMENTAR DAS FICHAS EM public/assets/img/fichas/ ---');
const fichasSummary = [...fichasByGroup.entries()].map(([group, g]) => ({
  Grupo: group,
  Arquivos: g.files,
  Total: g.total,
  ComImagem: g.withImg,
  Faltantes: g.missing.length,
  Cobertura: pct(g.withImg, g.total)
}));
console.table(fichasSummary);

console.log('--- LOTES FALTANTES PARA PARTE 4 DO fichas.py (KAGGLE) ---');
const kaggleLots = [
  {
    lote: 'bandeiras (tripulacoes + faccoes)',
    faltantes: flagsMissing.length,
    origem: 'CODEX_TRIPULACOES + CODEX_FACCOES + FACTION_SHEETS + SUPERNOVA_CREWS_BASE',
    amostra: flagsMissing.slice(0, 8).map((x) => x.id).join(', ')
  },
  {
    lote: 'exp-personagem (personagens de expansão)',
    faltantes: expPersFichas.missing.length,
    origem: 'public/assets/img/fichas/exp-personagem-*.json',
    amostra: expPersFichas.missing.slice(0, 8).map((x) => x.id).join(', ')
  },
  {
    lote: 'personagem (156 fichas do banco de pessoas)',
    faltantes: persFichas.missing.length,
    origem: 'public/assets/img/fichas/personagem-*.json (filtrar originais vs obras em filtro.py)',
    amostra: persFichas.missing.slice(0, 8).map((x) => x.id).join(', ')
  },
  {
    lote: 'item (itens base sem imagem)',
    faltantes: (fichasByGroup.get('item')?.missing.length || 0) + (fichasByGroup.get('exp-item')?.missing.length || 0),
    origem: 'public/assets/img/fichas/item-*.json + exp-item-*.json',
    amostra: [
      ...(fichasByGroup.get('item')?.missing || []).slice(0, 4),
      ...(fichasByGroup.get('exp-item')?.missing || []).slice(0, 4)
    ].map((x) => x.id).join(', ')
  },
  {
    lote: 'exp-criatura (criaturas de expansão)',
    faltantes: fichasByGroup.get('exp-criatura')?.missing.length || 0,
    origem: 'public/assets/img/fichas/exp-criatura-*.json',
    amostra: (fichasByGroup.get('exp-criatura')?.missing || []).slice(0, 8).map((x) => x.id).join(', ')
  },
  {
    lote: 'ilhas (ATLAS_NOVAS / ilhas sem imagem no índice)',
    faltantes: missingIslands.length,
    origem: 'ALL_ISLANDS + ATLAS_NOVAS',
    amostra: missingIslands.slice(0, 8).map((x) => x.code || x.name).join(', ')
  }
];
for (const lot of kaggleLots) {
  console.log(`- ${lot.lote}: ${lot.faltantes} faltante(s) [${lot.origem}]`);
  if (lot.amostra) console.log(`    exemplos: ${lot.amostra}`);
}

console.log('\nDetalhamento de fichas JSON com pendências (para conferência após fichas.py):');
for (const entry of missingFichasByFile) {
  console.log(`  - ${entry.file}: ${entry.count} sem imagem`);
}

if (warnings.length > 0 || brokenLinks.length > 0 || totalOrphans > 0) {
  process.exitCode = 1;
} else {
  console.log('\nOK: 0 links quebrados, 0 avisos e 0 imagens órfãs no acervo.');
}
