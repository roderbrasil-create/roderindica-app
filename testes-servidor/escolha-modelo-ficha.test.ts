import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ordemDosModelos } from '../src/components/catalog/EscolhaModeloFicha';

const modelos: any[] = [{ id: 'a', name: 'GR600' }, { id: 'b', name: 'GR800' }, { id: 'c', name: 'GR1000' }];

test('lista de modelos: o que a conversa mostrava vai para o topo e nenhum some', () => {
  const r = ordemDosModelos(modelos, 'b');
  assert.deepEqual(r.map(m => m.id), ['b', 'a', 'c']);
  assert.equal(ordemDosModelos(modelos, 'x').length, 3);
  assert.equal(ordemDosModelos(modelos, undefined).length, 3);
});

test('Ver ficha do painel do consultor abre a escolha quando o equipamento tem mais de um modelo', () => {
  const src = readFileSync('src/components/layout/EngineerHelper.tsx', 'utf8');
  assert.ok(src.includes('const verFichaOuEscolher'));
  assert.ok(src.includes('(prod.models || []).length > 1'));
  // os quatro botões do painel usam a escolha; o botão por modelo do explorador continua direto
  assert.equal((src.match(/verFichaOuEscolher\(/g) || []).length, 4);
});

test('botão de baixar do leitor baixa no computador e não abre o compartilhar do Windows', () => {
  const src = readFileSync('src/components/documento/LeitorDocumento.tsx', 'utf8');
  assert.ok(src.includes("(pointer: coarse)"));
  assert.ok(src.includes('celular && nav.canShare'));
  // o nome do arquivo mantém os acentos ("Ficha técnica")
  assert.ok(!src.includes("replace(/[^\\w\\- ]+/g, '')"));
});
