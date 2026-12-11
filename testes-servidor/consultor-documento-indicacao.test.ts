import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarDocumento, validarCpf, rotuloDocumento } from '../src/lib/consultorIndicar.ts';

// O parceiro digitou um CPF no campo que pedia CNPJ e o Consultor recusou: agora aceita os dois.
test('ACEITA CPF e CNPJ no mesmo campo, e descobre o tipo pelo tamanho', () => {
  const cpf = validarDocumento('529.982.247-25');
  assert.equal(cpf.ok, true);
  if (cpf.ok) { assert.equal(cpf.tipo, 'CPF'); assert.equal(cpf.formatado, '529.982.247-25'); }
  const cnpj = validarDocumento('11222333000181');
  assert.equal(cnpj.ok, true);
  if (cnpj.ok) { assert.equal(cnpj.tipo, 'CNPJ'); assert.equal(cnpj.formatado, '11.222.333/0001-81'); }
});

test('CPF sem pontuação e com texto em volta também passa', () => {
  assert.equal(validarCpf('CPF 52998224725').ok, true);
  assert.equal(validarDocumento('é CPF 529.982.247-25').ok, true);
});

test('RECUSA dígito verificador errado e sequência repetida', () => {
  assert.equal(validarDocumento('529.982.247-24').ok, false);
  assert.equal(validarDocumento('111.111.111-11').ok, false);
  assert.equal(validarDocumento('11.222.333/0001-82').ok, false);
  assert.equal(validarDocumento('12345').ok, false);
});

test('o rótulo mostrado segue o tamanho do documento guardado', () => {
  assert.equal(rotuloDocumento('529.982.247-25'), 'CPF');
  assert.equal(rotuloDocumento('11.222.333/0001-81'), 'CNPJ');
});
