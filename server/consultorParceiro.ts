// CONSULTOR DO PARCEIRO: link pessoal sem senha e indicação pela conversa.
//
// O parceiro (indicador) recebe um link só dele: roderindica.com/consultor?p=<token>.
// O token mora SÓ aqui no servidor (consultor_links/{token}, fechado para o navegador) e aponta para
// o cadastro dele em users. Ele NÃO fica em users/{uid}: esse documento a equipe inteira lê pelas
// regras do Firestore, e quem lesse o token falaria em nome do parceiro. Só parceiro externo
// (external_seller) recebe link. Gerar um novo desliga o anterior. O navegador do parceiro não tem login: tudo que ele faz em
// nome dele (indicar, gerar link para o cliente) passa por estas rotas, que conferem o token.
// Quem está logado no app usa o próprio login (o token do Firebase vale mais que o link).
import crypto from 'crypto';
import { Transform, pipeline } from 'stream';
import { videoDoEquipamento } from '../src/lib/videoEquipamento';
import { donoDoLinkCurto } from './linkCurtoDono';
import {
  PAPEIS_QUE_INDICAM, TOKEN_LINK_VALIDO, lerCidadeUf, primeiroNome, validarDocumento, rotuloDocumento, validarTelefoneBR,
} from '../src/lib/consultorIndicar';

export type Quem = { uid: string; email: string; role: string } | null;

export interface DepsConsultorParceiro {
  db: any;
  quemChama: (req: any) => Promise<Quem>;
  passouLimite: (chave: string, max: number, janelaMs: number) => boolean;
  ipDe: (req: any) => string;
  criarLinkCurto: (uid: string, pid: string, mid: string) => Promise<string | null>;
  enviarEmail?: (to: string, subject: string, html: string) => Promise<any>;
  agora?: () => Date;
  // FieldValue.delete() do Firestore: apaga o token antigo que versões anteriores gravavam em users/{uid}
  campoApagado?: () => any;
  // Arquivo do Storage do projeto para "Enviar o vídeo": tipo, tamanho e o fluxo de leitura (nulo se não existe)
  abrirArquivoStorage?: (bucket: string, caminho: string) => Promise<{ contentType: string; tamanho: number; stream: any } | null>;
  // "Mandar tudo de uma vez": a IA lê o texto, o print ou o PDF e devolve os campos da indicação (nunca inventa)
  extrairIndicacao?: (texto: string, anexos: { mime: string; base64: string }[]) => Promise<any>;
  // Guarda um anexo da indicação no Storage do projeto e devolve o link (com token de download)
  salvarAnexo?: (caminho: string, bytes: Buffer, mime: string) => Promise<string>;
}

