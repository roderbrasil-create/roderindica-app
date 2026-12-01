// Acha o código do estoque a partir de uma descrição (usado na aba Importação FAE e no estoque público,
// onde o item de importação não traz código próprio).
// Antes: o primeiro item cuja descrição "contém" a outra. Com 6000.2000.0044 (UML/S/EX/VT 125) e
// 6000.2000.0050 (o mesmo modelo COM ROTOR BL), um continha o outro e o código errado podia aparecer.
// Agora: 1) descrição igual; 2) se só um código serve, esse; 3) se servem códigos diferentes, devolve vazio.
// Código errado na tela é pior que código nenhum: quem confere no Roder Vision e no ERP confiaria nele.
const limpar = (t: any) => String(t || '').toLowerCase().replace(/[\/\s-]/g, '').trim();

export function codigoPorDescricao(descricao: string, itens: { code?: string; description?: string }[] = []): string {
  const alvo = limpar(descricao);
  if (!alvo) return '';
  const comCodigo = (itens || []).filter(i => i && String(i.code || '').trim() && limpar(i.description));

  const iguais = new Set(comCodigo.filter(i => limpar(i.description) === alvo).map(i => String(i.code).trim()));
  if (iguais.size === 1) return [...iguais][0]!;
  if (iguais.size > 1) return '';

  const parecidos = new Set(comCodigo.filter(i => {
    const d = limpar(i.description);
    return d.includes(alvo) || alvo.includes(d);
  }).map(i => String(i.code).trim()));
  return parecidos.size === 1 ? [...parecidos][0]! : '';
}

/** Código de um item da lista "Em importação": o do próprio item; item vindo do Roder Vision sem código mostra "-"
 *  (não adivinha pelo estoque); item cadastrado à mão ainda tenta pela descrição, como sempre. */
export function codigoDaImportacao(item: any, estoque: { code?: string; description?: string }[] = []): string {
  const proprio = String(item?.code || '').trim();
  if (proprio) return proprio;
  if (item?.origem_envio === 'roder_vision') return '-';
  return codigoPorDescricao(item?.description, estoque) || '-';
}
