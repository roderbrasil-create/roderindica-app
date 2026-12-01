// Roder Vision -> Indica: estoque semanal e importações em trânsito (POST /api/public/hooks/estoque).
// Funções puras: o servidor (server/estoqueVision.ts) lê o Firestore, chama estas funções e grava o plano.
// Regras do estoque (mesmas da tela Estoque > Atualizar do Indica):
//   chave = código + origem + filial; duplicata no envio vale a maior quantidade;
//   só mexe na origem + filial do envio; quantidade igual é ignorada;
//   quantidade 0 ou item que sumiu é removido, exceto com reserva ativa (fica com quantidade 0);
//   item novo (quantidade > 0) é criado.
// Importações: a lista inteira substitui a anterior; item com reserva ativa nunca é apagado.

export const ORIGENS_ESTOQUE = ['roder', 'fae', 'accessories', 'manual', 'sinop_pdf'] as const;
export const FILIAIS_ESTOQUE = ['matriz', 'sinop'] as const;
export type OrigemEstoque = (typeof ORIGENS_ESTOQUE)[number];
export type FilialEstoque = (typeof FILIAIS_ESTOQUE)[number];

export type ItemEnvio = { codigo: string; descricao: string; quantidade: number };
export type EnvioEstoque = { origem: OrigemEstoque; filial: FilialEstoque; enviado_em?: string; itens: ItemEnvio[] };
export type ItemExistente = { id: string; code?: string; description?: string; quantity?: number; source?: string; branch?: string };

export type PlanoEstoque = {
  criar: { code: string; description: string; quantity: number; source: OrigemEstoque; branch: FilialEstoque }[];
  atualizar: { id: string; quantity: number; description: string; source?: OrigemEstoque; branch?: FilialEstoque }[];
  /** Reservas ativas que passam de um documento duplicado para o principal (mesmo código na aba). */
  moverReservas?: { de: string; para: string }[];
  remover: string[];
  zerar: string[]; // sumiu ou veio 0, mas tem reserva ativa
  ignorados: number;
};

const txt = (v: unknown, max = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const qtd = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};
const chave = (code: string, source: string, branch: string) => `${code.trim().toUpperCase()}|${source.toLowerCase()}|${branch.toLowerCase()}`;

/** Valida o corpo { tipo:"estoque", origem, filial, itens }. Devolve o envio limpo ou o motivo da recusa. */
export function lerEnvioEstoque(c: any): { ok: true; envio: EnvioEstoque } | { ok: false; erro: string } {
  let origemTxt = txt(c?.origem, 20).toLowerCase();
  // O Vision manda "sinop"; no Indica essa origem sempre se chamou sinop_pdf.
  if (origemTxt === 'sinop') origemTxt = 'sinop_pdf';
  const origem = origemTxt as OrigemEstoque;
  const filial = txt(c?.filial, 20).toLowerCase() as FilialEstoque;
  if (!ORIGENS_ESTOQUE.includes(origem)) return { ok: false, erro: `origem inválida (use ${ORIGENS_ESTOQUE.join(', ')})` };
  if (!FILIAIS_ESTOQUE.includes(filial)) return { ok: false, erro: 'filial inválida (use matriz ou sinop)' };
  if (!Array.isArray(c?.itens)) return { ok: false, erro: 'itens precisa ser uma lista' };
  if (c.itens.length > 5000) return { ok: false, erro: 'itens demais (máximo 5000)' };
  const itens: ItemEnvio[] = [];
  for (const i of c.itens) {
    const codigo = txt(i?.codigo, 60);
    if (!codigo) continue;
    itens.push({ codigo, descricao: txt(i?.descricao) || 'Sem descrição', quantidade: qtd(i?.quantidade) });
  }
  // Lista vazia apagaria tudo o que não tem reserva: só com confirmação explícita.
  if (!itens.some(i => i.quantidade > 0) && c?.confirmar_vazio !== true) return { ok: false, erro: 'lista vazia: nada foi gravado (mande confirmar_vazio:true para zerar de propósito)' };
  return { ok: true, envio: { origem, filial, enviado_em: txt(c?.enviado_em, 40) || undefined, itens } };
}

