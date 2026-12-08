import React, { useEffect, useRef, useState } from 'react';
import { X, Workflow, Download, Send, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useVoltarFecha } from '../../lib/useVoltarFecha';
import { ZoomRolagem } from '../documento/ZoomRolagem';
import { baixarBlob, enviarArquivoPdf, usePodeEnviarFicha } from './fichaPdf';
import type { EsquemaHidraulico } from '../../lib/esquemaHidraulico';

// Esquema hidráulico de um kit: página A4 pronta (imagem) com o PDF para baixar e compartilhar.
const pdfsEmMemoria = new Map<string, Promise<Blob>>();
// O "compartilhar" do iPhone só abre dentro do toque, então o PDF é buscado antes e guardado
export function pdfDoEsquema(e: EsquemaHidraulico): Promise<Blob> {
  let p = pdfsEmMemoria.get(e.chave);
  if (!p) {
    p = fetch(e.pdf)
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
      .then(b => new Blob([b], { type: 'application/pdf' }))
      .catch(err => { pdfsEmMemoria.delete(e.chave); throw err; });
    pdfsEmMemoria.set(e.chave, p);
  }
  return p;
}

export async function baixarEsquema(e: EsquemaHidraulico) {
  try { baixarBlob(await pdfDoEsquema(e), e.nomeArquivo); toast.success('PDF baixado.'); }
  catch { toast.error('Não consegui baixar o PDF. Tente de novo.'); }
}

export async function compartilharEsquema(e: EsquemaHidraulico) {
  try { await enviarArquivoPdf(await pdfDoEsquema(e), e.nomeArquivo, e.titulo); }
  catch { toast.error('Não consegui preparar o PDF. Tente de novo.'); }
}

interface Props { esquema: EsquemaHidraulico; onClose: () => void; }

export function EsquemaHidraulicoViewer({ esquema, onClose }: Props) {
  useVoltarFecha(true, onClose);
  const podeEnviar = usePodeEnviarFicha();
  const [ocupado, setOcupado] = useState<null | 'baixar' | 'enviar'>(null);
  const ativo = useRef(true);

  useEffect(() => {
    ativo.current = true;
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (podeEnviar) pdfDoEsquema(esquema).catch(() => {});
    return () => { ativo.current = false; document.body.style.overflow = original; };
  }, [podeEnviar, esquema]);

  const acao = async (modo: 'baixar' | 'enviar') => {
    if (ocupado) return;
    setOcupado(modo);
    try { await (modo === 'baixar' ? baixarEsquema(esquema) : compartilharEsquema(esquema)); }
    finally { if (ativo.current) setOcupado(null); }
  };

  return (
    <div data-esquema-hidraulico={esquema.chave} style={{ paddingTop: 'max(env(safe-area-inset-top, 0px), 0.5rem)' }} className="fixed inset-0 z-[99999] overflow-hidden bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="bg-card text-card-foreground w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden border border-border flex flex-col h-[96vh]">
        <div className="bg-muted px-3 sm:px-6 py-3 flex items-center justify-between gap-2 border-b border-border shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="p-1 rounded-lg bg-amber-400/15 text-amber-600 shrink-0"><Workflow className="h-5 w-5" /></span>
            <span className="font-extrabold text-sm tracking-tight text-foreground truncate">{esquema.titulo}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {podeEnviar && (
              <>
                <button onClick={() => acao('baixar')} disabled={!!ocupado} className="flex items-center gap-1.5 h-11 min-h-[44px] min-w-[44px] px-3 rounded-lg border border-border bg-background hover:bg-muted text-foreground font-black text-xs disabled:opacity-60">
                  {ocupado === 'baixar' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">Baixar PDF</span>
                </button>
                <button onClick={() => acao('enviar')} disabled={!!ocupado} className="flex items-center gap-1.5 h-11 min-h-[44px] px-3 rounded-lg bg-[#1FA855] hover:bg-[#178a45] text-white font-black text-xs disabled:opacity-60">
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
        <ZoomRolagem className="flex-1 min-h-0 bg-neutral-100" interiorClassName="p-2 sm:p-6 flex flex-col items-center gap-3 sm:gap-5" reiniciarCom={`esquema-${esquema.chave}`}>
          {esquema.paginas.map((src, i) => (
            <img key={src} src={src} alt={`${esquema.titulo}, página ${i + 1} de ${esquema.paginas.length}`} width={1590} height={2248} decoding="async" draggable={false} className="w-full max-w-[794px] h-auto bg-white shadow-md select-none" />
          ))}
        </ZoomRolagem>
      </div>
    </div>
  );
}
