import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const catalog = readFileSync('src/pages/Catalog.tsx', 'utf8');

test('ficha do engate DHG-08 XCMG 180/225 existe e está ligada só ao código 6000.7000.0013', () => {
  assert.ok(existsSync('public/catalogo/engate/Ficha_Engate_DHG-08_XCMG_180_225.pdf'));
  assert.match(catalog, /FICHA_ENGATE_DHG08_XCMG = '\/catalogo\/engate\/Ficha_Engate_DHG-08_XCMG_180_225\.pdf'/);
  assert.match(catalog, /ficha_dhg08_xcmg_2026_12_11/);
  assert.match(catalog, /codigo_roder !== '6000\.7000\.0013'\) return m;\s*\n\s*return \{ \.\.\.m, name: NOME_ENGATE_XCMG/);
  assert.match(catalog, /NOME_ENGATE_XCMG = 'DHG-08 \| XCMG 180 \/ 225'/);
});

test('o link do cliente usa a ficha e o nome da XCMG 180/225 pelo código, sem depender do cadastro', () => {
  const pagina = readFileSync('src/pages/PublicBudgetRequest.tsx', 'utf8');
  assert.match(pagina, /codigo_roder === '6000\.7000\.0013'/);
  assert.match(pagina, /ehEngateXcmg \? '\/catalogo\/engate\/Ficha_Engate_DHG-08_XCMG_180_225\.pdf'/);
});
