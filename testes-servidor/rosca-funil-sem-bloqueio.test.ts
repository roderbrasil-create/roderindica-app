import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('rosca do funil: animação em CSS, sem animação JS do recharts e sem capturar clique', () => {
  const dash = readFileSync('src/pages/Dashboard.tsx', 'utf8');
  const css = readFileSync('src/index.css', 'utf8');
  const i = dash.indexOf('rosca-funil');
  assert.ok(i > 0);
  assert.match(dash.slice(i, i + 1500), /isAnimationActive=\{false\}/);
  assert.match(css, /\.rosca-revelar[^}]*pointer-events:\s*none/s);
  assert.match(css, /@keyframes rosca-revelar/);
});
