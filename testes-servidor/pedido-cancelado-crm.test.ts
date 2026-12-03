import test from 'node:test';
import assert from 'node:assert/strict';
import { planejarEvento, ESPERA_CANCELAMENTO_MS } from '../src/lib/crmEventos';

const agora = new Date('2026-12-04T12:00:00-03:00');
const ctx: any = { agora, parceiro: { name: 'Ana' }, vendedora: null, nomesOutrosParceiros: [], catalogo: {}, comissaoExistente: false };
const ev = (evento: string, id: string, dados: any = {}) => ({ id, evento, id_externo: 'ind1', parceiro_id: 'p1', dados });
const faturada: any = { id: 'ind1', status: 'sold', client_name: 'Fazenda X', external_seller_uid: 'p1', sale_order_number: '123' };

test('pedido.cancelado não estorna na hora: grava pendente por 24 horas', () => {
  const p = planejarEvento(faturada, ev('pedido.cancelado', 'e1', { numero: '123', motivo: 'erro de preço' }), ctx);
  assert.equal(p.resultado, 'aplicado');
  assert.equal(p.campos.status, undefined);
  assert.equal(p.campos.estornado_em, undefined);
  assert.equal(new Date(p.campos.crm_cancelamento_pendente.efetivar_em).getTime() - agora.getTime(), ESPERA_CANCELAMENTO_MS);
});

test('pedido.cancelado sem pedido, repetido ou já estornado é ignorado com motivo', () => {
  assert.equal(planejarEvento({ ...faturada, status: 'negotiating', sale_order_number: '' }, ev('pedido.cancelado', 'e2'), ctx).motivo, 'sem_pedido');
  assert.equal(planejarEvento({ ...faturada, crm_cancelamento_pendente: { evento_id: 'e1' } }, ev('pedido.cancelado', 'e3'), ctx).motivo, 'cancelamento_ja_pendente');
  assert.equal(planejarEvento({ ...faturada, estornado_em: '2026-12-01' }, ev('pedido.cancelado', 'e4'), ctx).motivo, 'ja_estornado');
});

test('pedido novo dentro das 24 horas derruba o cancelamento pendente, mesmo com a indicação já faturada', () => {
  const pendente = { ...faturada, crm_cancelamento_pendente: { evento_id: 'e1', pedido: '123' } };
  const p = planejarEvento(pendente, ev('pedido.lancado', 'e5', { numero: '124' }), ctx);
  assert.equal(p.resultado, 'aplicado');
  assert.equal(p.campos.crm_cancelamento_pendente, null);
  assert.ok(p.notificacoes.some(n => n.para === 'gestao'));
});

test('pedido.lancado avisa a equipe por e-mail que não precisa carregar à mão', () => {
  const p = planejarEvento({ id: 'ind1', status: 'negotiating', client_name: 'Fazenda X', external_seller_uid: 'p1' }, ev('pedido.lancado', 'e6', { numero: '200' }), ctx);
  assert.ok(p.notificacoes.some(n => n.emailEquipe?.pedido === '200'));
});
