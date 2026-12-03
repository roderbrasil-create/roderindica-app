// CRM -> Indica: recebe o andamento da indicação (POST /api/crm/eventos) e aplica na indicação.
// As regras de cada evento estão em src/lib/crmEventos.ts (funções puras); aqui ficam a assinatura,
// a idempotência (crm_eventos/{id}), a leitura do contexto e a gravação numa transação.
// Documentação: docs/integracao-crm.md
//
// Códigos de resposta (o CRM reenvia em 5xx, até 8 vezes):
//   503 integração desligada (CRM_ATIVO) ou CRM_SEGREDO ausente
//   401 assinatura inválida, ausente ou timestamp com mais de 5 minutos de diferença
//   400 corpo que não é JSON ou sem id, evento e id_externo
//   200 aplicado, ignorado (com o motivo) ou repetido; erro transitório do banco: 500
import { podeReceberDoCrm, type ConfigCrm } from '../src/lib/crmIntegracao';
import { EVENTOS_CRM, idSeguroEvento, mesclarDadosCrm, textoDaMensagem, vendedoraDaMensagem, parceiroEhPessoa, planejarEvento, type EventoCrm, type Plano } from '../src/lib/crmEventos';
import { normalizarItensCrm } from '../src/lib/crmFaturamento';
import { montarEmailParceiroCrm, montarEmailPedidoVision } from '../src/lib/emailParceiroCrm';
import { verificarAssinaturaCrm } from './crmAssinatura';

export type DepsEventosCrm = {
  db: any;
  arrayUnion: (...v: any[]) => any;
  config: () => ConfigCrm;
  agora?: () => Date;
  log?: (...a: any[]) => void;
  // e-mail ao parceiro (opcional): falha aqui nunca desfaz o evento já gravado
  enviarEmail?: (to: string, subject: string, html: string) => Promise<void>;
};

export type RespostaCrm = { status: number; body: any };

const ID_SIMPLES = /^[A-Za-z0-9_-]{1,128}$/;
const docIdEvento = idSeguroEvento;
// eventos que mexem em status ou dinheiro: parceiro_id é obrigatório e tem de ser o da indicação
const EVENTOS_COM_VINCULO = ['pedido.faturado', 'pedido.lancado', 'negocio.ganho', 'negocio.perdido', 'indicacao.aceita', 'indicacao.recusada', 'pedido.cancelado'];
const norm = (v: any) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9@._]+/g, ' ').trim();

const PAPEIS_GESTAO_VENDA = ['admin', 'manager'];
const PAPEIS_CONFERENCIA = ['admin', 'manager', 'financial', 'finance'];

// ---------- Contexto ----------
async function catalogoDosItens(db: any, itensBrutos: any): Promise<Record<string, { is_commissionable?: boolean }>> {
  const codigos = Array.from(new Set(normalizarItensCrm(itensBrutos).map(i => i.code).filter(Boolean)));
  const out: Record<string, { is_commissionable?: boolean }> = {};
  for (const code of codigos) {
    const s = await db.collection('registered_products').where('code', '==', code).get();
    if (!s.empty) {
      // cadastro repetido do código: basta um dizer que NÃO conta para não contar; ausente = conta
      const flags = s.docs.map((d: any) => (d.data() || {}).is_commissionable);
      out[code] = { is_commissionable: flags.includes(false) ? false : undefined };
    }
  }
  return out;
}

async function nomesDeOutrosParceiros(db: any, uidDoDono: string): Promise<string[]> {
  const s = await db.collection('users').where('role', '==', 'external_seller').get();
  return s.docs.filter((d: any) => d.id !== uidDoDono).map((d: any) => String(d.data()?.name || '')).filter(Boolean);
}

