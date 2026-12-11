import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FICHA_ENGATE_POR_CODIGO } from '../src/lib/fichasEngate';

test('os 11 códigos do engate têm ficha individual e o arquivo existe', () => {
  const codigos = Array.from({ length: 11 }, (_, i) => `6000.7000.${String(i + 6).padStart(4, '0')}`);
  for (const c of codigos) {
    const f = FICHA_ENGATE_POR_CODIGO[c];
    assert.ok(f, `falta ficha do ${c}`);
    assert.ok(existsSync('public' + f), `arquivo da ficha do ${c} não existe`);
  }
});

test('o link do cliente e o Catálogo usam a mesma lista de fichas do engate', () => {
  assert.match(readFileSync('src/pages/PublicBudgetRequest.tsx', 'utf8'), /FICHA_ENGATE_POR_CODIGO\[codigoEngate\]/);
  const cat = readFileSync('src/pages/Catalog.tsx', 'utf8');
  assert.match(cat, /fichas_engate_todas_2026_12_11/);
  assert.match(cat, /FICHA_ENGATE_POR_CODIGO\[cod\]/);
});
