import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('ficha do CFTA 60 existe em public e está ligada só ao modelo CFTA 60', () => {
  assert.ok(existsSync('public/catalogo/feller-tesoura/Ficha_Feller_Tesoura_CFTA60.pdf'));
  const src = readFileSync('src/pages/Catalog.tsx', 'utf8');
  assert.ok(src.includes("const FICHA_CFTA60 = '/catalogo/feller-tesoura/Ficha_Feller_Tesoura_CFTA60.pdf'"));
  // migração de uma vez só, com marca no produto, e peso do desenho (2.480 kg)
  assert.ok(src.includes('ficha_cfta60_2026_12_10'));
  assert.ok(src.includes("peso: '2480 kg'"));
  assert.ok(!src.includes("peso: '2080 kg'"));
});
