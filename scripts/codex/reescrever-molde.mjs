#!/usr/bin/env node
// Reescreve, com a API do Gemini, o texto de modelo das ilhas e tripulações do códex,
// seguindo docs/agentes/reescrita-de-molde.md. Uso:
//   GEMINI_API_KEY=... node scripts/codex/reescrever-molde.mjs --tarefa 1 [--modelo gemini-flash-latest] [--commit] [--seco]
//   node scripts/codex/reescrever-molde.mjs --arquivo ilhas/east-blue.md --de EB-102 --ate EB-201
//   node scripts/codex/reescrever-molde.mjs --tarefa 4 --exportar /tmp/t4.json   (lista as entradas para quem escreve à mão)
//   node scripts/codex/reescrever-molde.mjs --tarefa 4 --de-json /tmp/t4-novo.json [--commit]  (aplica texto escrito fora, com a mesma conferência)
// --seco só lista as entradas que seriam reescritas. --commit faz um commit a cada grupo de 25.
// Só muda o texto depois dos rótulos que já existem; título, linha entre crases e comentário de dados ficam iguais.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const CODEX = path.join(ROOT, 'docs', 'lore', 'codex');
const REGRAS = fs.readFileSync(path.join(ROOT, 'docs', 'agentes', 'reescrita-de-molde.md'), 'utf8');
const GRUPO = 25;

/** As 22 tarefas que faltavam em 24 dez 2026 (blocos do Grok que não saíram). */
export const TAREFAS = [
  ['ilhas/east-blue.md', 'EB-102', 'EB-201'], ['ilhas/east-blue.md', 'EB-202', 'EB-301'], ['ilhas/east-blue.md', 'EB-302', 'EB-350'],
  ['ilhas/north-blue.md', 'NB-101', 'NB-200'], ['ilhas/north-blue.md', 'NB-201', 'NB-300'], ['ilhas/north-blue.md', 'NB-301', 'NB-350'],
  ['ilhas/south-blue.md', 'SB-101', 'SB-200'], ['ilhas/south-blue.md', 'SB-201', 'SB-300'], ['ilhas/south-blue.md', 'SB-301', 'SB-350'],
  ['ilhas/west-blue.md', 'WB-101', 'WB-200'], ['ilhas/west-blue.md', 'WB-201', 'WB-300'], ['ilhas/west-blue.md', 'WB-301', 'WB-350'],
  ['ilhas/grand-line.md', 'GL-102', 'GL-201'], ['ilhas/grand-line.md', 'GL-202', 'GL-301'], ['ilhas/grand-line.md', 'GL-302', 'GL-400'],
  ['ilhas/novo-mundo.md', 'NM-101', 'NM-200'], ['ilhas/novo-mundo.md', 'NM-201', 'NM-300'], ['ilhas/novo-mundo.md', 'NM-301', 'NM-400'],
  ['ilhas/outros-mares.md', 'HP-001', 'IF-001'],
  ['tripulacoes/north-blue.md', null, null], ['tripulacoes/south-blue.md', null, null], ['tripulacoes/novo-mundo.md', null, null]
];

function args() {
  const a = process.argv.slice(2); const o = {};
  for (let i = 0; i < a.length; i++) {
    const k = a[i].replace(/^--/, '');
    if (['commit', 'seco'].includes(k)) o[k] = true; else o[k] = a[++i];
  }
  return o;
}