// ---------- Envio por aba (Vision): substitui todas as origens daquela aba ----------
export type AbaEstoque = 'fabrica' | 'fae' | 'sinop';
export const ORIGENS_DA_ABA: Record<AbaEstoque, OrigemEstoque[]> = { fabrica: ['roder', 'accessories', 'manual'], fae: ['fae'], sinop: ['sinop_pdf'] };
/** Aba de qualquer source/branch (inclusive antigas: "manual|sinop", "sinop", "fair", vazio). Igual ao Vision. */
export function abaDaOrigem(source: unknown, branch: unknown): AbaEstoque {
  const o = String(source ?? '').toLowerCase();
  const f = String(branch ?? '').toLowerCase();
  if (f === 'sinop' || o.includes('sinop')) return 'sinop';
  if (o === 'fae' || o.startsWith('import') || o.includes('fae')) return 'fae';
  return 'fabrica';
}
export type ItemEnvioAba = ItemEnvio & { origem: OrigemEstoque };
export type EnvioAba = { aba: AbaEstoque; filial: FilialEstoque; enviado_em?: string; itens: ItemEnvioAba[] };

/** Valida { tipo:"estoque", aba, itens:[{codigo, descricao, quantidade, origem}] }. Lista vazia só com confirmar_vazio. */
export function lerEnvioAba(c: any): { ok: true; envio: EnvioAba } | { ok: false; erro: string } {
  const aba = txt(c?.aba, 20).toLowerCase() as AbaEstoque;
  if (!(aba in ORIGENS_DA_ABA)) return { ok: false, erro: 'aba inválida (use fabrica, fae ou sinop)' };
  if (!Array.isArray(c?.itens)) return { ok: false, erro: 'itens precisa ser uma lista' };
  if (c.itens.length > 5000) return { ok: false, erro: 'itens demais (máximo 5000)' };
  const permitidas = ORIGENS_DA_ABA[aba];
  const itens: ItemEnvioAba[] = [];
  for (const i of c.itens) {
    const codigo = txt(i?.codigo, 60);
    if (!codigo) continue;
    const origem = (txt(i?.origem, 20).toLowerCase() || permitidas[0]) as OrigemEstoque;
    if (!permitidas.includes(origem)) return { ok: false, erro: `origem "${origem}" não pertence à aba ${aba}` };
    itens.push({ codigo, descricao: txt(i?.descricao) || 'Sem descrição', quantidade: qtd(i?.quantidade), origem });
  }
  if (!itens.some(i => i.quantidade > 0) && c?.confirmar_vazio !== true) return { ok: false, erro: 'lista vazia: nada foi gravado (mande confirmar_vazio:true para zerar a aba de propósito)' };
  return { ok: true, envio: { aba, filial: aba === 'sinop' ? 'sinop' : 'matriz', enviado_em: txt(c?.enviado_em, 40) || undefined, itens } };
}

/**
 * Plano por aba: dentro da aba casa só pelo CÓDIGO (a origem pode mudar de uma semana para outra: acessório -> roder,
 * item manual, source antigo "sinop"/"manual|sinop"/vazio). O documento existente é atualizado (inclusive source e
 * branch), nunca zerado e recriado: assim a reserva continua no mesmo documento. Com mais de um documento do mesmo
 * código na aba, fica o que tem reserva (ou o de mesma origem); os outros saem (ou ficam com 0 se tiverem reserva).
 * O que não veio sai, exceto com reserva ativa (fica com 0).
 */
