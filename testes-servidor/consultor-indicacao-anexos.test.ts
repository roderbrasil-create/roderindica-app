import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerAnexos, ANEXOS_MAX } from '../server/consultorParceiro';

test('lerAnexos aceita foto e PDF e recusa tipo estranho, base64 ruim e excesso', () => {
  const ok: any = lerAnexos([{ nome: 'print.png', mime: 'image/png', base64: 'AAAAAAAA' }, { nome: 'a.pdf', mime: 'application/pdf', base64: 'AAAAAAAA' }]);
  assert.equal(ok.ok, true);
  assert.equal(ok.anexos.length, 2);
  const lista = Array.from({ length: ANEXOS_MAX + 1 }, () => ({ nome: 'f.png', mime: 'image/png', base64: 'AAAAAAAA' }));
  assert.equal((lerAnexos(lista) as any).ok, false);
  assert.equal((lerAnexos([{ nome: 'x.exe', mime: 'application/x-msdownload', base64: 'AAAAAAAA' }]) as any).ok, false);
  assert.equal((lerAnexos([{ nome: 'x.png', mime: 'image/png', base64: '<script>' }]) as any).ok, false);
  assert.equal((lerAnexos(undefined) as any).ok, true);
});

test('o roteiro do consultor segue a ordem: nome, telefone, equipamento, máquina, ponteira ou link, cidade', () => {
  const src = readFileSync(new URL('../src/components/layout/EngineerHelper.tsx', import.meta.url), 'utf8');
  const i = (s: string) => src.indexOf(s);
  const a = i("perguntarDado('nome', f)"), b = i("perguntarDado('telefone', f)"), c = i("perguntarListaEquip(f, 'Qual é o equipamento?')"),
    d = i('perguntarMaquinaInd(f)'), e = i('perguntarSuporteInd(f)'), g = i("perguntarDado('cidade', f)");
  assert.ok(a > 0 && a < b && b < c && c < d && d < e && e < g);
  assert.match(src, /Não sei/);
  assert.match(src, /indicacao-rascunho/);
});

test('só a gestão indica em nome de parceiro, e o roteiro pergunta fornecimento e observação', () => {
  const srv = readFileSync(new URL('../server/consultorParceiro.ts', import.meta.url), 'utf8');
  assert.match(srv, /em_nome_de/);
  assert.match(srv, /quem\.via !== 'login' \|\| !GESTAO_LINK\.includes\(quem\.role\)/);
  assert.match(srv, /api\/consultor\/parceiros/);
  const src = readFileSync(new URL('../src/components/layout/EngineerHelper.tsx', import.meta.url), 'utf8');
  assert.match(src, /perguntarEscopoInd\(f\)/);
  assert.match(src, /pedirObsInd\(f\)/);
  assert.match(src, /ehGestaoInd/);
});

test('a indicação em andamento fica guardada 12 horas e some ao terminar', () => {
  const src = readFileSync(new URL('../src/components/layout/EngineerHelper.tsx', import.meta.url), 'utf8');
  assert.match(src, /VALIDADE_BACKUP_IND_MS = 12 \* 60 \* 60 \* 1000/);
  assert.match(src, /localStorage\.removeItem\(CHAVE_BACKUP_IND\)/);
  assert.match(src, /localStorage\.setItem\(CHAVE_BACKUP_IND/);
});