/** Divide o arquivo em blocos: o cabeçalho e cada entrada "## ID — Nome". */
export function dividir(texto) {
  const partes = texto.split(/^(?=## )/m);
  return partes.map(p => {
    const m = p.match(/^## (\S+) — (.+)$/m);
    return m && p.startsWith('## ') ? { id: m[1], nome: m[2].trim(), texto: p } : { id: null, texto: p };
  });
}

const ROTULO = /^(\*\*(.+?):\*\* )(.*)$/;
export function campos(entrada) {
  return entrada.texto.split('\n').map(l => l.match(ROTULO)).filter(Boolean)
    .filter(m => m[2] !== 'Fonte').map(m => ({ rotulo: m[2], texto: m[3] }));
}

/** Texto de modelo: o boato que copia o conflito, o "Historicamente," das ilhas e o "atua no" das tripulações. */
export function ehMolde(e) {
  const c = Object.fromEntries(campos(e).map(x => [x.rotulo, x.texto]));
  if (/^RUN-/.test(e.id)) return false;
  if (/^TR-/.test(e.id)) return / atua n[oa] /.test(c['História'] || '');
  return /^Conversa de cais em /.test(c['Boato'] || '') || /Historicamente,/.test(c['História'] || '');
}

export function frases(t) {
  return String(t).split(/(?<=[.!?])\s+/).map(s => s.toLowerCase().replace(/["“”]/g, '').trim()).filter(s => s.length > 25);
}

const PROIBIDO = /\d|\b(?:rank|missão|missao|objetivo|NPC|RUN-)\b|viagem no tempo|volt\w+ no tempo|\bum\b mil|\bdois mil\b/i;
const NUMERO_EXTENSO = /\b(?:dois|duas|três|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|vinte|trinta|cem|cento|mil)\b/i;

/** Confere a resposta de uma entrada; devolve a lista de problemas. */
export function conferir(e, novos, usadas) {
  const prob = [];
  const antes = campos(e).map(x => x.rotulo);
  const depois = Object.keys(novos || {});
  if (antes.join('|') !== depois.join('|')) prob.push(`rótulos diferentes: esperado ${antes.join(', ')}`);
  for (const [r, t] of Object.entries(novos || {})) {
    if (typeof t !== 'string' || !t.trim()) { prob.push(`${r} vazio`); continue; }
    if (/\n/.test(t)) prob.push(`${r} com quebra de linha`);
    if (PROIBIDO.test(t)) prob.push(`${r} com número ou palavra proibida`);
    if (NUMERO_EXTENSO.test(t)) prob.push(`${r} com número por extenso`);
    if (r === 'Boato' && novos['Conflito atual'] && t.trim() === novos['Conflito atual'].trim()) prob.push('Boato repete o Conflito atual');
    for (const f of frases(t)) if (usadas.has(f)) prob.push(`frase repetida: "${f.slice(0, 60)}"`);
  }
  if (/^TR-/.test(e.id) && / atua n[oa] /.test(novos['História'] || '')) prob.push('História ainda com "atua no"');
  return prob;
}

function pedido(lote, exemplos, feedback) {
  const linhas = lote.map(e => {
    const l = e.texto.split('\n');
    return [l[0], l[1], ...campos(e).map(c => `**${c.rotulo}:** ${c.texto}`)].join('\n');
  }).join('\n\n');
  return `${REGRAS}

Exemplos de entradas já reescritas no mesmo arquivo, só para o tom (não copie frases delas):
${exemplos}

Reescreva estas ${lote.length} entradas. Responda só com JSON: uma lista de objetos {"id": "...", "campos": {"Rótulo": "texto novo", ...}}, com os mesmos rótulos, na mesma ordem, de cada entrada. Não inclua Fonte.${feedback ? '\n\nCorreções pedidas na tentativa anterior:\n' + feedback : ''}

${linhas}`;
}

export const USO = { chamadas: 0, entrada: 0, saida: 0, pensamento: 0, versao: '' };

async function gemini(prompt, modelo) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('Falta GEMINI_API_KEY.');
  for (let tentativa = 1; tentativa <= 10; tentativa++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 1 } })
    });
    if (r.status === 429 || r.status >= 500) {
      let espera = Math.min(120, 10 * 2 ** (tentativa - 1));
      let cota = ''; let msg = '';
      if (r.status === 429) {
        const corpo = await r.json().catch(() => ({}));
        const det = corpo.error?.details || [];
        msg = String(corpo.error?.message || '').split('\n')[0].slice(0, 160);
        cota = det.flatMap(d => d.violations || []).map(v => v.quotaId).filter(Boolean).join(', ');
        const atraso = det.map(d => d.retryDelay).find(Boolean);
        if (atraso) espera = Math.min(300, Math.ceil(parseFloat(atraso)) + 5);
        if (/PerDay/i.test(cota)) throw new Error(`Cota do dia do Gemini acabou (${cota}).`);
      }
      console.log(`  Gemini respondeu ${r.status}${cota ? ' (' + cota + ')' : ''}${msg ? ': ' + msg : ''}; esperando ${espera}s.`);
      await new Promise(res => setTimeout(res, espera * 1000));
      continue;
    }
    const j = await r.json();
    const u = j.usageMetadata || {};
    USO.chamadas++; USO.entrada += u.promptTokenCount || 0; USO.saida += u.candidatesTokenCount || 0; USO.pensamento += u.thoughtsTokenCount || 0; USO.versao = j.modelVersion || USO.versao;
    if (!r.ok) throw new Error(`Gemini ${r.status}: ${JSON.stringify(j.error || j).slice(0, 300)}`);
    const txt = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
    return JSON.parse(txt.replace(/^```json\s*|\s*```$/g, ''));
  }
  throw new Error('Gemini sem resposta depois de 10 tentativas (cota do dia?).');
}