export async function resolverVendedora(db: any, d: any): Promise<{ uid?: string; name: string; email?: string | null } | null> {
  const v = d?.vendedora ?? d?.vendedora_nome ?? d?.responsavel;
  const nome = String(typeof v === 'string' ? v : v?.nome ?? v?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const email = String(d?.vendedora_email ?? (typeof v === 'object' ? v?.email : '') ?? '').trim().toLowerCase();
  const uid = String(d?.vendedora_uid ?? (typeof v === 'object' ? v?.uid : '') ?? '').trim();
  const dePerfil = (id: string, u: any) => ({ uid: id, name: String(u?.name || nome), email: u?.email || null });
  if (uid && ID_SIMPLES.test(uid)) {
    const s = await db.collection('users').doc(uid).get();
    if (s.exists && s.data()?.status !== 'inactive') return dePerfil(s.id, s.data());
  }
  if (email) {
    const s = await db.collection('users').where('email', '==', email).get();
    const achado = s.docs.find((x: any) => x.data()?.status !== 'inactive');
    if (achado) return dePerfil(achado.id, achado.data());
  }
  if (nome) {
    const alvo = norm(nome);
    const s = await db.collection('users').where('role', '==', 'internal_seller').get();
    const achados = s.docs.filter((x: any) => norm(x.data()?.name) === alvo && x.data()?.status !== 'inactive');
    if (achados.length === 1) return dePerfil(achados[0].id, achados[0].data());
    return { name: nome }; // sem cadastro casando: o nome vale para o texto, mas não vira dona da indicação
  }
  return null;
}

async function usuariosPorPapel(db: any, papeis: string[]): Promise<string[]> {
  const s = await db.collection('users').where('role', 'in', papeis).get();
  return s.docs.filter((d: any) => (d.data()?.status ?? 'active') === 'active').map((d: any) => d.id);
}

async function enviarNotificacoes(deps: DepsEventosCrm, ind: any, plano: Plano, vendedoraUid: string | null | undefined, agora: Date) {
  const { db } = deps;
  const link = '/indicacoes';
  for (const n of plano.notificacoes) {
    try {
      const destinos: string[] = n.para === 'parceiro' ? [String(ind.external_seller_uid || '')]
        : n.para === 'vendedora' ? [String(vendedoraUid || '')]
        : await usuariosPorPapel(db, plano.conferencia ? PAPEIS_CONFERENCIA : PAPEIS_GESTAO_VENDA);
      for (const uid of Array.from(new Set(destinos.filter(Boolean)))) {
        await db.collection('notifications').add({ user_uid: uid, title: n.titulo, message: n.mensagem, type: n.tipo, read: false, link, created_at: agora.toISOString(), origem: 'crm' });
      }
      if (n.emailEquipe && deps.enviarEmail) {
        try {
          // vendedora responsável, mais admin e gerência (Gislene, Jeferson e Luana) e a lista de gerentes das configurações
          const destinos = new Set<string>();
          for (const papel of PAPEIS_GESTAO_VENDA) {
            const us = await db.collection('users').where('role', '==', papel).get();
            for (const u of us.docs) { const e = String(u.data()?.email || '').trim().toLowerCase(); if (e && (u.data()?.status ?? 'active') === 'active') destinos.add(e); }
          }
          const cfgN = (await db.collection('settings').doc('notifications').get()).data() || {};
          for (const e of String(cfgN.manager_emails || '').split(',')) if (e.trim()) destinos.add(e.trim().toLowerCase());
          let vendedoraNome = String(ind.internal_seller_name || '');
          let emailVendedora = String(ind.internal_seller_email || '').trim();
          if (!emailVendedora && ind.internal_seller_uid) {
            const v = (await db.collection('users').doc(String(ind.internal_seller_uid)).get()).data() || {};
            emailVendedora = String(v.email || '').trim(); vendedoraNome = vendedoraNome || String(v.name || '');
          }
          if (emailVendedora) destinos.add(emailVendedora.toLowerCase());
          const m = montarEmailPedidoVision({ cliente: ind.client_name || ind.company_name || 'cliente', pedido: n.emailEquipe.pedido, vendedora: vendedoraNome });
          for (const para of destinos) {
            try { await deps.enviarEmail(para, m.assunto, m.html); } catch (e: any) { (deps.log || console.error)('[CRM-EVENTOS] E-mail do pedido não saiu:', e?.message); }
          }
        } catch (e: any) {
          (deps.log || console.error)('[CRM-EVENTOS] E-mail do pedido não saiu:', e?.message);
        }
      }
      if (n.para === 'parceiro' && n.email && deps.enviarEmail && ind.external_seller_uid) {
        try {
          const u = (await db.collection('users').doc(String(ind.external_seller_uid)).get()).data() || {};
          const destino = String(u.email || '').trim();
          const cfg = (await db.collection('settings').doc('notifications').get()).data() || {};
          const ligado = cfg.status_change_partner !== false;
          // parceiro de celular não tem caixa de e-mail de verdade (mesma regra de notifyStatusChange)
          if (destino && !destino.includes('@mobile.') && ligado) {
            const m = montarEmailParceiroCrm(n.email.tipo, { parceiro: u.name, cliente: ind.client_name || ind.company_name, produto: ind.product_name, motivo: n.email.motivo });
            await deps.enviarEmail(destino, m.assunto, m.html);
          }
        } catch (e: any) {
          (deps.log || console.error)('[CRM-EVENTOS] E-mail ao parceiro não saiu:', e?.message);
        }
      }
    } catch (e: any) {
      // a indicação já foi gravada; aviso que não saiu não pode virar reenvio do evento
      (deps.log || console.error)('[CRM-EVENTOS] Notificação não enviada:', e?.message);
    }
  }
}

// ---------- Processamento ----------
export async function processarEventoCrm(deps: DepsEventosCrm, ev: EventoCrm): Promise<RespostaCrm> {
  const { db } = deps;
  const log = deps.log || console.log;
  const agora = deps.agora ? deps.agora() : new Date();
  const eventoRef = db.collection('crm_eventos').doc(docIdEvento(ev.id));

  const anterior = await eventoRef.get();
  if (anterior.exists && anterior.data()?.processado_em) return { status: 200, body: { ok: true, duplicado: true } };

  // Nunca sobrescreve um registro 'aplicado' com 'ignorado' (corrida entre dois envios do mesmo id).
  const registrar = async (resultado: 'aplicado' | 'ignorado', motivo: string | undefined, plano?: Plano) => {
    let dadosGravados: string | null = null;
    try { const j = JSON.stringify(ev.dados ?? null); dadosGravados = j.length > 20000 ? `${j.slice(0, 20000)}…` : j; } catch { /* sem dados */ }
    // reprocessar algo que já tinha sido aplicado (registro perdido) é "aplicado", não "ignorado"
    const final = resultado === 'ignorado' && motivo === 'ja_aplicado' ? 'aplicado' : resultado;
    const doc = {
      id: ev.id, evento: ev.evento, id_externo: ev.id_externo, parceiro_id: ev.parceiro_id ?? null,
      resultado: final, motivo: motivo ?? null, processado_em: agora.toISOString(), em: ev.em ?? null, dados: dadosGravados,
      ...(plano?.conferencia ? { conferencia: plano.conferencia } : {}),
      ...(plano?.substituiu ? { substituiu: plano.substituiu } : {}),
    };
    try {
      await eventoRef.create(doc);
    } catch (e: any) {
      if (!(e?.code === 6 || /ALREADY_EXISTS|already exists/i.test(String(e?.message)))) throw e;
      const atual = (await eventoRef.get()).data() || {};
      if (atual.resultado === 'aplicado' || final === 'ignorado') return; // o primeiro registro 'aplicado' vale
      await eventoRef.set(doc);
    }
  };

  if (!(EVENTOS_CRM as readonly string[]).includes(ev.evento)) {
    await registrar('ignorado', 'evento_desconhecido');
    return { status: 200, body: { ok: true, resultado: 'ignorado', motivo: 'evento_desconhecido' } };
  }

  const indRef = db.collection('indications').doc(ev.id_externo);
  const previa = await indRef.get();
  if (!previa.exists) {
    await registrar('ignorado', 'indicacao_nao_encontrada');
    log(`[CRM-EVENTOS] ${ev.evento} ${ev.id}: indicação ${ev.id_externo} não existe.`);
    return { status: 200, body: { ok: true, resultado: 'ignorado', motivo: 'indicacao_nao_encontrada' } };
  }
  const indPrevia = previa.data() || {};
  const donoUid = String(indPrevia.external_seller_uid || '');
  // O evento é de outro parceiro que não o da indicação: não aplica (evita trocar andamento de lugar).
  const parceiroDoEvento = String(ev.parceiro_id ?? '');
  const diverge = EVENTOS_COM_VINCULO.includes(ev.evento)
    ? parceiroDoEvento !== donoUid                      // dinheiro/status: presente e igual (ou os dois vazios)
    : !!(parceiroDoEvento && donoUid && parceiroDoEvento !== donoUid);
  if (diverge) {
    await registrar('ignorado', 'parceiro_diferente');
    log(`[CRM-EVENTOS] ${ev.evento} ${ev.id}: parceiro_id do evento difere do da indicação ${ev.id_externo}.`);
    return { status: 200, body: { ok: true, resultado: 'ignorado', motivo: 'parceiro_diferente' } };
  }

  // Contexto fora da transação (leituras que não dependem da versão atual da indicação)
  const d = ev.dados && typeof ev.dados === 'object' ? ev.dados : {};
  const parceiro = parceiroEhPessoa(indPrevia) ? ((await db.collection('users').doc(donoUid).get()).data() || null) : null;
  const vendedora = ev.evento === 'indicacao.aceita' ? await resolverVendedora(db, { ...d, ...(d.vendedora || d.vendedora_nome ? {} : { vendedora_nome: vendedoraDaMensagem(ev) }) }) : null;
  const textoLivre = ['indicacao.recusada', 'negocio.perdido', 'negocio.etapa'].includes(ev.evento);
  const nomesOutrosParceiros = textoLivre ? await nomesDeOutrosParceiros(db, donoUid) : [];
  const catalogo = ['pedido.lancado', 'pedido.faturado'].includes(ev.evento) ? await catalogoDosItens(db, d.itens) : {};

  const commRef = db.collection('commissions').doc(ev.id_externo);
  const feito = await db.runTransaction(async (tx: any) => {
    const s = await tx.get(indRef);
    if (!s.exists) return { plano: null as Plano | null, ind: null as any };
    const ind = { id: s.id, ...s.data() };
    let comissaoExistente = false;
    if (ev.evento === 'pedido.faturado') {
      const c = await tx.get(commRef);
      const legado = await tx.get(db.collection('commissions').where('indication_id', '==', ev.id_externo));
      comissaoExistente = c.exists || !legado.empty;
    }
    const plano = planejarEvento(ind, ev, { agora, parceiro, vendedora, nomesOutrosParceiros, catalogo, comissaoExistente });
    if (plano.resultado === 'aplicado') {
      tx.update(indRef, {
        ...plano.campos,
        ...(plano.historico.length ? { negotiation_history: deps.arrayUnion(...plano.historico) } : {}),
      });
      if (plano.comissao) tx.set(commRef, plano.comissao);
    }
    return { plano, ind };
  });

  if (!feito.plano) {
    await registrar('ignorado', 'indicacao_nao_encontrada');
    return { status: 200, body: { ok: true, resultado: 'ignorado', motivo: 'indicacao_nao_encontrada' } };
  }
  const { plano, ind } = feito;
  if (plano.resultado === 'aplicado') await enviarNotificacoes(deps, ind, plano, vendedora?.uid, agora);
  else log(`[CRM-EVENTOS] ${ev.evento} ${ev.id} ignorado (${plano.motivo}) na indicação ${ev.id_externo}.`);
  await registrar(plano.resultado, plano.motivo, plano);
  return { status: 200, body: { ok: true, resultado: plano.resultado, ...(plano.motivo ? { motivo: plano.motivo } : {}), ...(plano.conferencia ? { aguardando_conferencia: true } : {}) } };
}

// ---------- Requisição ----------
export async function tratarRequisicaoCrm(deps: DepsEventosCrm, req: { headers: Record<string, any>; corpo: Buffer }): Promise<RespostaCrm> {
  const cfg = deps.config();
  if (!podeReceberDoCrm(cfg)) return { status: 503, body: { ok: false, error: 'Integração com o CRM desligada ou sem segredo configurado.' } };

  const h = (n: string) => { const v = req.headers[n]; return Array.isArray(v) ? v[0] : v; };
  const ver = verificarAssinaturaCrm({ segredo: cfg.segredo, timestamp: h('x-roder-timestamp'), assinatura: h('x-roder-assinatura'), corpo: req.corpo, agora: deps.agora ? deps.agora() : undefined });
  if (!ver.ok) return { status: ver.status, body: { ok: false, error: 'Assinatura inválida.' } };

  let json: any;
  try { json = JSON.parse(req.corpo.toString('utf8')); } catch { return { status: 400, body: { ok: false, error: 'Corpo não é JSON.' } }; }
  const id = typeof json?.id === 'string' ? json.id.trim() : '';
  const evento = typeof json?.evento === 'string' ? json.evento.trim() : '';
  const idExterno = typeof json?.id_externo === 'string' ? json.id_externo.trim() : '';
  if (!id || id.length > 200 || !evento || !ID_SIMPLES.test(idExterno)) return { status: 400, body: { ok: false, error: 'Faltam id, evento ou id_externo válidos.' } };

  try {
    return await processarEventoCrm(deps, {
      id, evento, id_externo: idExterno,
      em: typeof json.em === 'string' ? json.em : undefined,
      parceiro_id: json.parceiro_id == null ? null : String(json.parceiro_id),
      status: typeof json.status === 'string' ? json.status : undefined,
      mensagem: typeof json.mensagem === 'string' ? json.mensagem.slice(0, 500) : undefined,
      dados: mesclarDadosCrm(json),
    });
  } catch (e: any) {
    // Erro transitório (banco): 5xx para o CRM reenviar. Nada foi marcado como processado.
    (deps.log || console.error)('[CRM-EVENTOS] Erro ao processar:', e?.message);
    return { status: 500, body: { ok: false, error: 'Erro ao processar. Reenvie.' } };
  }
}

// Precisa ser registrada ANTES do express.json() global do server.ts: a assinatura é do corpo cru.
export function registrarRotaEventosCrm(app: any, express: any, deps: DepsEventosCrm) {
  app.post('/api/crm/eventos', express.raw({ type: () => true, limit: '2mb' }), async (req: any, res: any) => {
    const r = await tratarRequisicaoCrm(deps, { headers: req.headers, corpo: Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0) });
    res.setHeader('Cache-Control', 'no-store');
    res.status(r.status).json(r.body);
  });
}