export function planejarEstoqueAba(existentes: ItemExistente[], reservados: Set<string>, envio: EnvioAba): PlanoEstoque {
  const cod = (c: string) => c.trim().toUpperCase();
  const novos = new Map<string, ItemEnvioAba>();
  for (const i of envio.itens) {
    const k = cod(i.codigo);
    const atual = novos.get(k);
    if (!atual || i.quantidade > atual.quantidade) novos.set(k, i);
  }
  const plano: PlanoEstoque = { criar: [], atualizar: [], remover: [], zerar: [], ignorados: 0 };
  const porCodigo = new Map<string, ItemExistente[]>();
  for (const e of existentes) {
    if (abaDaOrigem(e.source, e.branch) !== envio.aba) continue; // outras abas não são tocadas
    const k = cod(String(e.code || ''));
    if (!porCodigo.has(k)) porCodigo.set(k, []);
    porCodigo.get(k)!.push(e);
  }
  const sair = (e: ItemExistente) => {
    if (reservados.has(e.id)) { if ((Number(e.quantity) || 0) !== 0) plano.zerar.push(e.id); else plano.ignorados++; }
    else plano.remover.push(e.id);
  };
  for (const [k, docs] of porCodigo) {
    const novo = novos.get(k);
    if (!novo || novo.quantidade <= 0) { docs.forEach(sair); continue; }
    // Documento que fica: o que tem reserva, senão o de mesma origem, senão o primeiro.
    const principal = docs.find(d => reservados.has(d.id)) ?? docs.find(d => String(d.source || '').toLowerCase() === novo.origem) ?? docs[0]!;
    for (const d of docs) {
      if (d === principal) continue;
      // Duplicado com reserva: a reserva passa para o principal (soma lá e desconta do disponível) e o duplicado sai.
      if (reservados.has(d.id)) { (plano.moverReservas ??= []).push({ de: d.id, para: principal.id }); plano.remover.push(d.id); }
      else sair(d);
    }
    const mesmaOrigem = String(principal.source || '').toLowerCase() === novo.origem;
    const mesmaFilial = (String(principal.branch || 'matriz').toLowerCase() === 'sinop' ? 'sinop' : 'matriz') === envio.filial && String(principal.branch || '') !== '';
    if (novo.quantidade === (Number(principal.quantity) || 0) && mesmaOrigem && mesmaFilial) { plano.ignorados++; continue; }
    plano.atualizar.push({
      id: principal.id, quantity: novo.quantidade, description: novo.descricao || String(principal.description || ''),
      ...(mesmaOrigem ? {} : { source: novo.origem }), ...(mesmaFilial ? {} : { branch: envio.filial }),
    });
  }
  for (const [k, i] of novos) {
    if (porCodigo.has(k) || i.quantidade <= 0) continue;
    plano.criar.push({ code: i.codigo.trim(), description: i.descricao, quantity: i.quantidade, source: i.origem, branch: envio.filial });
  }
  return plano;
}

/** Plano de gravação do estoque para uma origem + filial. `reservados` = ids de stock_items com reserva ativa. */
export function planejarEstoque(existentes: ItemExistente[], reservados: Set<string>, envio: EnvioEstoque): PlanoEstoque {
  // duplicata no envio: vale a maior quantidade
  const novos = new Map<string, ItemEnvio>();
  for (const i of envio.itens) {
    const k = chave(i.codigo, envio.origem, envio.filial);
    const atual = novos.get(k);
    if (!atual || i.quantidade > atual.quantidade) novos.set(k, i);
  }
  const plano: PlanoEstoque = { criar: [], atualizar: [], remover: [], zerar: [], ignorados: 0 };
  const vistos = new Set<string>();
  for (const e of existentes) {
    const src = String(e.source || '').toLowerCase();
    const br = String(e.branch || 'matriz').toLowerCase();
    if (src !== envio.origem || br !== envio.filial) continue; // outras origens/filiais não são tocadas
    const k = chave(String(e.code || ''), src, br);
    const novo = novos.get(k);
    const reservado = reservados.has(e.id);
    if (novo && !vistos.has(k)) {
      vistos.add(k);
      if (novo.quantidade === (Number(e.quantity) || 0)) { plano.ignorados++; continue; }
      if (novo.quantidade <= 0) {
        if (reservado) plano.zerar.push(e.id); else plano.remover.push(e.id);
        continue;
      }
      plano.atualizar.push({ id: e.id, quantity: novo.quantidade, description: novo.descricao || String(e.description || '') });
    } else {
      // sumiu do relatório (ou é um documento repetido da mesma chave)
      if (reservado) { if ((Number(e.quantity) || 0) !== 0) plano.zerar.push(e.id); else plano.ignorados++; }
      else plano.remover.push(e.id);
    }
  }
  for (const [k, i] of novos) {
    if (vistos.has(k) || i.quantidade <= 0) continue;
    plano.criar.push({ code: i.codigo.trim(), description: i.descricao, quantity: i.quantidade, source: envio.origem, branch: envio.filial });
  }
  return plano;
}