function aplicar(e, novos) {
  const l = e.texto.split('\n').map(linha => {
    const m = linha.match(ROTULO);
    if (!m || m[2] === 'Fonte' || !(m[2] in novos)) return linha;
    return m[1] + novos[m[2]].trim();
  });
  e.texto = l.join('\n');
}

async function main() {
  const o = args();
  let [arq, de, ate] = o.tarefa ? TAREFAS[Number(o.tarefa) - 1] || [] : [o.arquivo, o.de, o.ate];
  if (!arq) throw new Error('Diga --tarefa 1..22 ou --arquivo, --de e --ate.');
  const modelo = o['de-json'] ? 'texto escrito fora' : (o.modelo || 'gemini-flash-latest');
  const caminho = path.join(CODEX, arq);
  const blocos = dividir(fs.readFileSync(caminho, 'utf8'));
  const ids = blocos.filter(b => b.id).map(b => b.id);
  const i0 = de ? ids.indexOf(de) : 0; const i1 = ate ? ids.indexOf(ate) : ids.length - 1;
  if (i0 < 0 || i1 < 0) throw new Error(`ID não encontrado em ${arq}: ${de} ou ${ate}.`);
  const alvo = blocos.filter(b => b.id && ids.indexOf(b.id) >= i0 && ids.indexOf(b.id) <= i1 && ehMolde(b));
  console.log(`${arq}: ${alvo.length} entradas de modelo entre ${ids[i0]} e ${ids[i1]}.`);
  if (o.seco || !alvo.length) return;
  if (o.exportar) {
    const lista = alvo.map(e => ({ id: e.id, titulo: e.texto.split('\n')[0], linha: e.texto.split('\n')[1], campos: Object.fromEntries(campos(e).map(c => [c.rotulo, c.texto])) }));
    fs.writeFileSync(o.exportar, JSON.stringify(lista, null, 1));
    console.log(`Exportadas ${lista.length} entradas para ${o.exportar}.`);
    return;
  }

  const usadas = new Set();
  for (const b of blocos) if (b.id && !alvo.includes(b)) for (const c of campos(b)) frases(c.texto).forEach(f => usadas.add(f));
  const exemplos = blocos.filter(b => b.id && !ehMolde(b) && !/^RUN-/.test(b.id)).slice(0, 3)
    .map(b => [b.texto.split('\n')[0], ...campos(b).map(c => `**${c.rotulo}:** ${c.texto}`)].join('\n')).join('\n\n');

  let feitas = 0; let ultimo = null;
  for (let g = 0; g < alvo.length; g += GRUPO) {
    let pendentes = alvo.slice(g, g + GRUPO); let feedback = '';
    for (let rodada = 1; rodada <= 4 && pendentes.length; rodada++) {
      if (o['de-json'] && rodada > 1) break;
      const resp = o['de-json'] ? JSON.parse(fs.readFileSync(o['de-json'], 'utf8')) : await gemini(pedido(pendentes, exemplos, feedback), modelo);
      const porId = new Map((Array.isArray(resp) ? resp : []).map(x => [x && x.id, x && x.campos]));
      const falhas = [];
      for (const e of pendentes) {
        const novos = porId.get(e.id);
        const prob = conferir(e, novos, usadas);
        if (prob.length) { falhas.push(e); feedback += `- ${e.id}: ${prob.join('; ')}\n`; continue; }
        aplicar(e, novos);
        Object.values(novos).forEach(t => frases(t).forEach(f => usadas.add(f)));
        feitas++; ultimo = e.id;
      }
      pendentes = falhas;
      if (pendentes.length) console.log(`  rodada ${rodada}: ${pendentes.length} entradas voltam para correção.`);
    }
    if (pendentes.length) throw new Error(`Parou: ${pendentes.map(e => e.id).join(', ')} não passaram na conferência.\n${feedback}`);
    fs.writeFileSync(caminho, blocos.map(b => b.texto).join(''));
    const grupo = alvo.slice(g, g + GRUPO);
    console.log(`  ${grupo[0].id} a ${grupo.at(-1).id}: ok.`);
    if (o.commit) {
      execFileSync('git', ['add', caminho]);
      execFileSync('git', ['commit', '-q', '-m', `docs(lore): bloco ${arq} ${grupo[0].id} a ${grupo.at(-1).id}`]);
    }
  }
  console.log(`Feito: ${feitas} entradas, até ${ultimo}.`);
  console.log(`USO: ${USO.chamadas} chamadas, ${USO.entrada} tokens de entrada, ${USO.saida} de saída, ${USO.pensamento} de raciocínio (modelo ${USO.versao || modelo}).`);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch(e => { console.error(e.message || e); process.exit(1); });
}
