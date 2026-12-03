// E-mail ao parceiro indicador quando o CRM (Roder Vision) avisa uma mudança na indicação.
// Parte PURA (sem rede, sem Firebase): o servidor chama montarEmailParceiroCrm e envia.
// O parceiro nunca vê percentual nem valor de comissão (mesma regra das notificações do app).
export type TipoEmailParceiro = 'orcamento' | 'venda' | 'perda';

const esc = (t: any) => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);

export const TEXTO_COMISSAO_FECHAMENTO = 'O valor da comissão será calculado após o fechamento do mês, junto com as demais indicações do mês.';

export function montarEmailParceiroCrm(tipo: TipoEmailParceiro, p: { parceiro: string; cliente: string; produto?: string; motivo?: string }): { assunto: string; html: string } {
  const nome = esc(p.cliente || 'seu cliente');
  const equip = p.produto ? ` (equipamento: <em>${esc(p.produto)}</em>)` : '';
  let cor = '#3b82f6', assunto = '', titulo = '', corpo = '';
  if (tipo === 'orcamento') {
    assunto = `Orçamento enviado ao cliente: sua indicação de ${p.cliente}`;
    titulo = 'Orçamento enviado ao cliente';
    corpo = `<p>O orçamento da sua indicação para <strong>${nome}</strong>${equip} foi enviado ao cliente. Agora é a fase de negociação, e nosso comercial segue em contato com ele.</p>`;
  } else if (tipo === 'venda') {
    cor = '#22c55e';
    assunto = `🎉 Parabéns! Sua indicação de ${p.cliente} virou venda`;
    titulo = 'Compra concluída';
    corpo = `<p>🎉 <strong>Parabéns!</strong> O cliente <strong>${nome}</strong>${equip} concluiu a compra a partir da sua indicação.</p>
      <div style="background:#f0fdf4;border-left:4px solid #22c55e;padding:15px;margin:20px 0;border-radius:0 6px 6px 0;"><p style="margin:0;color:#166534;font-size:14px;">${TEXTO_COMISSAO_FECHAMENTO}</p></div>`;
  } else {
    cor = '#ef4444';
    assunto = `Atualização: indicação de ${p.cliente} encerrada`;
    titulo = 'Negociação encerrada';
    corpo = `<p>A negociação da sua indicação para <strong>${nome}</strong>${equip} foi encerrada sem venda${p.motivo ? `. Motivo: ${esc(p.motivo)}` : ''}. Seguimos à disposição do cliente para futuras oportunidades.</p>`;
  }
  const html = `<div style="font-family:sans-serif;color:#333;max-width:600px;margin:0 auto;border:1px solid #eee;border-radius:8px;overflow:hidden;">
    <div style="background-color:${cor};color:white;padding:20px;text-align:center;"><h2 style="margin:0;text-transform:uppercase;">${titulo}</h2></div>
    <div style="padding:24px;line-height:1.6;"><p>Olá <strong>${esc(p.parceiro || 'Parceiro')}</strong>,</p>${corpo}
      <p style="font-size:13px;color:#666;">Você acompanha todo o andamento na plataforma <strong>RODER Indica</strong>.</p>
      <hr style="border:none;border-top:1px solid #eee;margin:25px 0 20px 0;"><p style="font-size:12px;color:#999;text-align:center;margin:0;">Roder Máquinas e Equipamentos Ltda.<br>Informativo automático de parceria.</p></div></div>`;
  return { assunto, html };
}

// E-mail interno (vendedora, gerência e diretoria): o pedido já veio do Roder Vision.
export function montarEmailPedidoVision(p: { cliente: string; pedido?: string; vendedora?: string }): { assunto: string; html: string } {
  const pedido = p.pedido ? ` ${esc(p.pedido)}` : '';
  const assunto = `Pedido${p.pedido ? ` ${p.pedido}` : ''} de ${p.cliente} já veio do Roder Vision`;
  const html = `<div style="font-family:sans-serif;color:#333;max-width:600px;margin:0 auto;border:1px solid #eee;border-radius:8px;overflow:hidden;">
    <div style="background-color:#3b82f6;color:white;padding:20px;text-align:center;"><h2 style="margin:0;text-transform:uppercase;">Pedido veio do Roder Vision</h2></div>
    <div style="padding:24px;line-height:1.6;"><p>O pedido${pedido} do cliente <strong>${esc(p.cliente)}</strong> já veio do Roder Vision e está ligado à indicação no Roder Indica${p.vendedora ? ` (vendedora: ${esc(p.vendedora)})` : ''}.</p>
      <p><strong>Ninguém precisa carregar o pedido manualmente.</strong> A comissão segue calculada pelo Indica, e o pagamento só depois da nota fiscal.</p>
      <p style="font-size:12px;color:#999;margin:20px 0 0 0;">Informativo automático do Roder Indica.</p></div></div>`;
  return { assunto, html };
}
