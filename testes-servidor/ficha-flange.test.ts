import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chaveDoLinkFichaFlange, ehLinkFichaFlange, PAGINAS_FICHA_FLANGE, PDF_FICHA_FLANGE } from '../src/lib/fichaFlange';

test('link da ficha da flange é reconhecido e variações abrem a mesma ficha', () => {
  assert.equal(ehLinkFichaFlange('ficha-flange:rotator-torre'), true);
  assert.equal(chaveDoLinkFichaFlange('ficha-flange:rotator-torre'), 'rotator-torre');
  assert.equal(chaveDoLinkFichaFlange('ficha-flange:Torre'), 'rotator-torre');
  assert.equal(chaveDoLinkFichaFlange('ficha-flange:cabecote-alto'), 'rotator-torre');
  assert.equal(chaveDoLinkFichaFlange('ficha-gmt:035'), null);
  assert.equal(chaveDoLinkFichaFlange('ficha-flange:outra-coisa'), null);
});

test('PDF e página da ficha da flange existem em public', () => {
  assert.ok(existsSync(`public${PDF_FICHA_FLANGE}`));
  for (const p of PAGINAS_FICHA_FLANGE) assert.ok(existsSync(`public${p}`));
});