// ---------- Cancelamento de pedido vencido (24 horas sem pedido novo) ----------
// Roda a cada 15 minutos (server.ts). Faz o mesmo que o botão de estorno da Central de Negociações:
// marca estornado_em, apaga a comissão (a menos que já esteja paga), devolve a baixa de estoque e volta o status.
export async function rodarCancelamentosPendentes(deps: DepsEventosCrm & { incremento: (n: number) => any }): Promise<{ estornados: number; conferir: number }> {
  const { db } = deps;
  const agora = deps.agora ? deps.agora() : new Date();
  const log = deps.log || console.log;
  const snap = await db.collection('indications').where('crm_cancelamento_pendente.efetivar_em', '<=', agora.toISOString()).limit(50).get();
  let estornados = 0, conferir = 0;
  for (const d of snap.docs) {
    const ind = { id: d.id, ...d.data() } as any;
    const pend = ind.crm_cancelamento_pendente;
    if (!pend) continue;
    const ref = db.collection('indications').doc(d.id);
    const nomeCli = ind.client_name || 'cliente';
    const historico = (texto: string) => ({ id: `crm-cancel-${String(pend.evento_id || d.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60)}`, type: 'status_change', author_name: 'CRM Roder', created_at: agora.toISOString(), content: texto, attachments: [] });
    const avisarGestao = async (titulo: string, mensagem: string) => {
      for (const uid of await usuariosPorPapel(db, PAPEIS_CONFERENCIA)) await db.collection('notifications').add({ user_uid: uid, title: titulo, message: mensagem, type: 'warning', read: false, link: '/indicacoes', created_at: agora.toISOString(), origem: 'crm' });
    };
    try {
      if (ind.status !== 'sold') {
        // só lançada: apenas encerra o pendente
        await ref.update({ crm_cancelamento_pendente: null, updated_at: agora.toISOString(), negotiation_history: deps.arrayUnion(historico(`Pedido ${pend.pedido || ''} cancelado no ERP e sem pedido novo em 24 horas. Carregue o pedido certo quando ele sair.`)) });
        await avisarGestao('Pedido cancelado sem substituto', `${nomeCli}: o pedido ${pend.pedido || ''} foi cancelado no ERP e não veio pedido novo em 24 horas.`);
        estornados++;
        continue;
      }
      const comissoes = await db.collection('commissions').where('indication_id', '==', d.id).get();
      const direta = await db.collection('commissions').doc(d.id).get();
      const docsComissao = [...comissoes.docs, ...(direta.exists ? [direta] : [])];
      if (docsComissao.some((c: any) => c.data()?.status === 'paid')) {
        // comissão já paga: não mexe sozinho
        await ref.update({ crm_cancelamento_pendente: null, updated_at: agora.toISOString(), negotiation_history: deps.arrayUnion(historico(`Pedido ${pend.pedido || ''} cancelado no ERP, mas a comissão já foi paga: conferência manual.`)) });
        await avisarGestao('Cancelamento com comissão paga', `${nomeCli}: o pedido ${pend.pedido || ''} foi cancelado no ERP, mas a comissão já está paga. Confira à mão.`);
        conferir++;
        continue;
      }
      // primeiro só a marca de estorno (a correção automática de comissão nunca recria comissão com estornado_em)
      await ref.update({ estornado_em: agora.toISOString(), updated_at: agora.toISOString() });
      for (const c of docsComissao) await c.ref.delete();
      const baixas = await db.collection('stock_sales').where('indication_id', '==', d.id).get();
      for (const b of baixas.docs) {
        // lê, devolve ao estoque e apaga a baixa na mesma transação: repetir não devolve duas vezes
        await db.runTransaction(async (tx: any) => {
          const atual = await tx.get(b.ref);
          if (!atual.exists) return;
          const dados = atual.data() || {};
          const qtd = Number(dados.quantity_sold) || 0;
          const itemRef = dados.stock_item_id && qtd > 0 ? db.collection('stock_items').doc(dados.stock_item_id) : null;
          const item = itemRef ? await tx.get(itemRef) : null;
          if (itemRef && item?.exists) tx.update(itemRef, { quantity: deps.incremento(qtd), updated_at: agora.toISOString() });
          tx.delete(b.ref);
        });
      }
      // só agora a venda sai de faturada
      await ref.update({
        status: 'negotiating', sale_value: 0, commission_value: 0, commissionable_value: 0, standard_seller_commission_value: 0, invoice_url: '',
        crm_cancelamento_pendente: null, updated_at: agora.toISOString(),
        negotiation_history: deps.arrayUnion(historico(`ESTORNO DE FATURAMENTO: o pedido ${pend.pedido || ''} foi cancelado no ERP e não veio pedido novo em 24 horas. O status voltou para Negociação e a comissão e a baixa de estoque foram revertidas.`)),
      });
      await avisarGestao('Faturamento estornado pelo ERP', `${nomeCli}: pedido ${pend.pedido || ''} cancelado no ERP sem pedido novo em 24 horas. Faturamento estornado automaticamente.`);
      estornados++;
    } catch (e: any) {
      log('[CRM-ESTORNO] Falha no estorno de', d.id, e?.message);
    }
  }
  return { estornados, conferir };
}