// ---------- Importações em trânsito ----------
export type ItemImportacaoEnvio = { codigo: string; descricao: string; quantidade: number; embarque: string; chegada: string };
export type ImportacaoExistente = { id: string; code?: string; description?: string; quantity?: number; embarque?: string; chegada?: string; embarque_iso?: string; chegada_iso?: string };
export type PlanoImportacoes = {
  criar: { code: string; description: string; quantity: number; embarque: string; chegada: string; embarque_iso: string; chegada_iso: string }[];
  atualizar: { id: string; code: string; quantity: number; embarque: string; chegada: string; embarque_iso: string; chegada_iso: string }[];
  remover: string[];
  preservados: string[]; // sumiram da lista, mas têm reserva ativa
};

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** "2026-06-20" -> "20 jun, 2026" (formato que a tela do Indica já mostra). */
export function dataParaTela(iso: string): string {
  if (!DATA_ISO.test(iso)) return '';
  const [a, m, d] = iso.split('-');
  return `${d} ${MESES[Number(m) - 1]}, ${a}`;
}
const normDesc = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

/** Aceita AAAA-MM-DD, AAAA-MM-DDTHH:MM... e DD/MM/AAAA. Vazio -> ''. Outra coisa -> null (recusa). */
function dataIso(v: any): string | null {
  const t = txt(v, 40);
  if (!t) return '';
  const iso = t.match(/^(\d{4}-\d{2}-\d{2})(?:[T ].*)?$/);
  if (iso) return iso[1]!;
  const br = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  return null;
}

export function lerEnvioImportacoes(c: any): { ok: true; itens: ItemImportacaoEnvio[] } | { ok: false; erro: string } {
  if (!Array.isArray(c?.itens)) return { ok: false, erro: 'itens precisa ser uma lista' };
  if (c.itens.length > 1000) return { ok: false, erro: 'itens demais (máximo 1000)' };
  const itens: ItemImportacaoEnvio[] = [];
  for (const i of c.itens) {
    const descricao = txt(i?.descricao);
    const quantidade = qtd(i?.quantidade);
    if (!descricao || quantidade <= 0) continue;
    const embarque = dataIso(i?.embarque);
    const chegada = dataIso(i?.chegada);
    if (embarque === null || chegada === null) return { ok: false, erro: `data fora do formato AAAA-MM-DD em "${descricao}"` };
    itens.push({ codigo: txt(i?.codigo, 60), descricao, quantidade, embarque, chegada });
  }
  return { ok: true, itens };
}

/**
 * Substitui a lista inteira: o que não veio no envio sai (menos o que tem reserva ativa).
 * Quem diferencia os itens é o CÓDIGO: item com código só casa com o mesmo código (nunca soma nem junta por
 * descrição parecida). Item sem código casa por descrição + chegada, e só com registro que também não tem código.
 * Registro antigo sem código pode ser aproveitado por item com código da mesma descrição + chegada (mantém reserva).
 */
export function planejarImportacoes(existentes: ImportacaoExistente[], reservados: Set<string>, itens: ItemImportacaoEnvio[]): PlanoImportacoes {
  const plano: PlanoImportacoes = { criar: [], atualizar: [], remover: [], preservados: [] };
  const livres = [...existentes];
  const pega = (pred: (e: ImportacaoExistente) => boolean) => {
    const idx = livres.findIndex(pred);
    return idx >= 0 ? livres.splice(idx, 1)[0] : null;
  };
  const cod = (v: any) => String(v || '').trim().toUpperCase();
  const descDe = (e: ImportacaoExistente) => normDesc(String(e.description || ''));
  // 1ª passada: itens com código casam só pelo código
  const alvos = new Map<number, ImportacaoExistente | null>();
  itens.forEach((i, n) => { if (cod(i.codigo)) alvos.set(n, pega(e => cod(e.code) === cod(i.codigo))); });
  // 2ª passada: aproveita registro antigo SEM código (mesma descrição + chegada) para itens com código novo
  itens.forEach((i, n) => {
    if (!cod(i.codigo) || alvos.get(n)) return;
    alvos.set(n, pega(e => !cod(e.code) && descDe(e) === normDesc(i.descricao) && (e.chegada_iso || '') === i.chegada));
  });
  // 3ª passada: itens sem código casam por descrição (+ chegada) só com registro sem código
  itens.forEach((i, n) => {
    if (cod(i.codigo)) return;
    const d = normDesc(i.descricao);
    alvos.set(n, pega(e => !cod(e.code) && descDe(e) === d && (e.chegada_iso || '') === i.chegada)
      ?? pega(e => !cod(e.code) && descDe(e) === d));
  });
  itens.forEach((i, n) => {
    const alvo = alvos.get(n);
    const campos = { code: String(i.codigo || '').trim(), quantity: i.quantidade, embarque: dataParaTela(i.embarque), chegada: dataParaTela(i.chegada), embarque_iso: i.embarque, chegada_iso: i.chegada };
    if (alvo) plano.atualizar.push({ id: alvo.id, ...campos });
    else plano.criar.push({ description: i.descricao, ...campos });
  });
  for (const e of livres) {
    if (reservados.has(e.id)) plano.preservados.push(e.id);
    else plano.remover.push(e.id);
  }
  return plano;
}

