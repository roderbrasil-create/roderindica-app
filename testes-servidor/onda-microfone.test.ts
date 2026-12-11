import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const helper = readFileSync('src/components/layout/EngineerHelper.tsx', 'utf8');
const onda = readFileSync('src/components/layout/OndaMicrofone.tsx', 'utf8');

test('a gravação do consultor mostra a onda de volume nas duas telas e só lê o stream existente', () => {
  assert.equal((helper.match(/<OndaMicrofone /g) || []).length, 2);
  assert.match(onda, /microfone\.obterStream\(\)/);
  assert.match(onda, /createAnalyser/);
  assert.doesNotMatch(onda, /getUserMedia/);
  assert.match(onda, /ctx\?\.close\(\)/);
});
