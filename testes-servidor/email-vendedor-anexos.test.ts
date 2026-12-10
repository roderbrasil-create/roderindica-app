import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync('src/services/emailService.ts', 'utf8');

test('e-mail do vendedor leva fotos, vídeos e arquivos da indicação', () => {
  const i = src.indexOf('export async function notifyLeadAssignment');
  const corpo = src.slice(i, i + 9000);
  assert.match(corpo, /blocoAnexosHtml\(indication\)/);
  // relê a indicação para pegar anexos que subiram depois da criação
  assert.match(corpo, /getDoc\(doc\(db, 'indications', indication\.id\)\)/);
  assert.match(src, /media_urls/);
  // vídeo e PDF viram botão com link; foto aparece no corpo
  assert.match(src, /<img src=/);
  assert.match(src, /🎬 Vídeo/);
});
