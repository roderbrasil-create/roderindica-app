// Esquema hidráulico do kit 9000.9000.9050 (comando eletro-hidráulico para pá carregadeira, 1 função LS, 24 V).
// Enviado pelo Jeferson em 07/12/2026. Página e PDF prontos em public/esquemas-hidraulicos: o app só exibe, baixa e compartilha.

export const PASTA_ESQUEMAS = '/esquemas-hidraulicos';

export interface EsquemaHidraulico {
  chave: string;
  kit: string;
  titulo: string;
  nomeArquivo: string;
  pdf: string;
  paginas: string[];
}

export const ESQUEMA_KIT_9050: EsquemaHidraulico = {
  chave: '9050',
  kit: '9000.9000.9050',
  titulo: 'Esquema hidráulico do kit 9000.9000.9050 (linha extra bidirecional)',
  nomeArquivo: 'Esquema_Hidraulico_Kit_9000.9000.9050.pdf',
  pdf: `${PASTA_ESQUEMAS}/Esquema_Hidraulico_Kit_9000.9000.9050.pdf`,
  paginas: [`${PASTA_ESQUEMAS}/esquema-hidraulico-kit-9050-p1.webp`],
};

export const PREFIXO_LINK_ESQUEMA = 'esquema-kit:';

export function ehLinkEsquema(href: string): boolean {
  return String(href || '').trim().toLowerCase().startsWith(PREFIXO_LINK_ESQUEMA);
}

// "esquema-kit:9050" (aceita também "9000.9000.9050" e "9000.9050")
export function esquemaDoLink(href: string): EsquemaHidraulico | null {
  if (!ehLinkEsquema(href)) return null;
  const resto = String(href).trim().slice(PREFIXO_LINK_ESQUEMA.length).toLowerCase().replace(/[^a-z0-9]/g, '');
  return ['9050', '900090009050', '90009050'].includes(resto) ? ESQUEMA_KIT_9050 : null;
}

// Esquema do kit pelo código (como vem do cadastro de kits)
export function esquemaDoKit(codigo: string | undefined | null): EsquemaHidraulico | null {
  return String(codigo || '').trim() === ESQUEMA_KIT_9050.kit ? ESQUEMA_KIT_9050 : null;
}

// Foto do kit na lista de Acessórios enquanto ninguém subir outra: o recorte do próprio esquema (Jeferson, 08/12/2026).
export const FOTO_KIT_9050 = `${PASTA_ESQUEMAS}/foto-kit-9050.webp`;
export function fotoPadraoDoKit(codigo: string | undefined | null): string | undefined {
  return esquemaDoKit(codigo) ? FOTO_KIT_9050 : undefined;
}
