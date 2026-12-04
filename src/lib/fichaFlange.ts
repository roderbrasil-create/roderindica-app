// Ficha "Flange de adaptação para rotator tipo torre" (1 página A4, enviada pelo Jeferson em 04/12/2026).
// Mostra o que colocar no pedido de venda para montar rotator tipo torre de 12 a 17 t em garra Roder de cabeçote alto.
// A página e o PDF são arquivos prontos em public/fichas-flange: o app só exibe, baixa e compartilha.

export const PASTA_FICHA_FLANGE = '/fichas-flange';
export const PDF_FICHA_FLANGE = `${PASTA_FICHA_FLANGE}/Ficha_Flange_Rotator_Torre.pdf`;
export const PAGINAS_FICHA_FLANGE = [`${PASTA_FICHA_FLANGE}/ficha-flange-rotator-torre-p1.webp`];
export const NOME_ARQUIVO_FICHA_FLANGE = 'Ficha_Flange_Rotator_Torre.pdf';
export const TITULO_FICHA_FLANGE = 'Flange de adaptação para rotator tipo torre';

export const PREFIXO_LINK_FICHA_FLANGE = 'ficha-flange:';

export function ehLinkFichaFlange(href: string): boolean {
  return String(href || '').trim().toLowerCase().startsWith(PREFIXO_LINK_FICHA_FLANGE);
}

// "ficha-flange:rotator-torre" (e variações: "ficha-flange:torre", "ficha-flange:cabecote-alto")
export function chaveDoLinkFichaFlange(href: string): 'rotator-torre' | null {
  if (!ehLinkFichaFlange(href)) return null;
  const resto = String(href).trim().slice(PREFIXO_LINK_FICHA_FLANGE.length).toLowerCase().replace(/[^a-z0-9]/g, '');
  return ['rotatortorre', 'torre', 'cabecotealto', 'flange', '1000104009000'].includes(resto) || resto.startsWith('rotator') ? 'rotator-torre' : null;
}