/** Comparação de chave sem vazar tempo (as duas strings são do mesmo tipo de origem). */
export function chavesIguais(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// ---------- Reservas e vendidos (Roder Vision, tela Disponibilidade) ----------
// Corpo: { tipo:"reservas", enviado_em, itens:[{ id, tipo:"reserva"|"vendido", codigo, origem, filial, importacao,
//          descricao, chegada, quantidade, cliente, vendedor, expira_em }] }. A lista é a COMPLETA: substitui as
// reservas ativas do Indica. Reserva antiga que não veio fica com status "substituida_vision" (não é apagada).
export type ItemReservaEnvio = {
  id: string; tipo: 'reserva' | 'vendido'; codigo: string; origem: string; filial: FilialEstoque; importacao: boolean;
  descricao: string; chegada: string; quantidade: number; cliente: string; vendedor: string; expira_em: string; pedido_venda?: string;
};
export type ReservaExistente = { id: string; status?: string };
export type ItemParaReserva = { id: string; code?: string; source?: string; branch?: string };
export type ImportacaoParaReserva = { id: string; description?: string; chegada_iso?: string };
export type PlanoReservas = {
  gravar: { id: string; dados: Record<string, any> }[];
  substituir: string[];
  sem_item: string[]; // id do Vision sem item correspondente no Indica (gravada mesmo assim, sem contar no disponível)
};

const ID_VISION = /^[A-Za-z0-9_.:-]{1,120}$/;
export const idReservaVision = (id: string) => `vision_${id.replace(/[^A-Za-z0-9_-]/g, '_')}`;

/**
 * Aceita o formato combinado com a tela Disponibilidade do Vision:
 *   { tipo:"reservas", enviado_em, reservas:[{ codigo_item, empresa:"matriz|sinop|fae", tipo:"reserva|vendido", quantidade,
 *     cliente, vendedora, pedido_venda, expira_em (null para vendido), id_origem }] }
 * e também { itens:[{ id, codigo, origem, filial, importacao, descricao, chegada, ... }] }. Lista vazia = nenhuma reserva.
 */
export function lerEnvioReservas(c: any): { ok: true; itens: ItemReservaEnvio[] } | { ok: false; erro: string } {
  const lista = Array.isArray(c?.reservas) ? c.reservas : c?.itens;
  if (!Array.isArray(lista)) return { ok: false, erro: 'reservas precisa ser uma lista' };
  if (lista.length > 3000) return { ok: false, erro: 'reservas demais (máximo 3000)' };
  const itens: ItemReservaEnvio[] = [];
  const vistos = new Set<string>();
  for (const i of lista) {
    const id = txt(i?.id_origem ?? i?.id, 120);
    if (!ID_VISION.test(id) || vistos.has(id)) return { ok: false, erro: `id_origem inválido ou repetido: "${id}"` };
    vistos.add(id);
    const quantidade = qtd(i?.quantidade ?? 1);
    if (quantidade <= 0) continue;
    const expira = txt(i?.expira_em, 40);
    if (expira && Number.isNaN(new Date(expira).getTime())) return { ok: false, erro: `expira_em inválido em "${id}"` };
    const chegada = txt(i?.chegada, 10);
    if (chegada && !DATA_ISO.test(chegada)) return { ok: false, erro: `chegada fora do formato AAAA-MM-DD em "${id}"` };
    const empresa = txt(i?.empresa, 20).toLowerCase();
    const filial: FilialEstoque = (txt(i?.filial, 20).toLowerCase() || empresa) === 'sinop' ? 'sinop' : 'matriz';
    const origem = txt(i?.origem, 20).toLowerCase() || (empresa === 'fae' ? 'fae' : empresa === 'sinop' ? 'sinop_pdf' : '');
    const pedido = txt(i?.pedido_venda, 40);
    itens.push({
      id, tipo: i?.tipo === 'vendido' ? 'vendido' : 'reserva', codigo: txt(i?.codigo_item ?? i?.codigo, 60), origem, filial,
      importacao: i?.importacao === true, descricao: txt(i?.descricao) || (pedido ? `Pedido ${pedido}` : ''), chegada, quantidade,
      cliente: txt(i?.cliente, 200), vendedor: txt(i?.vendedora ?? i?.vendedor, 200), expira_em: expira, pedido_venda: pedido,
    });
  }
  return { ok: true, itens };
}

/** Plano para substituir as reservas ativas pela lista do Vision. `agora` define a validade padrão (5 dias). */
export function planejarReservas(existentes: ReservaExistente[], itensEstoque: ItemParaReserva[], importacoes: ImportacaoParaReserva[], itens: ItemReservaEnvio[], agora: Date): PlanoReservas {
  const plano: PlanoReservas = { gravar: [], substituir: [], sem_item: [] };
  const porChave = new Map<string, string>();
  const porCodigoFilial = new Map<string, string>();
  for (const e of itensEstoque) {
    const cod = String(e.code || '').trim().toUpperCase();
    if (!cod) continue;
    const br = String(e.branch || 'matriz').toLowerCase();
    porChave.set(`${cod}|${String(e.source || '').toLowerCase()}|${br}`, e.id);
    if (!porCodigoFilial.has(`${cod}|${br}`)) porCodigoFilial.set(`${cod}|${br}`, e.id);
  }
  const ids = new Set<string>();
  for (const i of itens) {
    const id = idReservaVision(i.id);
    ids.add(id);
    const dados: Record<string, any> = {
      quantity_reserved: i.quantidade, status: 'active', kind: i.tipo, seller_name: i.vendedor || 'Roder Vision',
      client_name: i.cliente, item_code: i.codigo, item_description: i.descricao, origem_envio: 'roder_vision', id_vision: i.id,
      is_external: false, pedido_venda: i.pedido_venda || null,
    };
    const validade = i.tipo === 'vendido' ? new Date(agora.getTime() + 80 * 365 * 864e5)
      : i.expira_em ? new Date(i.expira_em) : new Date(agora.getTime() + 5 * 864e5);
    dados.expires_at = validade;
    if (i.importacao) {
      const d = normDesc(i.descricao);
      const codI = String(i.codigo || '').trim().toUpperCase();
      const imp = (codI ? importacoes.find(x => String((x as any).code || '').trim().toUpperCase() === codI) : undefined)
        ?? importacoes.find(x => normDesc(String(x.description || '')) === d && (!i.chegada || (x.chegada_iso || '') === i.chegada))
        ?? importacoes.find(x => normDesc(String(x.description || '')) === d);
      dados.is_import_fae = true;
      dados.stock_imports_fae_id = imp?.id ?? null;
      if (!imp) plano.sem_item.push(i.id);
    } else {
      const cod = i.codigo.trim().toUpperCase();
      const alvo = porChave.get(`${cod}|${i.origem}|${i.filial}`) ?? porCodigoFilial.get(`${cod}|${i.filial}`);
      dados.stock_item_id = alvo ?? null;
      if (!alvo) plano.sem_item.push(i.id);
    }
    plano.gravar.push({ id, dados });
  }
  for (const r of existentes) if (r.status === 'active' && !ids.has(r.id)) plano.substituir.push(r.id);
  return plano;
}