// Anexos da indicação feita pela conversa: foto, print, vídeo, PDF ou áudio. Limites do que o servidor aceita.
export const ANEXOS_MAX = 8;
export const ANEXO_MAX_BYTES = 30 * 1024 * 1024;
export const ANEXO_TIPOS = /^(image\/(jpeg|png|webp|gif|heic|heif)|video\/(mp4|quicktime|webm|3gpp|x-m4v)|audio\/[a-z0-9.+-]+|application\/pdf)$/;
export function nomeSeguroDoAnexo(nome: string): string {
  const base = String(nome || 'arquivo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^\.+/, '').slice(-80);
  return base || 'arquivo';
}
export interface AnexoRecebido { nome: string; mime: string; base64: string }
// Confere a lista de anexos do pedido; devolve a lista limpa ou o motivo da recusa
export function lerAnexos(bruto: any): { ok: true; anexos: AnexoRecebido[] } | { ok: false; erro: string } {
  if (bruto === undefined || bruto === null || bruto === '') return { ok: true, anexos: [] };
  if (!Array.isArray(bruto)) return { ok: false, erro: 'Anexos inválidos.' };
  if (bruto.length > ANEXOS_MAX) return { ok: false, erro: `No máximo ${ANEXOS_MAX} arquivos por indicação.` };
  const anexos: AnexoRecebido[] = [];
  for (const a of bruto) {
    const mime = String(a?.mime || '').toLowerCase().split(';')[0].trim();
    const base64 = String(a?.base64 || '').replace(/^data:[^,]*,/, '');
    if (!ANEXO_TIPOS.test(mime)) return { ok: false, erro: 'Só aceito foto, vídeo, áudio ou PDF.' };
    if (!/^[A-Za-z0-9+/=\s]+$/.test(base64) || base64.length < 8) return { ok: false, erro: 'Arquivo inválido.' };
    if (Math.floor(base64.length * 3 / 4) > ANEXO_MAX_BYTES) return { ok: false, erro: 'Arquivo grande demais (máximo 30 MB cada).' };
    anexos.push({ nome: nomeSeguroDoAnexo(String(a?.nome || '')), mime, base64 });
  }
  return { ok: true, anexos };
}

// "Enviar o vídeo" baixa o arquivo para mandar pelo celular. O Storage do Firebase não libera CORS para
// o navegador, então o download passa por aqui. Só o bucket do projeto e arquivos do banco (db-file://):
// sem essa lista o servidor viraria um proxy aberto para qualquer endereço da internet.
export const BUCKETS_VIDEO = ['gen-lang-client-0708423613.firebasestorage.app', 'gen-lang-client-0708423613.appspot.com'];
// Só as pastas onde o catálogo grava vídeo (EnvioDeVideo em src/pages/Catalog.tsx: pasta="product_videos"
// e pasta="model_videos") e a biblioteca de vídeos do consultor (src/pages/VideosConsultor.tsx:
// pasta="consultor_videos"). Fora delas o bucket guarda fotos, fichas e anexos de indicação, que não
// são do parceiro baixar trocando o endereço.
export const PASTAS_VIDEO = ['product_videos/', 'model_videos/', 'consultor_videos/'];
export const MAX_VIDEO_PROXY = 40 * 1024 * 1024; // o mesmo LIMITE_VIDEO_ARQUIVO_MB do navegador
export type AlvoVideo = { tipo: 'storage'; bucket: string; caminho: string } | { tipo: 'banco'; id: string };

export function alvoDoVideo(url: string): AlvoVideo | null {
  const u = String(url || '').trim();
  if (!u || u.length > 2000) return null;
  const banco = u.match(/^db-file:\/\/([A-Za-z0-9_-]{1,128})$/);
  if (banco) return { tipo: 'banco', id: banco[1] };
  let x: URL;
  try { x = new URL(u); } catch { return null; }
  if (x.protocol !== 'https:' || x.username || x.password || x.port) return null;
  let bucket = '';
  let caminho = '';
  try {
    if (x.hostname === 'firebasestorage.googleapis.com') {
      const m = x.pathname.match(/^\/v0\/b\/([^/]+)\/o\/([^/]+)$/);
      if (!m) return null;
      bucket = decodeURIComponent(m[1]);
      caminho = decodeURIComponent(m[2]);
    } else if (x.hostname === 'storage.googleapis.com') {
      const m = x.pathname.match(/^\/([^/]+)\/(.+)$/);
      if (!m) return null;
      bucket = decodeURIComponent(m[1]);
      caminho = decodeURIComponent(m[2]);
    } else return null;
  } catch { return null; }
  if (!BUCKETS_VIDEO.includes(bucket) || !caminho || caminho.length > 500 || /[\u0000-\u001f]/.test(caminho)) return null;
  // "product_videos/../indicacoes/x" ou "product_videos//x" não passam: o caminho tem de ser um arquivo direto da pasta
  if (!PASTAS_VIDEO.some(p => caminho.startsWith(p)) || caminho.split('/').some(t => !t || t === '.' || t === '..')) return null;
  return { tipo: 'storage', bucket, caminho };
}

// Admin e gerentes (Jeferson, Gislene e Luana): só eles geram o link do parceiro
const GESTAO_LINK = ['admin', 'manager'];
// Só o parceiro externo (indicador) tem link pessoal: equipe usa o próprio login
const PAPEL_DO_LINK = 'external_seller';
const EQUIPE = ['admin', 'manager', 'triagem', 'internal_seller', 'financial', 'finance', 'fiscal', 'marketing', 'assistant'];
export const LIMITE_DIA = 20;
// Limites por hora: por dono (uid do login ou do link) e um teto alto por IP, só de segurança
export const LIMITE_IP_HORA = 200;
export const LIMITE_LINK_HORA = 30;
export const LIMITE_INDICACAO_HORA = 30;
export const LIMITE_VIDEO_HORA = 20;

export const novoToken = () => crypto.randomBytes(24).toString('base64url'); // 32 caracteres

const limpaTexto = (t: any, max: number) => String(t ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const escHtml = (t: string) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function criarRotasConsultorParceiro(deps: DepsConsultorParceiro) {
  const { db, quemChama, passouLimite, ipDe } = deps;
  const agora = () => (deps.agora ? deps.agora() : new Date());

  // ---- link pessoal ----------------------------------------------------------------------
  // Links ativos do usuário. Consulta só por uid (sem índice composto) e filtra o "ativo" aqui.
  async function linksAtivosDe(uid: string) {
    const snap = await db.collection('consultor_links').where('uid', '==', uid).get();
    return snap.docs.filter((d: any) => d.data()?.ativo === true)
      .sort((a: any, b: any) => String(b.data()?.criado_em || '').localeCompare(String(a.data()?.criado_em || '')));
  }

  async function linkDoUsuario(uid: string, regenerar: boolean, criadoPor: string): Promise<{ token: string; nome: string } | { erro: number; msg: string }> {
    const userRef = db.collection('users').doc(uid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) return { erro: 404, msg: 'Usuário não encontrado.' };
    const u: any = userSnap.data() || {};
    if (u.role !== PAPEL_DO_LINK) return { erro: 400, msg: 'O link do consultor é só para parceiro externo (indicador).' };
    const iso = agora().toISOString();
    const lote = db.batch();
    // limpeza: versões anteriores gravavam o token em users/{uid}, legível pela equipe
    const limpaUsuario: any = 'consultor_link_token' in u && deps.campoApagado ? { consultor_link_token: deps.campoApagado() } : {};
    const ativos = await linksAtivosDe(uid);
    const atual = ativos.find((d: any) => TOKEN_LINK_VALIDO.test(String(d.id)));
    if (!regenerar && atual) {
      if (Object.keys(limpaUsuario).length) { lote.set(userRef, limpaUsuario, { merge: true }); await lote.commit(); }
      return { token: String(atual.id), nome: u.name || '' };
    }
    const token = novoToken();
    // gerar um novo desliga TODOS os anteriores (não só o último)
    for (const d of ativos) lote.set(db.collection('consultor_links').doc(d.id), { ativo: false, desativado_em: iso }, { merge: true });
    lote.set(db.collection('consultor_links').doc(token), { uid, nome: u.name || '', criado_em: iso, criado_por: criadoPor, ativo: true });
    lote.set(userRef, { ...limpaUsuario, consultor_link_em: iso }, { merge: true });
    await lote.commit();
    return { token, nome: u.name || '' };
  }

  // Dono de um token ativo, parceiro externo com o cadastro ativo. Nulo para desconhecido, desligado,
  // inativo ou de outro papel. Vale só consultor_links: o token antigo em users/{uid} não autentica.
  async function donoDoToken(token: string) {
    if (!TOKEN_LINK_VALIDO.test(token)) return null;
    const l = await db.collection('consultor_links').doc(token).get();
    if (!l.exists) return null;
    const ld: any = l.data() || {};
    if (ld.ativo !== true || !ld.uid) return null;
    const u = await db.collection('users').doc(String(ld.uid)).get();
    if (!u.exists) return null;
    const ud: any = u.data() || {};
    if (ud.status !== 'active' || ud.role !== PAPEL_DO_LINK) return null;
    return { uid: String(ld.uid), nome: String(ud.name || ''), email: String(ud.email || '').toLowerCase(), role: PAPEL_DO_LINK };
  }

  // Quem está pedindo: o login (se houver) vale mais que o link
  async function donoDoPedido(req: any): Promise<{ uid: string; nome: string; email: string; role: string; via: 'login' | 'link' } | { erro: number; msg: string }> {
    const q = await quemChama(req);
    if (q) {
      const u = await db.collection('users').doc(q.uid).get();
      const ud: any = u.exists ? u.data() : null;
      const role = q.role || String(ud?.role || '');
      if (!ud || ud.status !== 'active' || !PAPEIS_QUE_INDICAM.includes(role)) return { erro: 403, msg: 'Seu cadastro não pode fazer indicações por aqui.' };
      return { uid: q.uid, nome: String(ud.name || q.email || ''), email: String(ud.email || q.email || '').toLowerCase(), role, via: 'login' };
    }
    const dono = await donoDoToken(String(req.body?.p || req.query?.p || ''));
    if (!dono) return { erro: 401, msg: 'Seu link não vale mais. Peça um novo ao comercial da Roder.' };
    return { ...dono, via: 'link' };
  }

  // POST /api/consultor/links/:uid  { novo?: boolean }  (admin e gerentes)
  async function rotaLink(req: any, res: any) {
    try {
      const q = await quemChama(req);
      if (!q || !GESTAO_LINK.includes(q.role)) return res.status(403).json({ error: 'Só a gestão comercial gera o link do parceiro.' });
      const uid = String(req.params?.uid || '');
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) return res.status(400).json({ error: 'Usuário inválido.' });
      if (passouLimite(`conslink:${q.uid}`, 60, 60 * 60 * 1000)) return res.status(429).json({ error: 'Muitos pedidos. Espere alguns minutos.' });
      const r = await linkDoUsuario(uid, req.body?.novo === true, q.uid);
      if ('erro' in r) return res.status(r.erro).json({ error: r.msg });
      res.json({ ok: true, token: r.token, caminho: `/consultor?p=${r.token}`, nome: r.nome, primeiroNome: primeiroNome(r.nome) });
    } catch {
      res.status(500).json({ error: 'Não consegui gerar o link.' });
    }
  }

  // GET /api/consultor/parceiros  (admin e gerência logados): parceiros ativos, para indicar em nome de um deles
  async function rotaParceiros(req: any, res: any) {
    try {
      const q = await quemChama(req);
      if (!q || !GESTAO_LINK.includes(q.role)) return res.status(403).json({ error: 'Só a gestão comercial vê a lista de parceiros.' });
      const snap = await db.collection('users').where('role', '==', PAPEL_DO_LINK).get();
      const lista = snap.docs.map((d: any) => ({ uid: d.id, nome: String(d.data()?.name || ''), status: d.data()?.status }))
        .filter((u: any) => u.status === 'active' && u.nome)
        .sort((a: any, b: any) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map(({ uid, nome }: any) => ({ uid, nome }));
      res.setHeader?.('Cache-Control', 'no-store');
      res.json({ ok: true, parceiros: lista });
    } catch {
      res.status(500).json({ error: 'Não consegui listar os parceiros.' });
    }
  }

  // GET /api/consultor/parceiro/:token  (público: só o nome)
  async function rotaResolver(req: any, res: any) {
    try {
      if (passouLimite(`consparc-ip:${ipDe(req)}`, 40, 15 * 60 * 1000)) return res.status(429).json({ error: 'Muitas tentativas. Espere alguns minutos.' });
      const dono = await donoDoToken(String(req.params?.token || ''));
      if (!dono) return res.status(404).json({ error: 'Link não encontrado.' });
      res.setHeader?.('Cache-Control', 'no-store');
      res.json({ ok: true, nome: dono.nome, primeiroNome: primeiroNome(dono.nome) });
    } catch {
      res.status(500).json({ error: 'Erro ao abrir o link.' });
    }
  }

  // POST /api/consultor/link-cliente  { p?, pid, mid }  -> { codigo }
  async function rotaLinkCliente(req: any, res: any) {
    try {
      // o IP é só um teto alto: numa fazenda ou num escritório vários parceiros saem pelo mesmo IP
      if (passouLimite(`conslc-ip:${ipDe(req)}`, LIMITE_IP_HORA, 60 * 60 * 1000)) return res.status(429).json({ error: 'Muitos pedidos. Espere alguns minutos.' });
      const dono = await donoDoPedido(req);
      if ('erro' in dono) return res.status(dono.erro).json({ error: dono.msg });
      if (passouLimite(`conslc:${dono.uid}`, LIMITE_LINK_HORA, 60 * 60 * 1000)) return res.status(429).json({ error: 'Muitos links seguidos. Espere alguns minutos.' });
      const pid = String(req.body?.pid || '').slice(0, 80);
      const mid = String(req.body?.mid || '').slice(0, 80);
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(pid) || (mid && !/^[A-Za-z0-9_.-]{1,80}$/.test(mid))) return res.status(400).json({ error: 'Equipamento inválido.' });
      const p = await db.collection('products').doc(pid).get();
      if (!p.exists) return res.status(404).json({ error: 'Equipamento não encontrado.' });
      // modo olho: admin ou gerência vendo como parceiro (só por login) gera o link no nome dele
      const donoLink = dono.via === 'login'
        ? await donoDoLinkCurto({ uid: dono.uid, role: dono.role }, req.body?.uid, async (u) => {
          const d: any = (await db.collection('users').doc(u).get()).data();
          return !!d && d.status === 'active';
        })
        : dono.uid;
      const codigo = await deps.criarLinkCurto(donoLink, pid, mid);
      if (!codigo) return res.status(500).json({ error: 'Não consegui gerar o link.' });
      res.json({ ok: true, codigo });
    } catch {
      res.status(500).json({ error: 'Não consegui gerar o link.' });
    }
  }

  // Vendedor regional do estado do cliente (o mesmo que a tela de nova indicação escolhe)
  async function regionalDoEstado(uf: string) {
    try {
      const snap = await db.collection('users').where('role', '==', 'vendedor_padrao').where('status', '==', 'active').get();
      const achado = snap.docs.map((d: any) => ({ uid: d.id, ...(d.data() || {}) })).find((u: any) => Array.isArray(u.assigned_regions) && u.assigned_regions.includes(uf));
      return achado || null;
    } catch { return null; }
  }

  // Equipamento: do catálogo (nome conferido aqui) ou escrito pelo parceiro
  async function equipamentoDe(body: any): Promise<{ nome: string; pid: string; mid: string } | null> {
    const pid = String(body?.equipamento?.pid || '').slice(0, 80);
    const mid = String(body?.equipamento?.mid || '').slice(0, 80);
    const escrito = limpaTexto(body?.equipamento?.nome, 120);
    if (pid && /^[A-Za-z0-9_-]{1,80}$/.test(pid)) {
      const p = await db.collection('products').doc(pid).get();
      if (p.exists) {
        const pd: any = p.data() || {};
        const m = mid ? (pd.models || []).find((x: any) => String(x?.id) === mid) : null;
        const nome = m ? `${pd.name} - ${m.name}` : String(pd.name || escrito);
        return { nome: limpaTexto(nome, 160), pid, mid: m ? mid : '' };
      }
    }
    if (escrito.length < 2) return null;
    return { nome: escrito, pid: '', mid: '' };
  }

  async function avisarGestao(titulo: string, mensagem: string) {
    const snap = await db.collection('users').where('role', 'in', ['admin', 'manager', 'triagem']).get();
    const lote = db.batch();
    const iso = agora().toISOString();
    snap.docs.forEach((d: any) => lote.set(db.collection('notifications').doc(), {
      user_uid: d.id, title: titulo, message: mensagem, link: '/indicacoes', type: 'info', read: false, created_at: iso,
    }));
    await lote.commit();
  }

  // Os mesmos e-mails do envio pelo app (src/services/emailService.ts): gestão e confirmação ao parceiro
  async function enviarEmails(dados: any, dono: { nome: string; email: string }, opcoes: { soGestao?: boolean } = {}) {
    if (!deps.enviarEmail) return { ok: false, falhas: ['e-mail não configurado no servidor'], para: '' };
    const obrigatorios = ['gislene@roderbrasil.com.br', 'contato@roderbrasil.com.br', 'roderbrasil@gmail.com', 'luanacamargo@roderbrasil.com.br', 'jeferson@roderbrasil.com.br'];
    let config: any = {};
    try { const s = await db.collection('settings').doc('notifications').get(); config = s.exists ? (s.data() || {}) : {}; } catch { /* usa o padrão */ }
    const lista = String(Array.isArray(config.manager_emails) ? config.manager_emails.join(',') : (config.manager_emails || ''))
      .split(',').map((e: string) => e.trim()).filter(Boolean);
    for (const e of obrigatorios) if (!lista.map(x => x.toLowerCase()).includes(e)) lista.push(e);
    // 11/12/2026: quem está na triagem (ex.: Monali, Luana) recebe sempre, sem depender de alguém lembrar de pôr o e-mail na lista.
    try {
      const tri = await db.collection('users').where('role', '==', 'triagem').get();
      tri.docs.forEach((d: any) => {
        const u: any = d.data() || {};
        const e = String(u.email || '').trim().toLowerCase();
        if (u.status === 'active' && e.includes('@') && !e.endsWith('@mobile.roder.com.br') && !lista.map(x => x.toLowerCase()).includes(e)) lista.push(e);
      });
    } catch (err) { console.warn('[INDICACAO] Não consegui ler a triagem para o e-mail:', (err as any)?.message || err); }
    const corte = dados.client_location.lastIndexOf(' - ');
    const cidade = corte >= 0 ? dados.client_location.slice(0, corte) : dados.client_location;
    const uf = corte >= 0 ? dados.client_location.slice(corte + 3) : '';
    const produto = dados.items?.[0]?.product_name || 'Equipamento';
    const assunto = `🔥 NOVO LEAD CADASTRADO: ${dados.client_name} (via ${dono.nome})`;
    const html = `
      <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #f97316; color: white; padding: 20px; text-align: center;">
          <h2 style="margin: 0; text-transform: uppercase;">Nova Indicação Recebida</h2>
          <p style="margin: 5px 0 0 0; opacity: 0.9;">Um novo negócio foi registrado pela conversa do Consultor Roder por <strong>${escHtml(dono.nome)}</strong></p>
        </div>
        <div style="padding: 24px;">
          <div style="background-color: #fdf2f7; border-left: 4px solid #f97316; padding: 15px; margin-bottom: 20px;">
            <p style="margin: 0; font-weight: bold; color: #7c2d12; font-size: 16px;">CLIENTE: ${escHtml(dados.client_name)}</p>
          </div>
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 8px 0; color: #666; width: 140px;">Origem / Indicador:</td><td style="padding: 8px 0; font-weight: bold; color: #f97316;">${escHtml(dono.nome)}</td></tr>
            <tr><td style="padding: 8px 0; color: #666;">Canal:</td><td style="padding: 8px 0; font-weight: bold;">Conversa do Consultor Roder</td></tr>
            <tr><td style="padding: 8px 0; color: #666;">WhatsApp Cliente:</td><td style="padding: 8px 0; font-weight: bold;">${escHtml(dados.client_phone)}</td></tr>
            <tr><td style="padding: 8px 0; color: #666;">Cidade/UF:</td><td style="padding: 8px 0;">${escHtml(cidade)}/${escHtml(uf)}</td></tr>
            ${dados.client_cnpj ? `<tr><td style="padding: 8px 0; color: #666;">${rotuloDocumento(dados.client_cnpj)}:</td><td style="padding: 8px 0;">${escHtml(dados.client_cnpj)}</td></tr>` : ''}
            <tr><td style="padding: 8px 0; color: #666;">Equipamento:</td><td style="padding: 8px 0; color: #f97316; font-weight: bold;">${escHtml(produto)}</td></tr>
          </table>
          <div style="margin-top: 30px; text-align: center;">
            <a href="https://roderindica.roderbrasil.com.br/triagem" style="background-color: #f97316; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">ACESSAR TRIAGEM NO SISTEMA</a>
          </div>
        </div>
      </div>`;
    const destinos = Array.from(new Map(lista.map(e => [e.toLowerCase(), e])).values());
    const unicos = destinos.join(', ');
    // um e-mail para CADA pessoa: se o servidor recusar um endereço, os outros recebem do mesmo jeito e o registro diz qual falhou
    const nomesEnvio: string[] = [...destinos];
    const envios: Promise<any>[] = destinos.map(e => deps.enviarEmail!(e, assunto, html));
    // no reenvio pela triagem o parceiro não recebe de novo: ele já ganhou a confirmação (ou o problema era só na gestão)
    if (!opcoes.soGestao && dono.email && dono.email.includes('@') && !dono.email.endsWith('@mobile.roder.com.br') && config.confirmation_partner !== false) {
      const htmlParceiro = `
        <div style="font-family: sans-serif; color: #333;">
          <h2 style="color: #eab308;">Olá ${escHtml(dono.nome)},</h2>
          <p>Recebemos com sucesso a sua indicação para <strong>${escHtml(dados.client_name)}</strong>.</p>
          <p>Nossa equipe comercial já foi notificada. Em breve, um de nossos vendedores entrará em contato para dar continuidade ao atendimento.</p>
          <div style="background: #f9f9f9; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #eab308;">
            <p style="margin: 0;"><strong>Equipamento:</strong> ${escHtml(produto)}</p>
            <p style="margin: 5px 0 0 0;"><strong>Status Inicial:</strong> Em Triagem</p>
          </div>
          <p>Você pode acompanhar o andamento no seu painel no sistema <strong>Roder Indica</strong>.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="font-size: 12px; color: #666;">Atenciosamente,<br>Equipe Roder Máquinas</p>
        </div>`;
      nomesEnvio.push(`parceiro ${dono.email}`);
      envios.push(deps.enviarEmail(dono.email, `Confirmação de Recebimento: Sua indicação de ${dados.client_name}`, htmlParceiro));
    }
    const res = await Promise.allSettled(envios);
    const falhas = res.map((r, i) => r.status === 'rejected' ? `${nomesEnvio[i] || 'destinatário'}: ${String((r as any).reason?.message || (r as any).reason || 'erro').slice(0, 160)}` : '').filter(Boolean);
    if (falhas.length) console.error('[INDICACAO] E-mail NÃO enviado:', falhas.join(' | '), '| destinatários da gestão:', unicos);
    return { ok: falhas.length === 0, falhas, para: unicos };
  }

  // POST /api/consultor/indicacao-rascunho  { p?, texto?, anexos?: [{nome, mime, base64}] }
  // Lê o que a pessoa mandou de uma vez (texto, áudio, print, PDF) e devolve os campos para conferir.
  // Não grava nada: quem grava é a rota da indicação, depois que a pessoa confirma o resumo.
  async function rotaRascunho(req: any, res: any) {
    try {
      if (passouLimite(`consrasc-ip:${ipDe(req)}`, 40, 60 * 60 * 1000)) return res.status(429).json({ error: 'Muitos pedidos seguidos. Espere um pouco.' });
      const dono = await donoDoPedido(req);
      if ('erro' in dono) return res.status(dono.erro).json({ error: dono.msg });
      if (passouLimite(`consrasc-h:${dono.uid}`, 30, 60 * 60 * 1000)) return res.status(429).json({ error: 'Muitos pedidos seguidos. Espere um pouco.' });
      if (!deps.extrairIndicacao) return res.status(500).json({ error: 'Leitura automática indisponível.' });
      const texto = limpaTexto(req.body?.texto, 4000);
      const lidos = lerAnexos(req.body?.anexos);
      if (!lidos.ok) return res.status(400).json({ error: lidos.erro });
      // a IA só lê foto, áudio e PDF; vídeo não entra na leitura (segue só como anexo)
      const paraLer = lidos.anexos.filter(a => !a.mime.startsWith('video/')).map(a => ({ mime: a.mime, base64: a.base64 }));
      if (!texto && paraLer.length === 0) return res.status(400).json({ error: 'Mande o texto, o áudio ou o print do cliente.' });
      const r: any = await deps.extrairIndicacao(texto, paraLer);
      const tel = validarTelefoneBR(String(r?.telefone || ''));
      const local = lerCidadeUf(String(r?.cidade || ''));
      const c = String(r?.cnpj || '').trim() ? validarDocumento(String(r.cnpj)) : null;
      const lista = (Array.isArray(r?.equipamentos) ? r.equipamentos : []).map((e: any) => limpaTexto(e, 120)).filter((e: string) => e.length >= 2).slice(0, 6);
      res.json({
        ok: true,
        cliente: limpaTexto(r?.cliente, 120),
        telefone: tel.ok ? tel.formatado : '',
        cidade: local ? `${local.cidade}, ${local.uf}` : '',
        cnpj: c && c.ok ? c.formatado : '',
        equipamentos: lista,
        maquina: limpaTexto(r?.maquina, 120),
        observacao: limpaTexto(r?.observacao, 1500),
      });
    } catch {
      if (!res.headersSent) res.status(500).json({ error: 'Não consegui ler. Tente de novo ou use o passo a passo.' });
    }
  }

  // POST /api/consultor/indicacao
  // { p?, equipamento: { nome, pid?, mid? }, cliente, telefone, cidade (ex. "Sorriso - MT"), cnpj? }
  async function rotaIndicacao(req: any, res: any) {
    try {
      if (passouLimite(`consind-ip:${ipDe(req)}`, LIMITE_IP_HORA, 60 * 60 * 1000)) return res.status(429).json({ error: 'Muitas indicações seguidas. Espere um pouco.' });
      const quem = await donoDoPedido(req);
      if ('erro' in quem) return res.status(quem.erro).json({ error: quem.msg });
      if (passouLimite(`consind-h:${quem.uid}`, LIMITE_INDICACAO_HORA, 60 * 60 * 1000)) return res.status(429).json({ error: 'Muitas indicações seguidas. Espere um pouco.' });
      const b = req.body || {};
      // "Em nome de": só admin e gerência, logados, indicam por um parceiro cadastrado (parceiro não indica por outro)
      let dono = quem;
      const emNomeDe = String(b.em_nome_de || '').trim();
      if (emNomeDe) {
        if (quem.via !== 'login' || !GESTAO_LINK.includes(quem.role)) return res.status(403).json({ error: 'Só a gestão comercial indica em nome de um parceiro.' });
        if (!/^[A-Za-z0-9_-]{1,128}$/.test(emNomeDe)) return res.status(400).json({ error: 'Parceiro inválido.' });
        const pd = await db.collection('users').doc(emNomeDe).get();
        const pu: any = pd.exists ? pd.data() : null;
        if (!pu || pu.status !== 'active' || pu.role !== PAPEL_DO_LINK) return res.status(400).json({ error: 'Esse parceiro não está ativo.' });
        dono = { uid: emNomeDe, nome: String(pu.name || ''), email: String(pu.email || '').toLowerCase(), role: PAPEL_DO_LINK, via: 'login' };
      }
      const cliente = limpaTexto(b.cliente, 120);
      if (cliente.length < 2) return res.status(400).json({ error: 'Informe o nome do cliente ou da fazenda.' });
      const tel = validarTelefoneBR(String(b.telefone || ''));
      if (!tel.ok) return res.status(400).json({ error: 'Telefone inválido. Use DDD e número.' });
      const local = lerCidadeUf(String(b.cidade || ''));
      if (!local) return res.status(400).json({ error: 'Informe a cidade e o estado (UF).' });
      let cnpj = '';
      if (String(b.cnpj || '').trim()) {
        const c = validarDocumento(String(b.cnpj));
        if (!c.ok) return res.status(400).json({ error: 'CPF ou CNPJ inválido.' });
        cnpj = c.formatado;
      }
      const equip = await equipamentoDe(b);
      if (!equip) return res.status(400).json({ error: 'Informe o equipamento.' });
      // junto do principal: kit, ponteira, link, engate (só texto, o vendedor define os códigos depois)
      const extras: string[] = (Array.isArray(b.equipamentos_extras) ? b.equipamentos_extras : [])
        .map((e: any) => limpaTexto(e, 120)).filter((e: string) => e.length >= 2).slice(0, 6);
      const observacao = limpaTexto(b.observacao, 1500);
      const maquina = limpaTexto(b.maquina, 120);
      const lidos = lerAnexos(b.anexos);
      if (!lidos.ok) return res.status(400).json({ error: lidos.erro });
      if (lidos.anexos.length && !deps.salvarAnexo) return res.status(500).json({ error: 'Anexos indisponíveis no momento.' });

      // limite por dono: 20 por dia (conta no banco, vale mesmo depois de reiniciar o servidor)
      const agoraMs = agora().getTime();
      const recentes = await db.collection('indications').where('external_seller_uid', '==', dono.uid).where('origem', '==', 'consultor').get();
      const doDia = recentes.docs.map((d: any) => ({ id: d.id, ...(d.data() || {}) }))
        .filter((d: any) => agoraMs - new Date(d.created_at || 0).getTime() < 24 * 3600_000);
      // toque duplo / reenvio: o mesmo cliente e equipamento nos últimos 10 minutos devolve a mesma indicação
      const repetida = doDia.find((d: any) => d.client_phone === tel.formatado && d.items?.[0]?.product_name === equip.nome &&
        agoraMs - new Date(d.created_at || 0).getTime() < 10 * 60_000);
      if (repetida) return res.json({ ok: true, id: repetida.id, repetida: true });
      if (doDia.length >= LIMITE_DIA || passouLimite(`consind:${dono.uid}`, LIMITE_DIA, 24 * 3600_000)) {
        return res.status(429).json({ error: `Limite de ${LIMITE_DIA} indicações por dia pela conversa. Use o app para mais.` });
      }

      const ehEquipe = EQUIPE.includes(dono.role);
      const ehInterna = dono.role === 'internal_seller' || dono.role === 'triagem';
      const regional: any = await regionalDoEstado(local.uf);
      const iso = agora().toISOString();
      const ref = db.collection('indications').doc();
      const localizacao = `${local.cidade} - ${local.uf}`;
      const descricao = 'Indicação feita pela conversa do Consultor Roder.' +
        (!equip.pid ? ' Equipamento escrito pelo indicador.' : !equip.mid ? ' Modelo a definir com a Roder.' : '') +
        (observacao ? `\n\n${observacao}` : '');
      const dados: any = {
        client_name: cliente,
        client_person_name: cliente,
        client_phone: tel.formatado,
        client_email: '',
        client_cnpj: cnpj,
        client_location: localizacao,
        base_machine: maquina,
        machine_details: '',
        machine_porte: '',
        description: descricao,
        is_icms_contributor: false,
        ai_score: 'hot',
        id: ref.id,
        items: [
          { id: equip.mid ? `model-${equip.mid}` : (equip.pid || 'custom-item'), product_name: equip.nome, quantity: 1 },
          ...extras.map((e, i) => ({ id: `custom-item-${i + 2}`, product_name: e, quantity: 1 })),
        ],
        options: [],
        origin_type: ehEquipe ? 'direct' : 'partner',
        is_client_referral: false,
        referring_client_name: null,
        referring_client_phone: null,
        referring_client_notes: null,
        external_seller_uid: dono.uid,
        external_seller_name: ehEquipe ? `${dono.nome || 'Venda Direta'} (Fábrica)` : (dono.nome || 'Parceiro'),
        external_seller_email: dono.email || null,
        internal_seller_uid: ehInterna ? dono.uid : null,
        internal_seller_name: ehInterna ? dono.nome : null,
        internal_seller_email: ehInterna ? dono.email : null,
        created_by_uid: quem.uid,
        created_by_name: quem.nome || null,
        created_by_role: quem.role || null,
        registered_on_behalf_of_partner: quem.uid !== dono.uid,
        standard_seller_uid: regional?.uid || null,
        standard_seller_name: regional?.name || null,
        standard_seller_commission_rate: regional?.commission_rate || 2,
        standard_seller_commission_enabled: !!regional,
        media_urls: [],
        media_upload_status: 'none',
        status: 'pending',
        negotiation_history: [{
          id: Math.random().toString(36).substring(2, 11),
          type: 'system',
          author_name: dono.nome || 'Sistema',
          created_at: iso,
          content: `Indicação inicial enviada pela conversa do Consultor Roder${dono.via === 'link' ? ' (link pessoal do parceiro)' : ''}.\n\nSOLICITAÇÃO: 1x ${equip.nome}${extras.map(e => `, 1x ${e}`).join('')}${maquina ? `\n\nMÁQUINA: ${maquina}` : ''}${observacao ? `\n\nOBSERVAÇÃO: ${observacao}` : ''}\n\nCLIENTE: ${cliente} | ${tel.formatado} | ${localizacao}${cnpj ? ` | ${rotuloDocumento(cnpj)} ${cnpj}` : ''}`,
          attachments: [],
        }],
        created_at: iso,
        updated_at: iso,
        protection_expires_at: new Date(agoraMs + 60 * 24 * 60 * 60 * 1000).toISOString(),
        origem: 'consultor',
        origem_via: dono.via,
      };
      if (equip.pid) dados.product_id = equip.pid;
      if (equip.mid) dados.model_id = equip.mid;
      // anexos (foto, print, vídeo, PDF): vão para o Storage antes de gravar, para o vendedor receber tudo no e-mail
      if (lidos.anexos.length) {
        const urls: string[] = [];
        for (const a of lidos.anexos) {
          try { urls.push(await deps.salvarAnexo!(`indications/${ref.id}/${agoraMs}_${urls.length}_${a.nome}`, Buffer.from(a.base64, 'base64'), a.mime)); } catch { /* um arquivo ruim não derruba a indicação */ }
        }
        dados.media_urls = urls;
        dados.media_upload_status = urls.length === lidos.anexos.length ? 'completed' : 'partial';
      }
      await ref.set(dados);
      res.json({ ok: true, id: ref.id });

      // depois de responder: sino da gestão e e-mails (como o envio pelo app)
      (async () => {
        await avisarGestao('Nova Indicação Recebida', `${dono.nome || 'Parceiro'} enviou uma nova indicação para ${cliente} pela conversa do consultor.`).catch(() => {});
        const envio = await enviarEmails(dados, dono).catch((err: any) => ({ ok: false, falhas: [String(err?.message || err).slice(0, 160)], para: '' }));
        // fica gravado na indicação se o e-mail saiu ou não: antes a falha era silenciosa e ninguém descobria
        try { await ref.update({ email_gestao_ok: !!envio?.ok, email_gestao_falhas: envio?.falhas || [], email_gestao_para: envio?.para || '', email_gestao_em: agora().toISOString() }); } catch { /* o resultado é só registro */ }
      })();
    } catch {
      if (!res.headersSent) res.status(500).json({ error: 'Não consegui enviar a indicação. Tente de novo.' });
    }
  }

  // POST /api/consultor/indicacao/:id/reenviar-email  (admin, gerência e triagem)
  // Manda de novo o e-mail da gestão de uma indicação feita pelo consultor, com os dados que estão gravados nela.
  // Não cria nada e não mexe no cliente: só reenvia e registra o resultado na própria indicação.
  async function rotaReenviarEmail(req: any, res: any) {
    try {
      const q = await quemChama(req);
      if (!q || !['admin', 'manager', 'triagem'].includes(q.role)) return res.status(403).json({ error: 'Só a gestão e a triagem reenviam o e-mail.' });
      const id = String(req.params?.id || '');
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return res.status(400).json({ error: 'Indicação inválida.' });
      if (passouLimite(`consreenv:${q.uid}`, 30, 60 * 60 * 1000)) return res.status(429).json({ error: 'Muitos reenvios seguidos. Espere alguns minutos.' });
      const ref = db.collection('indications').doc(id);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ error: 'Indicação não encontrada.' });
      const dados: any = snap.data() || {};
      if (dados.origem !== 'consultor') return res.status(400).json({ error: 'Este reenvio é só para indicações feitas pela conversa do consultor.' });
      const dono = { nome: String(dados.external_seller_name || dados.created_by_name || 'Parceiro'), email: String(dados.external_seller_email || '').toLowerCase() };
      const base = { ...dados, client_name: String(dados.client_name || ''), client_phone: String(dados.client_phone || ''), client_location: String(dados.client_location || '') };
      const envio = await enviarEmails(base, dono, { soGestao: true }).catch((err: any) => ({ ok: false, falhas: [String(err?.message || err).slice(0, 160)], para: '' }));
      const iso = agora().toISOString();
      try { await ref.update({ email_gestao_ok: !!envio?.ok, email_gestao_falhas: envio?.falhas || [], email_gestao_para: envio?.para || '', email_gestao_em: iso, email_gestao_reenviado_por: q.uid, email_gestao_reenviado_em: iso }); } catch { /* o resultado é só registro */ }
      if (!envio?.ok) return res.status(502).json({ error: `Algum e-mail não saiu: ${(envio?.falhas || []).join(' | ') || 'erro desconhecido'}`, falhas: envio?.falhas || [] });
      res.json({ ok: true, para: envio.para });
    } catch {
      if (!res.headersSent) res.status(500).json({ error: 'Não consegui reenviar o e-mail.' });
    }
  }

  // GET /api/consultor/video-arquivo?url=...&pid=...&mid=...&p=...  -> o arquivo de vídeo (até 40 MB)
  // ou ?url=...&vid=...&p=... para um vídeo da biblioteca do consultor
  // Mesmo dono do link-cliente: parceiro pelo link ou login de quem pode indicar.
  // O endereço tem de ser O vídeo daquele equipamento do catálogo (o mesmo videoDoEquipamento que o
  // navegador usa). É isso que fecha o db-file://: app_files guarda também fotos e anexos, e sem a
  // conferência qualquer id de documento sairia daqui. Uma leitura só (products/{pid}), sem varrer o catálogo.
  async function rotaVideoArquivo(req: any, res: any) {
    try {
      if (passouLimite(`consvid-ip:${ipDe(req)}`, LIMITE_IP_HORA, 60 * 60 * 1000)) return res.status(429).json({ error: 'Muitos pedidos. Espere alguns minutos.' });
      const url = String(req.query?.url || '').trim();
      const alvo = alvoDoVideo(url);
      if (!alvo) return res.status(400).json({ error: 'Vídeo não permitido.' });
      const pid = String(req.query?.pid || '');
      const mid = String(req.query?.mid || '');
      // vid: vídeo da biblioteca do consultor (consultor_videos/{vid}); sem ele, vale o vídeo do catálogo
      const vid = String(req.query?.vid || '');
      if (vid && !/^[A-Za-z0-9_-]{1,120}$/.test(vid)) return res.status(400).json({ error: 'Vídeo inválido.' });
      if (!vid && (!/^[A-Za-z0-9_-]{1,80}$/.test(pid) || (mid && !/^[A-Za-z0-9_.-]{1,80}$/.test(mid)))) return res.status(400).json({ error: 'Equipamento inválido.' });
      const dono = await donoDoPedido(req);
      if ('erro' in dono) return res.status(dono.erro).json({ error: dono.msg });
      if (passouLimite(`consvid:${dono.uid}`, LIMITE_VIDEO_HORA, 60 * 60 * 1000)) return res.status(429).json({ error: 'Muitos vídeos seguidos. Espere alguns minutos.' });
      if (vid) {
        // O endereço tem de ser o gravado NESTE vídeo da biblioteca, e o vídeo tem de estar ativo.
        // Uma leitura só (consultor_videos/{vid}): o id não abre outro arquivo do bucket.
        const v = await db.collection('consultor_videos').doc(vid).get();
        const vd: any = v.exists ? (v.data() || {}) : null;
        if (!vd || vd.ativo === false) return res.status(404).json({ error: 'Vídeo não encontrado.' });
        if (String(vd.video_url || '').trim() !== url) return res.status(403).json({ error: 'Este vídeo não é da biblioteca.' });
        // equipamento bloqueado no catálogo: o vídeo sai da lista (montarListaVideos) e daqui também
        const pidVideo = String(vd.produto_id || '');
        if (/^[A-Za-z0-9_-]{1,80}$/.test(pidVideo)) {
          const pv = await db.collection('products').doc(pidVideo).get();
          if (pv.exists && (pv.data() || {}).is_blocked) return res.status(404).json({ error: 'Vídeo não encontrado.' });
        }
      } else {
        const p = await db.collection('products').doc(pid).get();
        if (!p.exists) return res.status(404).json({ error: 'Equipamento não encontrado.' });
        const pd: any = p.data() || {};
        const modelo = mid ? (pd.models || []).find((x: any) => String(x?.id) === mid) : null;
        if (mid && !modelo) return res.status(404).json({ error: 'Equipamento não encontrado.' });
        if (videoDoEquipamento(pd, modelo) !== url) return res.status(403).json({ error: 'Este vídeo não é do equipamento.' });
      }
      res.setHeader?.('Cache-Control', 'private, no-store');
      res.setHeader?.('X-Content-Type-Options', 'nosniff');
      if (alvo.tipo === 'banco') {
        const s = await db.collection('app_files').doc(alvo.id).get();
        const d = String((s.exists && s.data()?.data) || '');
        const m = d.match(/^data:(video\/[A-Za-z0-9.+-]+)(?:;[^,]*)?;base64,(.*)$/s);
        if (!m) return res.status(415).json({ error: 'Este arquivo não é um vídeo.' });
        const buf = Buffer.from(m[2], 'base64');
        if (buf.length > MAX_VIDEO_PROXY) return res.status(413).json({ error: 'Vídeo grande demais.' });
        res.setHeader?.('Content-Type', m[1]);
        res.setHeader?.('Content-Length', String(buf.length));
        return res.end(buf);
      }
      if (!deps.abrirArquivoStorage) return res.status(500).json({ error: 'Não consegui baixar o vídeo.' });
      const arq = await deps.abrirArquivoStorage(alvo.bucket, alvo.caminho);
      if (!arq) return res.status(404).json({ error: 'Vídeo não encontrado.' });
      if (!/^video\/[A-Za-z0-9.+-]+$/.test(arq.contentType || '')) { arq.stream?.destroy?.(); return res.status(415).json({ error: 'Este arquivo não é um vídeo.' }); }
      if (!(arq.tamanho > 0) || arq.tamanho > MAX_VIDEO_PROXY) { arq.stream?.destroy?.(); return res.status(413).json({ error: 'Vídeo grande demais.' }); }
      // O tipo de vídeo só vai no primeiro pedaço que chega do Storage. Se a leitura falhar antes,
      // a resposta ainda está livre e sai como JSON de verdade (o res.json do Express não troca um
      // Content-Type já gravado, e o navegador receberia "video/mp4" com uma mensagem de erro dentro).
      // Por isso são dois pipelines: Storage até o portão, e o portão até a resposta só depois do
      // primeiro pedaço. Um pipeline só até o res destruiria a resposta no erro, sem JSON nenhum.
      // E pipeline, não pipe: se o celular desiste no meio (fechou a aba, caiu o 4G), o res fechado
      // derruba o portão, que derruba a leitura do Storage, em vez de baixar 40 MB para ninguém.
      await new Promise<void>(resolve => {
        let comecou = false;
        let fim = false;
        const acabar = () => { if (!fim) { fim = true; resolve(); } };
        const comecar = () => {
          if (comecou) return;
          comecou = true;
          res.setHeader?.('Content-Type', arq.contentType);
          res.setHeader?.('Content-Length', String(arq.tamanho));
          pipeline(portao, res, () => acabar());
        };
        const portao = new Transform({
          transform(pedaco, _cod, cb) { comecar(); cb(null, pedaco); },
          flush(cb) { comecar(); cb(); },
        });
        pipeline(arq.stream, portao, (err: any) => {
          if (err && !comecou) {
            if (!res.headersSent) res.status(500).json({ error: 'Não consegui baixar o vídeo.' });
            acabar();
          }
          // com o envio já começado, quem termina (ou derruba a resposta no erro) é o pipeline até o res
        });
      });
    } catch {
      if (!res.headersSent) res.status(500).json({ error: 'Não consegui baixar o vídeo.' });
    }
  }

  return { rotaLink, rotaParceiros, rotaResolver, rotaLinkCliente, rotaIndicacao, rotaRascunho, rotaReenviarEmail, rotaVideoArquivo, donoDoToken, linkDoUsuario };
}

export function registrarConsultorParceiro(app: any, deps: DepsConsultorParceiro) {
  const r = criarRotasConsultorParceiro(deps);
  app.post('/api/consultor/links/:uid', r.rotaLink);
  app.get('/api/consultor/parceiro/:token', r.rotaResolver);
  app.post('/api/consultor/link-cliente', r.rotaLinkCliente);
  app.post('/api/consultor/indicacao', r.rotaIndicacao);
  app.post('/api/consultor/indicacao-rascunho', r.rotaRascunho);
  app.post('/api/consultor/indicacao/:id/reenviar-email', r.rotaReenviarEmail);
  app.get('/api/consultor/parceiros', r.rotaParceiros);
  app.get('/api/consultor/video-arquivo', r.rotaVideoArquivo);
  return r;
}
