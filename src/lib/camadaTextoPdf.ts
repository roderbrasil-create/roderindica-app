// Camada de texto do leitor de PDF: deixa a pessoa segurar o dedo sobre o texto da ficha, selecionar e copiar.
// O leitor desenha cada página como imagem (canvas), e imagem não tem texto para selecionar. Esta camada
// põe por cima da imagem o texto do próprio PDF, invisível e no mesmo lugar, que é o que o pdf.js faz no
// leitor dele. Ligada só nas fichas listadas em FICHAS_COM_TEXTO, enquanto o Jeferson testa o zoom no iPhone.

export const FICHAS_COM_TEXTO = ['Ficha_Engate_Rapido_Hidraulico'];

export const fichaComTexto = (url: string) => FICHAS_COM_TEXTO.some(n => (url || '').includes(n));

const ID_ESTILO = 'camada-texto-pdf-estilo';

export function garantirEstiloCamadaTexto() {
  if (typeof document === 'undefined' || document.getElementById(ID_ESTILO)) return;
  const st = document.createElement('style');
  st.id = ID_ESTILO;
  st.textContent = `
.camada-texto-pdf{position:absolute;inset:0;overflow:clip;line-height:1;text-size-adjust:none;-webkit-text-size-adjust:none;transform-origin:0 0;z-index:2;
  -webkit-user-select:text;user-select:text;-webkit-touch-callout:default}
.camada-texto-pdf :is(span,br){color:transparent;position:absolute;white-space:pre;cursor:text;transform-origin:0 0;
  -webkit-user-select:text;user-select:text}
.camada-texto-pdf span::selection,.camada-texto-pdf br::selection{background:rgba(0,100,255,.3);color:transparent}
.camada-texto-pdf .markedContent{top:0;height:0}
`;
  document.head.appendChild(st);
}

// Monta a camada de texto de UMA página. `escala` é o tamanho em pixels da tela (não o do canvas).
export async function montarCamadaTexto(pdfjs: any, pagina: any, escala: number, caixa: HTMLElement) {
  garantirEstiloCamadaTexto();
  const vp = pagina.getViewport({ scale: escala });
  const camada = document.createElement('div');
  camada.className = 'camada-texto-pdf';
  camada.style.setProperty('--scale-factor', String(escala));
  camada.style.setProperty('--total-scale-factor', String(escala));
  camada.style.width = `${Math.floor(vp.width)}px`;
  camada.style.height = `${Math.floor(vp.height)}px`;
  caixa.appendChild(camada);
  const texto = new pdfjs.TextLayer({ textContentSource: pagina.streamTextContent(), container: camada, viewport: vp });
  await texto.render();
  return camada;
}
