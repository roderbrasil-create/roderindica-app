import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fotoPadraoDoKit, FOTO_KIT_9050, ehLinkEsquema, esquemaDoKit, esquemaDoLink, ESQUEMA_KIT_9050 } from '../src/lib/esquemaHidraulico';

test('link do esquema do kit 9050 é reconhecido e variações abrem o mesmo esquema', () => {
  assert.equal(ehLinkEsquema('esquema-kit:9050'), true);
  assert.equal(esquemaDoLink('esquema-kit:9050'), ESQUEMA_KIT_9050);
  assert.equal(esquemaDoLink('esquema-kit:9000.9000.9050'), ESQUEMA_KIT_9050);
  assert.equal(esquemaDoLink('esquema-kit:9000.9050'), ESQUEMA_KIT_9050);
  assert.equal(esquemaDoLink('esquema-kit:1234'), null);
  assert.equal(esquemaDoLink('ficha-flange:rotator-torre'), null);
});

test('o kit 9000.9000.9050 tem esquema e os outros não', () => {
  assert.equal(esquemaDoKit('9000.9000.9050'), ESQUEMA_KIT_9050);
  assert.equal(esquemaDoKit(' 9000.9000.9050 '), ESQUEMA_KIT_9050);
  assert.equal(esquemaDoKit('9000.9000.9044'), null);
  assert.equal(esquemaDoKit(undefined), null);
});

test('PDF e página do esquema existem em public', () => {
  assert.ok(existsSync(`public${ESQUEMA_KIT_9050.pdf}`));
  for (const p of ESQUEMA_KIT_9050.paginas) assert.ok(existsSync(`public${p}`));
});

test('consultor conhece o esquema e mostra o link', () => {
  const srv = readFileSync('server.ts', 'utf8');
  assert.ok(srv.includes('(esquema-kit:9050)'));
  assert.ok(srv.includes('Esquema hidráulico do kit 9000.9000.9050'));
});

test('foto padrão do kit 9050 existe e só ele tem', () => {
  assert.equal(fotoPadraoDoKit('9000.9000.9050'), FOTO_KIT_9050);
  assert.equal(fotoPadraoDoKit('9000.9000.9044'), undefined);
  assert.ok(existsSync(`public${FOTO_KIT_9050}`));
});
