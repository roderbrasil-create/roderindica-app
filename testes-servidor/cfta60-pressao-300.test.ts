import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

test('CFTA 60: pressão 220 a 300 bar no cadastro, com migração única só no modelo CFTA 60', () => {
  const src = readFileSync('src/pages/Catalog.tsx', 'utf8');
  assert.match(src, /cfta60_pressao_300_2026_12_10/);
  const i = src.indexOf("id: 'cfta-60'");
  assert.match(src.slice(i, i + 700), /pressao: '220-300 bar'/);
});

test('CFTA 60: ficha PDF diz 220 a 300 bar e traz a nota do diâmetro máximo', () => {
  const pdf = 'public/catalogo/feller-tesoura/Ficha_Feller_Tesoura_CFTA60.pdf';
  assert.ok(existsSync(pdf));
  const txt = execSync(`pdftotext -layout ${pdf} -`).toString();
  assert.match(txt, /220 a 300 bar/);
  assert.match(txt, /só é atingido com a pressão máxima de 300 bar/);
  assert.doesNotMatch(txt, /260 bar/);
});
