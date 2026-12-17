import React, { useEffect, useRef, useState } from 'react';
import { X, ShieldCheck, Download, Send, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useVoltarFecha } from '../../lib/useVoltarFecha';
import { ZoomRolagem } from '../documento/ZoomRolagem';
import { baixarBlob, enviarArquivoPdf, usePodeEnviarFicha } from './fichaPdf';

// Fichas novas (17/12/2026) dos trituradores FAE de pá carregadeira: páginas A4 prontas (imagens)
// com o PDF aprovado. Sem Firestore e sem montar nada em React, igual às fichas das garras GT.
// Modelo novo entra aqui: PDF em public/fichas-fae/pdf e as páginas em public/fichas-fae/pa.
export type ChaveFichaFaePa = 'geral' | 'uml' | 'dml' | '140u';

interface Def { aba: string; titulo: string; pdf: string; arquivo: string; paginas: string[] }

const PASTA = '/fichas-fae';
export const FICHAS_FAE_PA: Record<ChaveFichaFaePa, Def> = {
  geral: {
    aba: 'Geral',
    titulo: 'Ficha Geral Trituradores FAE Pá Carregadeira',
    pdf: `${PASTA}/pdf/FAE-Trituradores-Pa-Carregadeira.pdf`,
    arquivo: 'Ficha Geral Trituradores FAE Pá Carregadeira.pdf',
    paginas: [`${PASTA}/pa/geral-p1.webp`, `${PASTA}/pa/geral-p2.webp`],
  },
  uml: {
    aba: 'UML SSL VT 175',
    titulo: 'Ficha Triturador FAE UML SSL VT 175 Pá Carregadeira',
    pdf: `${PASTA}/pdf/FAE-UML-SSL-VT-175.pdf`,
    arquivo: 'Ficha Triturador FAE UML SSL VT 175 Pá Carregadeira.pdf',
    paginas: [`${PASTA}/pa/uml-p1.webp`, `${PASTA}/pa/uml-p2.webp`],
  },
  dml: {
    aba: 'DML SSLVT 150',
    titulo: 'Ficha Triturador FAE DML SSLVT 150 Pá Carregadeira',
    pdf: `${PASTA}/pdf/FAE-DML-SSLVT-150.pdf`,
    arquivo: 'Ficha Triturador FAE DML SSLVT 150 Pá Carregadeira.pdf',
    paginas: [`${PASTA}/pa/dml-p1.webp`, `${PASTA}/pa/dml-p2.webp`],
  },
  '140u': {
    aba: '140 U PM 200',
    titulo: 'Ficha Triturador FAE 140U PM200',
    pdf: `${PASTA}/pdf/FAE-140U-PM200.pdf`,
    arquivo: 'Ficha Triturador FAE 140U PM200.pdf',
    paginas: [`${PASTA}/pa/140u-p1.webp`, `${PASTA}/pa/140u-p2.webp`],
  },
};

const ORDEM: ChaveFichaFaePa[] = ['geral', 'dml', 'uml', '140u'];

// Decide a ficha pelo nome do modelo; sem modelo reconhecido devolve null (o card principal abre a geral)
export function chaveFichaFaePa(texto?: string | null): ChaveFichaFaePa | null {
  const t = String(texto || '').toLowerCase();
  if (/uml[\s_-]*ssl/.test(t)) return 'uml';
  if (/dml[\s_-]*ssl/.test(t)) return 'dml';
  if (/140[\s_-]*u[\s_-]*pm/.test(t)) return '140u';
  return null;
}

const pdfsEmMemoria: Partial<Record<ChaveFichaFaePa, Promise<Blob>>> = {};
// O PDF é buscado uma vez e guardado: o "compartilhar" do iPhone só abre dentro do toque, então o arquivo precisa estar pronto
function pdfFicha(chave: ChaveFichaFaePa): Promise<Blob> {
  if (!pdfsEmMemoria[chave]) {
    pdfsEmMemoria[chave] = fetch(FICHAS_FAE_PA[chave].pdf)
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
      .then(b => new Blob([b], { type: 'application/pdf' }))
      .catch(e => { delete pdfsEmMemoria[chave]; throw e; });
  }
  return pdfsEmMemoria[chave] as Promise<Blob>;
}

export async function compartilharFichaFaePa(chave: ChaveFichaFaePa) {
  try { await enviarArquivoPdf(await pdfFicha(chave), FICHAS_FAE_PA[chave].arquivo, FICHAS_FAE_PA[chave].titulo); }
  catch { toast.error('Não consegui preparar o PDF. Tente de novo.'); }
}

