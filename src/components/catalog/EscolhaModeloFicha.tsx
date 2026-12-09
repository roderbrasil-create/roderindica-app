import React from 'react';
import { X, FileText, Download, Loader2, Package } from 'lucide-react';
import { useVoltarFecha } from '../../lib/useVoltarFecha';
import type { Product, ProductModel } from '../../types';

// Pedido da Gislene e da Heloísa (09/12/2026): no consultor, "Ver ficha" de um equipamento com mais de um
// modelo (ex.: Garra Rachadora GR600 e GR800) abre esta lista, e cada modelo pode ser aberto ou baixado.
// Antes abria só o modelo que a conversa estava mostrando, e a pessoa achava que o outro não existia.

interface Props {
  produto: Product;
  // modelo que a conversa estava mostrando: vem marcado e no topo
  modeloAtualId?: string;
  // parceiro e visitante só veem a ficha (regra do Jeferson): sem o botão Baixar
  podeBaixar: boolean;
  ocupadoId?: string | null;
  foto: (m: ProductModel) => string | undefined;
  resumo: (m: ProductModel) => string;
  onAbrir: (m: ProductModel) => void;
  onBaixar: (m: ProductModel) => void;
  onClose: () => void;
}

export function ordemDosModelos(modelos: ProductModel[], modeloAtualId?: string): ProductModel[] {
  const atual = modelos.find(m => m.id === modeloAtualId);
  if (!atual) return modelos;
  return [atual, ...modelos.filter(m => m.id !== atual.id)];
}

export function EscolhaModeloFicha({ produto, modeloAtualId, podeBaixar, ocupadoId, foto, resumo, onAbrir, onBaixar, onClose }: Props) {
  useVoltarFecha(true, onClose);
  const lista = ordemDosModelos(produto.models || [], modeloAtualId);

  return (
    <div
      role="dialog"
      aria-label={`Fichas de ${produto.name}`}
      style={{ paddingTop: 'max(env(safe-area-inset-top, 0px), 0.5rem)' }}
      className="fixed inset-0 z-[99990] bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white text-[#1B1E22] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 flex items-start justify-between gap-3 border-b border-[#E2E5E8] shrink-0">
          <div className="min-w-0">
            <p className="m-0 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#5B6168]">Escolha o modelo</p>
            <p className="m-0 mt-0.5 fonte-titulo text-[17px] font-extrabold leading-tight break-words">{produto.name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="h-11 w-11 -mr-2 shrink-0 rounded-lg flex items-center justify-center text-[#5B6168] hover:bg-[#F3F4F6]">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-3 space-y-2.5">
          {lista.map(m => {
            const f = foto(m);
            const r = resumo(m);
            const ocupado = ocupadoId === m.id;
            return (
              <div key={m.id} className={`rounded-2xl border bg-white p-3 ${m.id === modeloAtualId ? 'border-[#F6C400]' : 'border-[#E2E5E8]'}`}>
                <div className="flex items-center gap-3">
                  <span className="h-14 w-14 shrink-0 rounded-xl bg-gradient-to-b from-[#F4F5F6] to-[#E3E6E9] flex items-center justify-center overflow-hidden">
                    {f
                      ? <img src={f} alt="" className="max-w-full max-h-full object-contain p-1 mix-blend-multiply" loading="lazy" />
                      : <Package className="h-6 w-6 text-[#9AA1A9]" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="m-0 fonte-titulo text-[16.5px] font-extrabold leading-tight break-words">{m.name}</p>
                    {r && <p className="m-0 mt-1 text-[13px] leading-snug text-[#5B6168]">{r}</p>}
                  </div>
                </div>
                <div className={`mt-3 grid gap-2 ${podeBaixar ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <button type="button" onClick={() => onAbrir(m)} className="h-11 min-h-[44px] w-full rounded-xl border-2 border-[#1B1E22] bg-white font-extrabold text-[14.5px] flex items-center justify-center gap-1.5 active:scale-[0.98] transition">
                    <FileText className="h-4 w-4" /> Abrir
                  </button>
                  {podeBaixar && (
                    <button type="button" onClick={() => onBaixar(m)} disabled={ocupado} className="h-11 min-h-[44px] w-full rounded-xl bg-[#1B1E22] text-white font-extrabold text-[14.5px] flex items-center justify-center gap-1.5 active:scale-[0.98] transition disabled:opacity-60">
                      {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Baixar PDF
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
