import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const catalog = readFileSync('src/pages/Catalog.tsx', 'utf8');

test('ficha do engate DHG-08 CAT 320 existe e está ligada só ao código 6000.7000.0014', () => {
  assert.ok(existsSync('public/catalogo/engate/Ficha_Engate_DHG-08_CAT_320.pdf'));
  assert.match(catalog, /const FICHA_ENGATE_DHG08_CAT320 = '\/catalogo\/engate\/Ficha_Engate_DHG-08_CAT_320\.pdf'/);
  assert.match(catalog, /ficha_dhg08_cat320_2026_12_10/);
  assert.match(catalog, /codigo_roder !== '6000\.7000\.0014'\) return m;/);
  assert.match(catalog, /codigo === '6000\.7000\.0014' \? FICHA_ENGATE_DHG08_CAT320 : codigo === '6000\.7000\.0013' \? FICHA_ENGATE_DHG08_XCMG : ficha/);
});