interface Props {
  chave: ChaveFichaFaePa;
  onClose: () => void;
  // aberta pelo "Enviar ficha": destaca o botão Compartilhar
  enviar?: boolean;
}

export function FichaFaePa({ chave: chaveInicial, onClose, enviar = false }: Props) {
  useVoltarFecha(true, onClose);
  const podeEnviar = usePodeEnviarFicha();
  const [chave, setChave] = useState<ChaveFichaFaePa>(chaveInicial);
  const [ocupado, setOcupado] = useState<null | 'baixar' | 'enviar'>(null);
  const ativo = useRef(true);
  const def = FICHAS_FAE_PA[chave];

  useEffect(() => {
    ativo.current = true;
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { ativo.current = false; document.body.style.overflow = original; };
  }, []);

  useEffect(() => {
    if (podeEnviar) pdfFicha(chave).catch(() => {}); // deixa o PDF pronto para o toque em Compartilhar
  }, [podeEnviar, chave]);

  const acao = async (modo: 'baixar' | 'enviar') => {
    if (ocupado) return;
    setOcupado(modo);
    try {
      if (modo === 'baixar') {
        try { baixarBlob(await pdfFicha(chave), def.arquivo); toast.success('PDF baixado.'); }
        catch { toast.error('Não consegui baixar o PDF. Tente de novo.'); }
      } else {
        await compartilharFichaFaePa(chave);
      }
    } finally { if (ativo.current) setOcupado(null); }
  };

  return (
    <div data-ficha-fae-pa={chave} style={{ paddingTop: 'max(env(safe-area-inset-top, 0px), 0.5rem)' }} className="fixed inset-0 z-[99999] overflow-hidden bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="bg-card text-card-foreground w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden border border-border flex flex-col h-[96vh]">
        <div className="bg-muted px-3 sm:px-6 py-3 flex items-center justify-between gap-2 border-b border-border shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="p-1 rounded-lg bg-amber-400/15 text-amber-600 shrink-0"><ShieldCheck className="h-5 w-5" /></span>
            <span className="font-extrabold text-sm tracking-tight text-foreground truncate">{def.titulo}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {podeEnviar && (
              <>
                <button
                  onClick={() => acao('baixar')}
                  disabled={!!ocupado}
                  className="flex items-center gap-1.5 h-11 min-h-[44px] min-w-[44px] px-3 rounded-lg border border-border bg-background hover:bg-muted text-foreground font-black text-xs disabled:opacity-60"
                >
                  {ocupado === 'baixar' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">Baixar PDF</span>
                </button>
                <button
                  onClick={() => acao('enviar')}
                  disabled={!!ocupado}
                  className={`flex items-center gap-1.5 h-11 min-h-[44px] px-3 rounded-lg bg-[#1FA855] hover:bg-[#178a45] text-white font-black text-xs disabled:opacity-60 ${enviar ? 'ring-2 ring-offset-2 ring-[#1FA855] animate-pulse' : ''}`}
                >
                  {ocupado === 'enviar' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Compartilhar
                </button>
              </>
            )}
            <button onClick={onClose} aria-label="Fechar" className="h-11 w-11 min-h-[44px] min-w-[44px] p-0 shrink-0 flex items-center justify-center rounded-lg hover:bg-muted-foreground/10 text-muted-foreground">
              <X className="h-5 w-5 shrink-0" />
            </button>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto px-3 sm:px-6 py-2 border-b border-border bg-background shrink-0" role="tablist">
          {ORDEM.map(k => (
            <button
              key={k}
              role="tab"
              aria-selected={k === chave}
              onClick={() => setChave(k)}
              className={`h-11 min-h-[44px] px-4 rounded-lg text-xs font-black whitespace-nowrap border ${k === chave ? 'bg-slate-900 text-white border-slate-900' : 'bg-background text-foreground border-border hover:bg-muted'}`}
            >
              {FICHAS_FAE_PA[k].aba}
            </button>
          ))}
        </div>

        <ZoomRolagem
          className="flex-1 min-h-0 bg-neutral-100"
          interiorClassName="p-2 sm:p-6 flex flex-col items-center gap-3 sm:gap-5"
          reiniciarCom={`fae-pa-${chave}`}
        >
          {def.paginas.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={`${def.titulo}, página ${i + 1} de ${def.paginas.length}`}
              width={1588}
              height={2246}
              decoding="async"
              draggable={false}
              className="w-full max-w-[794px] h-auto bg-white shadow-md select-none"
            />
          ))}
        </ZoomRolagem>
      </div>
    </div>
  );
}
