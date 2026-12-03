import test from 'node:test';
import assert from 'node:assert/strict';
import { montarEmailParceiroCrm } from '../src/lib/emailParceiroCrm';

test('venda: parabéns e comissão calculada só após o fechamento do mês, sem valor nem percentual', () => {
  const m = montarEmailParceiroCrm('venda', { parceiro: 'Ana', cliente: 'Fazenda X', produto: 'CMF 600' });
  assert.match(m.assunto, /Parabéns/);
  assert.match(m.html, /calculado após o fechamento do mês, junto com as demais indicações do mês/);
  assert.ok(!/%|R\$/.test(m.html));
});

test('orçamento e perda montam e escapam HTML do cliente', () => {
  assert.match(montarEmailParceiroCrm('orcamento', { parceiro: 'Ana', cliente: 'A' }).assunto, /Orçamento enviado/);
  const p = montarEmailParceiroCrm('perda', { parceiro: 'Ana', cliente: '<b>X</b>', motivo: 'Preço' });
  assert.ok(!p.html.includes('<b>X</b>'));
  assert.match(p.html, /Motivo: Preço/);
});
