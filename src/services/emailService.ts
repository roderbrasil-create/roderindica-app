import { numeroWhats } from '../lib/utils';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getApiBaseUrl } from '../lib/utils';

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  fromName?: string;
  replyTo?: string;
  settings?: any;
}

export async function sendEmail(options: EmailOptions) {
  try {
    const baseUrl = getApiBaseUrl();
    const payload = { ...options };

    // a configuração de envio (com a senha) fica só no servidor
    delete (payload as any).settings;

    const response = await fetch(`${baseUrl}/api/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    });
    return await response.json();
  } catch (error) {
    console.error('Error in sendEmail:', error);
    return { success: false, error: 'Network error or server unavailable' };
  }
}

export async function shouldSendNotification(type: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'notifications'));
    if (!snap.exists()) return true; // Default to true if doc not configured
    const data = snap.data();
    if (data[type] === undefined) return true; // Default to true if key not in doc
    return !!data[type];
  } catch (error) {
    console.error('Error checking notification settings:', error);
    return true;
  }
}

// v2.1.2 - Forced sync for Luana notification
export async function getManagerEmails(): Promise<string[]> {
  const mandatory = [
    'gislene@roderbrasil.com.br', 
    'contato@roderbrasil.com.br', 
    'roderbrasil@gmail.com',
    'luanacamargo@roderbrasil.com.br',
    'jeferson@roderbrasil.com.br'
  ];
  try {
    const snap = await getDoc(doc(db, 'settings', 'notifications'));
    if (!snap.exists()) return mandatory;
    const data = snap.data();
    if (!data.manager_emails) return mandatory;
    const emailsStr = String(data.manager_emails || '');
    const list = emailsStr.split(',').map((e: string) => e.trim()).filter((e: string) => e !== '');
    
    // Ensure all mandatory ones are present
    mandatory.forEach(email => {
      if (!list.map(x => x.toLowerCase()).includes(email.toLowerCase())) {
        list.push(email);
      }
    });
    return list;
  } catch (error) {
    return mandatory;
  }
}

export async function notifyNewIndication(indication: any, partnerName: string, partnerEmail?: string) {
  try {
    console.log('[NOTIFICATION] notifyNewIndication force-enabled for partnerName:', partnerName);

    const managers = await getManagerEmails();
    
    // O parceiro não entra aqui: ele recebe a confirmação própria (notifyPartnerIndicationReceived).
    // Assim a gestão recebe UM e-mail só, com todos os endereços juntos.
    console.log('[NOTIFICATION] notifyNewIndication: Recipient list =', managers);
    
    if (managers.length === 0) {
      console.warn('[NOTIFICATION] notifyNewIndication: No manager emails found!');
      return;
    }

    // Fotos e vídeos sobem em segundo plano depois que a indicação é criada. Espera (até 45 s) as
    // anexadas chegarem para a gestão e a triagem verem tudo no mesmo e-mail; se demorar, vai sem elas.
    if (indication?.id) {
      const esperadas = Number(indication.expected_media) || 0;
      const limite = Date.now() + 45000;
      try {
        while (true) {
          const atual = await getDoc(doc(db, 'indications', indication.id));
          if (atual.exists()) {
            const dados: any = atual.data();
            indication = { ...indication, ...dados, description: indication.description || dados.description };
            const subidas = Array.isArray(dados.media_urls) ? dados.media_urls.length : 0;
            if (esperadas === 0 || subidas >= esperadas || dados.media_upload_status === 'completed') break;
          } else break;
          if (Date.now() > limite) break;
          await new Promise(r => setTimeout(r, 2000));
        }
      } catch (e) {
        console.warn('[NOTIFICATION] não foi possível reler a indicação para os anexos:', e);
      }
    }

    const observacaoHtml = indication.description ? `
          <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-left: 4px solid #f59e0b; padding: 14px; margin: 20px 0; border-radius: 6px;">
            <p style="margin: 0; font-size: 12px; font-weight: bold; color: #b45309; text-transform: uppercase;">Observação do indicador:</p>
            <p style="margin: 6px 0 0 0; font-size: 14px; color: #334155; white-space: pre-wrap;">${escaparHtml(indication.description)}</p>
          </div>` : '';

    const subject = `🔥 NOVO LEAD CADASTRADO: ${indication.client_name || indication.company_name} (via ${partnerName})`;

    // Build tracking rows based on referral source
    let trackingHtml = '';
    if (indication.lead_source === 'consultor_compartilhado') {
      trackingHtml = `
        <tr>
          <td style="padding: 8px 0; color: #666; border-bottom: 1px solid #f3f4f6;">Canal de Venda:</td>
          <td style="padding: 8px 0; font-weight: bold; color: #10b981; border-bottom: 1px solid #f3f4f6;">Consultor Técnico Compartilhado</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666; border-bottom: 1px solid #f3f4f6;">Compartilhado por:</td>
          <td style="padding: 8px 0; font-weight: bold; color: #f97316; border-bottom: 1px solid #f3f4f6;">${indication.shared_by_seller_name || 'Parceiro/Vendedor'} (${indication.shared_by_seller_email || 'Email não cadastrado'})</td>
        </tr>
      `;
    } else if (indication.lead_source === 'consultor_direto') {
      trackingHtml = `
        <tr>
          <td style="padding: 8px 0; color: #666; border-bottom: 1px solid #f3f4f6;">Canal de Venda:</td>
          <td style="padding: 8px 0; font-weight: bold; color: #3b82f6; border-bottom: 1px solid #f3f4f6;">Consultor Técnico Direto (Cliente)</td>
        </tr>
      `;
    }

    const html = `
      <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #f97316; color: white; padding: 20px; text-align: center;">
          <h2 style="margin: 0; text-transform: uppercase;">Nova Indicação Recebida</h2>
          <p style="margin: 5px 0 0 0; opacity: 0.9;">Um novo negócio foi registrado no sistema por <strong>${partnerName}</strong></p>
        </div>
        
        <div style="padding: 24px;">
          <div style="background-color: #fdf2f7; border-left: 4px solid #f97316; padding: 15px; margin-bottom: 20px;">
             <p style="margin: 0; font-weight: bold; color: #7c2d12; font-size: 16px;">CLIENTE: ${indication.client_name || indication.company_name}</p>
          </div>

          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; color: #666; width: 140px; border-bottom: 1px solid #f3f4f6;">Origem / Indicador:</td>
              <td style="padding: 8px 0; font-weight: bold; color: #f97316; border-bottom: 1px solid #f3f4f6;">${partnerName}</td>
            </tr>
            ${trackingHtml}
            <tr>
              <td style="padding: 8px 0; color: #666; border-bottom: 1px solid #f3f4f6;">WhatsApp Cliente:</td>
              <td style="padding: 8px 0; font-weight: bold; border-bottom: 1px solid #f3f4f6;">${indication.client_phone || indication.phone || 'Não informado'}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #666; border-bottom: 1px solid #f3f4f6;">Nome da Empresa:</td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f3f4f6;">${indication.company_name || 'N/A'}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #666; border-bottom: 1px solid #f3f4f6;">Cidade/UF:</td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f3f4f6;">${indication.city || '-'}/${indication.state || '-'}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #666; border-bottom: 1px solid #f3f4f6;">Equipamento:</td>
              <td style="padding: 8px 0; color: #f97316; font-weight: bold; border-bottom: 1px solid #f3f4f6;">${indication.product_name || 'Personalizado'}</td>
            </tr>
          </table>

          ${observacaoHtml}
          ${blocoAnexosHtml(indication)}

          <div style="margin-top: 30px; text-align: center;">
            <a href="https://roderindica.roderbrasil.com.br/triagem" style="background-color: #f97316; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">ACESSAR TRIAGEM NO SISTEMA</a>
          </div>
        </div>
      </div>
    `;

    const destinatarios = Array.from(new Map(managers.map(e => [e.trim().toLowerCase(), e.trim()])).values()).join(', ');
    console.log('[NOTIFICATION] notifyNewIndication: e-mail único para:', destinatarios);
    const res = await sendEmail({ to: destinatarios, subject, html });
    const results = [{ email: destinatarios, success: res?.success || false, data: res }];
    return { success: true, results };
  } catch (err) {
    console.error('Erro crítico ao notificar nova indicação:', err);
  }
}

export async function notifyPartnerIndicationReceived(indication: any, partnerEmail: string, partnerName: string) {
  if (!(await shouldSendNotification('confirmation_partner'))) return;
  if (!partnerEmail || partnerEmail.endsWith('@mobile.roder.com.br')) return;

  const subject = `Confirmação de Recebimento: Sua indicação de ${indication.client_name}`;
  const html = `
    <div style="font-family: sans-serif; color: #333;">
      <h2 style="color: #eab308;">Olá ${partnerName},</h2>
      <p>Recebemos com sucesso a sua indicação para <strong>${indication.client_name}</strong>.</p>
      
      <p>Gostaríamos de informar que nossa equipe comercial já foi notificada. Em breve, um de nossos vendedores entrará em contato para dar continuidade ao atendimento e buscar o fechamento do negócio.</p>
      
      <div style="background: #f9f9f9; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #eab308;">
        <p style="margin: 0;"><strong>Equipamento:</strong> ${indication.product_name}</p>
        <p style="margin: 5px 0 0 0;"><strong>Status Inicial:</strong> Em Triagem</p>
      </div>

      <p>Você pode acompanhar o andamento desta e de outras indicações diretamente no seu painel no sistema <strong>Roder Indica</strong>.</p>
      
      <p>Agradecemos pela confiança e pela parceria!</p>
      
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="font-size: 12px; color: #666;">Atenciosamente,<br>Equipe Roder Máquinas</p>
    </div>
  `;

  await sendEmail({ to: partnerEmail, subject, html });
}

export async function notifyPartnerBudgetSent(indication: any, partnerEmail: string, partnerName: string, sellerName: string, sellerPhone?: string) {
  if (!partnerEmail || partnerEmail.endsWith('@mobile.roder.com.br')) return;
  
  const subject = `Orçamento Enviado: Sua indicação de ${indication.client_name}`;
  
  // Format WhatsApp link for the seller if they have phone number
  let contactSection = '';
  if (sellerPhone) {
    const cleanPhone = sellerPhone.replace(/\D/g, '');
    const waLink = `https://wa.me/55${cleanPhone}?text=Olá%20${encodeURIComponent(sellerName)},%20sou%20o%20parceiro%20${encodeURIComponent(partnerName)}%20e%20gostaria%20de%20saber%20da%20indicação%20de%20${encodeURIComponent(indication.client_name)}`;
    contactSection = `
      <p style="margin: 15px 0 5px 0;">Você pode falar diretamente com o vendedor responsável pelo WhatsApp:</p>
      <div style="margin: 10px 0;">
        <a href="${waLink}" style="background: #25d366; color: #fff; padding: 10px 18px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px; display: inline-block;">Falar com ${sellerName} no WhatsApp</a>
      </div>
    `;
  } else {
    contactSection = `<p>O vendedor responsável pelo atendimento é <strong>${sellerName}</strong>.</p>`;
  }

  const html = `
    <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #f97316; color: white; padding: 20px; text-align: center;">
        <h2 style="margin: 0; text-transform: uppercase;">Orçamento Enviado ao Cliente!</h2>
        <p style="margin: 5px 0 0 0; opacity: 0.9;">Sua indicação está avançando no comercial da RODER</p>
      </div>
      
      <div style="padding: 24px; line-height: 1.6;">
        <p>Olá <strong>${partnerName}</strong>,</p>
        
        <p>Temos ótimas notícias! O orçamento técnico-comercial foi enviado com sucesso para o cliente <strong>${indication.client_name}</strong> (empresa: <em>${indication.company_name || 'Não informada'}</em>) referente ao equipamento <strong>${indication.product_name || 'equipamento solicitado'}</strong>.</p>
        
        <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 0 6px 6px 0;">
          <p style="margin: 0; font-weight: bold; color: #b45309; font-size: 15px;">"Esperamos que esta venda seja concluída!"</p>
        </div>

        <p><strong>Acompanhamento da Negociação:</strong></p>
        <p>A plataforma <strong>RODER Indica</strong> é o seu canal oficial exclusivo para verificar o progresso, ver o status atualizado e acompanhar os seus ganhos em tempo real.</p>
        
        <div style="border-top: 1px solid #eee; margin-top: 20px; padding-top: 15px;">
          ${contactSection}
        </div>
        
        <p style="font-size: 13px; color: #666; margin-top: 25px;">Qualquer alteração relevante de status na negociação (como andamento, faturamento ou encerramento) será enviada automaticamente para o seu e-mail.</p>
        
        <hr style="border: none; border-top: 1px solid #eee; margin: 25px 0 20px 0;">
        <p style="font-size: 12px; color: #999; text-align: center; margin: 0;">Roder Máquinas e Equipamentos Ltda.<br>Este é um e-mail automático de acompanhamento de parceria.</p>
      </div>
    </div>
  `;

  await sendEmail({ to: partnerEmail, subject, html, fromName: 'Roder Indica' });
}

export async function notifyStatusChange(indication: any, partnerEmail: string, partnerName: string, sellerName?: string) {
  if (!(await shouldSendNotification('status_change_partner'))) return;
  if (!partnerEmail || partnerEmail.endsWith('@mobile.roder.com.br')) return;

  const statusMap: any = {
    'new': 'Nova Indicação',
    'triagem': 'Em Triagem',
    'negotiating': 'Em Negociação',
    'sold': 'Venda Concluída! ✅',
    'lost': 'Negociação Encerrada (Perdida) ❌',
    'cancelled': 'Indicação Cancelada ❌',
    'archived': 'Arquivada (Duplicidade)'
  };

  const status = indication.status || 'negotiating';
  const statusLabel = statusMap[status] || status;

  let headerColor = '#f97316'; // orange
  let title = `Atualização da sua indicação: ${indication.client_name}`;
  let customMessage = '';

  if (status === 'sold') {
    headerColor = '#22c55e'; // green
    title = `🎉 PARABÉNS! Sua indicação de ${indication.client_name} foi CONCLUÍDA!`;
    customMessage = `
      <div style="background-color: #f0fdf4; border-left: 4px solid #22c55e; padding: 15px; margin: 20px 0; border-radius: 0 6px 6px 0;">
        <p style="margin: 0; font-weight: bold; color: #15803d; font-size: 15px;">Faturamento Confirmado!</p>
        <p style="margin: 5px 0 0 0; color: #166534; font-size: 13px;">O cliente concluiu a compra a partir da sua indicação. O valor da comissão será calculado após o fechamento do mês, junto com as demais indicações do mês. Agradecemos imensamente pela excelente indicação!</p>
      </div>
    `;
  } else if (status === 'lost' || status === 'cancelled') {
    headerColor = '#ef4444'; // red
    title = `Atualização: Indicação de ${indication.client_name} finalizada`;
    customMessage = `
      <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0; border-radius: 0 6px 6px 0;">
        <p style="margin: 0; font-weight: bold; color: #991b1b; font-size: 14px;">Negociação Encerrada sem Venda</p>
        <p style="margin: 5px 0 0 0; color: #7f1d1d; font-size: 13px;">Infelizmente este lead não seguiu com a compra do equipamento neste momento. Continuamos à disposição do cliente para futuras oportunidades.</p>
      </div>
    `;
  } else if (status === 'negotiating') {
    headerColor = '#3b82f6'; // blue
    title = `Sua indicação de ${indication.client_name} está em Negociação`;
    customMessage = `
      <p>Nosso setor comercial de fábrica já está em contato ativo com o cliente, tirando dúvidas técnicas sobre a máquina base e elaborando as melhores condições técnicas para o fechamento.</p>
    `;
  }

  const subject = title;

  const html = `
    <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden;">
      <div style="background-color: ${headerColor}; color: white; padding: 20px; text-align: center;">
        <h2 style="margin: 0; text-transform: uppercase;">Atualização de Status</h2>
        <p style="margin: 5px 0 0 0; opacity: 0.9;">Acompanhe o progresso da sua indicação</p>
      </div>
      
      <div style="padding: 24px; line-height: 1.6;">
        <p>Olá <strong>${partnerName}</strong>,</p>
        
        <p>Gostaríamos de informar que a sua indicação para <strong>${indication.client_name}</strong> (referente ao equipamento: <em>${indication.product_name || 'Equipamento Roder'}</em>) mudou de status.</p>
        
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 15px; border-radius: 6px; text-align: center; margin: 20px 0;">
          <span style="font-size: 13px; color: #64748b; text-transform: uppercase; display: block; font-weight: bold; letter-spacing: 0.5px;">Novo Status:</span>
          <span style="font-size: 18px; font-weight: bold; color: ${headerColor}; display: block; margin-top: 5px;">${statusLabel}</span>
        </div>

        ${customMessage}

        <p><strong>Canal de Acompanhamento:</strong></p>
        <p>Lembramos que a plataforma <strong>RODER Indica</strong> é o único canal de acompanhamento oficial onde você pode verificar o progresso detalhado de suas negociações, o histórico e os valores de comissões agendadas.</p>
        
        ${sellerName ? `<p style="font-size: 13px; color: #666; border-top: 1px solid #eee; padding-top: 15px; margin-top: 20px;">Vendedor responsável na fábrica: <strong>${sellerName}</strong></p>` : ''}
        
        <hr style="border: none; border-top: 1px solid #eee; margin: 25px 0 20px 0;">
        <p style="font-size: 12px; color: #999; text-align: center; margin: 0;">Roder Máquinas e Equipamentos Ltda.<br>Informativo automático de parceria.</p>
      </div>
    </div>
  `;

  await sendEmail({ to: partnerEmail, subject, html, fromName: 'Roder Indica' });
}

export async function notifyCommissionApproved(commission: any, partnerEmail: string, partnerName: string) {
  if (!(await shouldSendNotification('commission_approved_partner'))) return;
  if (!partnerEmail || partnerEmail.endsWith('@mobile.roder.com.br')) return;

  const subject = `Comissão Aprovada! 💸`;
  const html = `
    <div style="font-family: sans-serif; color: #333;">
      <h2>Ótima notícia, ${partnerName}!</h2>
      <p>O seu pagamento de comissão no valor de <strong>R$ ${commission.value.toLocaleString('pt-BR')}</strong> foi aprovado e processado pelo nosso financeiro.</p>
      
      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #22c55e;">
        <p style="margin: 0;"><strong>Status:</strong> Pago ✅</p>
        <p style="margin: 5px 0 0 0;"><strong>Valor:</strong> R$ ${commission.value.toLocaleString('pt-BR')}</p>
      </div>

      <p>Obrigado por sua parceria contínua com a Roder. Continue indicando para faturar ainda mais!</p>
      
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="font-size: 12px; color: #666;">Equipe Financeira Roder.</p>
    </div>
  `;

  await sendEmail({ to: partnerEmail, subject, html });
}

export async function sendBudgetToClient(indication: any, clientEmail: string, budgetUrl: string, sellerName: string) {
  const subject = `Orçamento Equipamento Roder - ${indication.product_name}`;
  const html = `
    <div style="font-family: sans-serif; color: #333;">
      <h2>Olá ${indication.client_name},</h2>
      <p>É um prazer atendê-lo. Conforme solicitado, segue o orçamento para o equipamento <strong>${indication.product_name}</strong>.</p>
      
      <div style="margin: 30px 0;">
        <a href="${budgetUrl}" style="background: #eab308; color: #fff; padding: 15px 25px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">Visualizar Orçamento (PDF)</a>
      </div>

      <p>Em caso de dúvidas, fico à sua disposição.</p>
      
      <div style="margin-top: 40px; border-top: 1px solid #eee; padding-top: 20px;">
        <p>Atenciosamente,</p>
        <p><strong>${sellerName}</strong></p>
        <p>Comercial Roder</p>
        <p><img src="https://roderbrasil.com.br/wp-content/uploads/2024/05/Logo-Roder-Horizontal.png" alt="Roder" style="height: 30px;"></p>
      </div>
    </div>
  `;

  return await sendEmail({ 
    to: clientEmail, 
    subject, 
    html,
    fromName: `${sellerName} - Roder`
  });
}

export async function sendThankYouEmail(clientName: string, clientEmail: string, fairName: string) {
  const subject = `Obrigado pela visita na ${fairName}! - Roder Brasil`;
  const html = `
    <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; padding: 30px; border-radius: 15px;">
      <div style="text-align: center; margin-bottom: 25px;">
        <img src="https://roderbrasil.com.br/wp-content/uploads/2024/05/Logo-Roder-Horizontal.png" alt="Roder Brasil" style="height: 50px;">
      </div>
      
      <h2 style="color: #22c55e;">Olá ${clientName},</h2>
      
      <p style="font-size: 16px; line-height: 1.6;">Gostaríamos de agradecer imensamente pela sua visita ao nosso estande na <strong>${fairName}</strong>!</p>
      
      <p style="font-size: 16px; line-height: 1.6;">Foi um prazer conhecer você e entender melhor suas necessidades operacionais. Já registramos sua solicitação em nosso sistema.</p>
      
      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 20px; border-radius: 10px; margin: 25px 0;">
        <p style="margin: 0; font-weight: bold; color: #166534;">Próximos Passos:</p>
        <p style="margin: 10px 0 0 0; color: #15803d;">Nossa equipe comercial já está analisando seu perfil e em breve um de nossos vendedores entrará em contato para dar continuidade ao atendimento e formalizar sua proposta.</p>
      </div>

      <p style="font-size: 16px; line-height: 1.6;">Enquanto isso, você pode conhecer mais sobre nossas soluções em nosso site oficial.</p>
      
      <p style="text-align: center; margin: 30px 0;">
        <a href="https://roderbrasil.com.br" style="display: inline-block; background: #22c55e; color: #fff; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">Visitar Site da Roder</a>
      </p>
      
      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
      
      <p style="font-size: 12px; color: #999; text-align: center;">
        Roder Brasil - Tecnologia em Equipamentos Florestais e Agrícolas<br>
        Este é um e-mail automático enviado após o seu cadastro em nosso estande.
      </p>
    </div>
  `;

  return await sendEmail({ 
    to: clientEmail, 
    subject, 
    html,
    fromName: 'Roder Brasil'
  });
}

export async function notifyLuanaNewFairLead(lead: any, fairName: string) {
  const managers = await getManagerEmails();
  const subject = `NOVO LEAD FEIRA: ${lead.name} (${fairName})`;
  const html = `
    <div style="font-family: sans-serif; color: #333;">
      <h2 style="color: #22c55e;">Roder Indica V2 - Novo Lead Feira</h2>
      <p>Um novo lead acaba de ser capturado na feira <strong>${fairName}</strong>!</p>
      
      <div style="background: #f9f9f9; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #ddd;">
        <p><strong>Lead/Cliente:</strong> ${lead.name}</p>
        <p><strong>WhatsApp:</strong> ${lead.phone || 'N/A'}</p>
        <p><strong>E-mail:</strong> ${lead.email || 'N/A'}</p>
        <p><strong>Empresa:</strong> ${lead.company || 'N/A'}</p>
        <p><strong>Interesses:</strong> ${(lead.interest_products || []).join(', ')}</p>
        <p><strong>Vendedor:</strong> ${lead.salesperson_name}</p>
      </div>
  
      <p>Acesse o painel de triagem de feiras para gerenciar este lead.</p>
      <a href="${window.location.origin}/fairs/triagem" style="display: inline-block; background: #22c55e; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">Ver Triagem de Feiras</a>
    </div>
  `;

  // Send a single email with all manager recipients to avoid concurrent connection rate limits on Gmail SMTP
  const recipientString = managers.join(', ');
  console.log('[NOTIFICATION] notifyLuanaNewFairLead: Sending single combined email to:', recipientString);
  const result = await sendEmail({ to: recipientString, subject, html });
  return { success: result.success, count: managers.length };
}

export const ASSUNTO_ESTOQUE_ATUALIZADO = `Estoque de Pronta Entrega Atualizado! 📦 - Roder Brasil`;

/** Corpo do e-mail de estoque atualizado (usado pela tela e pelo aviso automático do servidor). */
export function htmlEstoqueAtualizado(appOrigin: string): string {
  const appUrl = `${appOrigin}/login`;
  const stockUrl = `${appOrigin}/stock_holder`;
  const logoUrl = `${appOrigin}/roder-logo-ficha.png`;
  return `
    <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; padding: 30px; border-radius: 15px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 25px;">
        <img src="${logoUrl}" alt="Roder Brasil" style="height: 50px;">
      </div>

      <h2 style="color: #eab308; text-align: center; font-size: 22px; margin-bottom: 20px;">Estoque de Pronta Entrega Atualizado! 📦</h2>

      <p style="font-size: 16px; line-height: 1.6; color: #475569;">Olá,</p>

      <p style="font-size: 16px; line-height: 1.6; color: #475569;">O nosso <strong>estoque de produtos a pronta entrega</strong> (Fábrica e Filial Sinop) foi atualizado e já está pronto para ser oferecido aos seus clientes.</p>

      <div style="background: #fef08a; border-left: 4px solid #eab308; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0 0 10px 0; font-size: 16px; color: #854d0e; font-weight: bold;">Entre no Roder Indica e:</p>
        <p style="margin: 0; font-size: 15px; color: #854d0e; line-height: 1.8;">
          ✅ Veja os equipamentos disponíveis agora<br>
          ✅ Tire dúvidas técnicas com o Consultor Técnico Roder<br>
          ✅ Faça a indicação do seu cliente em poucos minutos
        </p>
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${appUrl}" style="display: inline-block; background-color: #eab308; color: #ffffff !important; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">Entrar no aplicativo 🚀</a>
      </div>

      <p style="font-size: 14px; line-height: 1.5; color: #64748b; text-align: center;">
        Quer só olhar a lista de estoque? <a href="${stockUrl}" style="color: #3b82f6; text-decoration: underline;">Ver estoque de pronta entrega</a>
      </p>

      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 35px 0;">

      <p style="font-size: 12px; color: #94a3b8; text-align: center; line-height: 1.4;">
        Roder Brasil - Tecnologia em Equipamentos Florestais e Agrícolas<br>
        Este é um e-mail informativo do sistema Roder Indica V2.
      </p>
    </div>
  `;
}

export async function notifyStockUpdate(emails: string[], appOrigin: string) {
  const subject = ASSUNTO_ESTOQUE_ATUALIZADO;
  const html = htmlEstoqueAtualizado(appOrigin);

  // Send emails using Promise.all
  const results = await Promise.all(
    emails.map(async (email) => {
      try {
        return await sendEmail({
          to: email,
          subject,
          html,
          fromName: 'Roder Brasil'
        });
      } catch (err) {
        console.error(`Failed to send stock update email to ${email}:`, err);
        return { success: false, error: err };
      }
    })
  );

  const successful = results.filter(r => r && r.success).length;
  return { success: true, total: emails.length, sent: successful };
}

export async function notifyClosedOrder(params: {
  indication: any;
  sellerName: string;
  sellerEmail: string;
  saleValue: number;
  saleDate: string;
}) {
  const { indication, sellerName, sellerEmail, saleValue, saleDate } = params;
  
  const formattedSaleDate = saleDate ? saleDate.split('-').reverse().join('/') : '-';
  
  const recipients = [
    'gislene@roderbrasil.com.br',
    'jeferson@roderbrasil.com.br',
    'financeiro@roderbrasil.com.br',
    'contato@roderbrasil.com.br'
  ];
  
  if (sellerEmail && !recipients.map(r => r.toLowerCase()).includes(sellerEmail.toLowerCase())) {
    recipients.push(sellerEmail);
  }

  const subject = `PEDIDO FECHADO: ${indication.client_name} - Pedido #${indication.sale_order_number || ''}`;

  let productsHtml = '';
  if (indication.commissioned_products && indication.commissioned_products.length > 0) {
    productsHtml = `
      <table style="width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 14px;">
        <thead>
          <tr style="background-color: #f8fafc; border-bottom: 2px solid #e2e8f0; text-align: left;">
            <th style="padding: 10px; font-weight: bold; color: #475569;">Equipamento/Produto</th>
            <th style="padding: 10px; font-weight: bold; color: #475569; text-align: center;">Qtd</th>
            <th style="padding: 10px; font-weight: bold; color: #475569; text-align: right;">Vlr Unitário</th>
            <th style="padding: 10px; font-weight: bold; color: #475569; text-align: right;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${indication.commissioned_products.map((p: any) => `
            <tr style="border-bottom: 1px solid #e2e8f0;">
              <td style="padding: 10px; color: #1e293b;">
                <strong style="display: block;">${p.name}</strong>
                <span style="font-size: 11px; color: #64748b; font-family: monospace;">${p.code}</span>
              </td>
              <td style="padding: 10px; text-align: center; color: #475569;">${p.quantity}</td>
              <td style="padding: 10px; text-align: right; color: #475569;">R$ ${(p.base_value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td style="padding: 10px; text-align: right; font-weight: bold; color: #0f172a;">R$ ${((p.base_value || 0) * p.quantity).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } else {
    productsHtml = `<p style="font-size: 14px; color: #64748b; font-style: italic;">Nenhum produto oficial vinculado.</p>`;
  }

  const html = `
    <div style="font-family: sans-serif; color: #333; max-width: 650px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 30px; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
      <div style="text-align: center; margin-bottom: 25px; border-bottom: 1px solid #f1f5f9; padding-bottom: 20px;">
        <img src="https://roderbrasil.com.br/wp-content/uploads/2024/05/Logo-Roder-Horizontal.png" alt="Roder Brasil" style="height: 45px;">
        <h2 style="color: #16a34a; font-size: 22px; margin: 15px 0 5px 0; font-weight: bold; text-transform: uppercase;">A Negociação foi Concluída! 🚀</h2>
        <p style="color: #64748b; font-size: 14px; margin: 0;">Pedido de Venda fechado no sistema Roder Indica V2</p>
      </div>
      
      <p style="font-size: 15px; line-height: 1.6; color: #334155;">Olá,</p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155;">Gostaríamos de informar que um novo pedido de venda foi finalizado com sucesso por <strong>${sellerName}</strong> (${sellerEmail}).</p>
      
      <div style="background-color: #f0fdf4; border-left: 4px solid #16a34a; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <h3 style="margin: 0 0 12px 0; color: #14532d; font-size: 16px; text-transform: uppercase; font-weight: 800; border-bottom: 1px solid #bbf7d0; padding-bottom: 6px;">
          Dados do Pedido de Venda
        </h3>
        <table style="font-size: 14px; border-collapse: collapse; width: 100%;">
          <tr>
            <td style="padding: 4px 0; color: #15803d; font-weight: bold; width: 40%;">Nº Pedido de Venda:</td>
            <td style="padding: 4px 0; color: #1e293b; font-weight: bold;">#${indication.sale_order_number || 'Não informado'}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #15803d; font-weight: bold;">Data do Pedido:</td>
            <td style="padding: 4px 0; color: #1e293b;">${formattedSaleDate}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #15803d; font-weight: bold;">Previsão de Entrega:</td>
            <td style="padding: 4px 0; color: #1e293b;">${indication.delivery_date ? indication.delivery_date.split('-').reverse().join('/') : 'Não informada'}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #15803d; font-weight: bold;">Valor Total:</td>
            <td style="padding: 4px 0; color: #16a34a; font-weight: 905; font-size: 16px;">R$ ${saleValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #15803d; font-weight: bold;">Vendedor:</td>
            <td style="padding: 4px 0; color: #1e293b;">${sellerName}</td>
          </tr>
        </table>
      </div>

      <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #e2e8f0;">
        <h3 style="margin: 0 0 12px 0; color: #334155; font-size: 16px; text-transform: uppercase; font-weight: 800; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px;">
          Informações do Cliente
        </h3>
        <table style="font-size: 14px; border-collapse: collapse; width: 100%;">
          <tr>
            <td style="padding: 4px 0; color: #475569; font-weight: bold; width: 30%;">Razão Social:</td>
            <td style="padding: 4px 0; color: #0f172a; font-weight: bold;">${indication.client_name || '-'}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #475569; font-weight: bold;">CNPJ/CPF:</td>
            <td style="padding: 4px 0; color: #334155; font-family: monospace;">${indication.client_cnpj || '-'}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #475569; font-weight: bold;">Código ERP:</td>
            <td style="padding: 4px 0; color: #334155; font-weight: bold;">${indication.client_code || 'Não cadastrado'}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #475569; font-weight: bold;">Cidade/UF:</td>
            <td style="padding: 4px 0; color: #334155;">${indication.city || '-'}/${indication.state || '-'}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #475569; font-weight: bold;">E-mail:</td>
            <td style="padding: 4px 0; color: #334155;">${indication.client_email || 'Não informado'}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #475569; font-weight: bold;">WhatsApp:</td>
            <td style="padding: 4px 0; color: #334155;">${indication.client_phone || 'Não informado'}</td>
          </tr>
        </table>
      </div>

      <div style="margin: 20px 0;">
        <h3 style="margin: 0 0 10px 0; color: #1e293b; font-size: 15px; text-transform: uppercase; font-weight: bold;">Equipamentos no Pedido</h3>
        ${productsHtml}
      </div>

      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 30px 0;">
      
      <p style="font-size: 11px; color: #94a3b8; text-align: center; line-height: 1.4; margin: 0;">
        Roder Brasil - Tecnologia em Equipamentos Florestais e Agrícolas<br>
        Este é um e-mail automático gerado pelo sistema Roder Indica V2 após a finalização de faturamento.
      </p>
    </div>
  `;

  // Send a single email with all recipients to avoid concurrent connection rate limits on Gmail SMTP
  const recipientString = recipients.join(', ');
  console.log('[NOTIFICATION] notifyClosedOrder: Sending single combined email to:', recipientString);
  const result = await sendEmail({
    to: recipientString,
    subject,
    html,
    fromName: 'Roder Indica'
  });

  return { success: result.success, total: recipients.length };
}


// Tipo do anexo pelo nome do arquivo gravado no link do Storage (o link guarda o caminho codificado)
function tipoDoAnexo(url: string): 'imagem' | 'video' | 'audio' | 'arquivo' {
  let caminho = url;
  try { caminho = decodeURIComponent(url.split('?')[0]); } catch { /* usa o link cru */ }
  const ext = (caminho.split('.').pop() || '').toLowerCase();
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif', 'bmp'].includes(ext)) return 'imagem';
  if (['mp4', 'mov', 'webm', 'avi', 'mkv', '3gp', 'm4v'].includes(ext)) return 'video';
  if (['mp3', 'm4a', 'wav', 'ogg', 'aac', 'opus'].includes(ext)) return 'audio';
  return 'arquivo';
}

function nomeDoAnexo(url: string): string {
  try {
    const caminho = decodeURIComponent(url.split('?')[0]);
    const nome = caminho.split('/').pop() || 'arquivo';
    return nome.replace(/^\d{10,}_/, '');
  } catch { return 'arquivo'; }
}

function escaparHtml(t: any): string {
  return String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Bloco "Fotos, vídeos e arquivos da indicação" do e-mail do vendedor: tudo que foi anexado entra,
// fotos aparecem na hora e o resto vira botão com o link (e-mail não carrega vídeo dentro).
export function blocoAnexosHtml(indication: any): string {
  const urls: string[] = Array.isArray(indication?.media_urls) ? indication.media_urls.filter((u: any) => typeof u === 'string' && u) : [];
  if (urls.length === 0) return '';
  const imagens = urls.filter(u => tipoDoAnexo(u) === 'imagem');
  const outros = urls.filter(u => tipoDoAnexo(u) !== 'imagem');
  const rotulo = { video: '🎬 Vídeo', audio: '🎧 Áudio', arquivo: '📎 Arquivo' } as const;
  return `
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 18px; margin: 20px 0; border-radius: 8px;">
      <h3 style="margin: 0 0 10px 0; color: #1e293b; font-size: 15px; text-transform: uppercase; font-weight: 800; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
        Fotos, vídeos e arquivos da indicação (${urls.length})
      </h3>
      ${imagens.length ? `<div>${imagens.map(u => `
        <a href="${escaparHtml(u)}" style="text-decoration: none;"><img src="${escaparHtml(u)}" alt="Foto da indicação" width="170" style="width: 170px; max-width: 45%; height: auto; border-radius: 6px; border: 1px solid #cbd5e1; margin: 0 6px 6px 0;"></a>`).join('')}</div>` : ''}
      ${outros.map(u => {
        const t = tipoDoAnexo(u) as 'video' | 'audio' | 'arquivo';
        return `<p style="margin: 6px 0;"><a href="${escaparHtml(u)}" style="display: inline-block; background-color: #1e293b; color: #ffffff; padding: 8px 14px; border-radius: 6px; font-size: 13px; font-weight: bold; text-decoration: none;">${rotulo[t]}: ${escaparHtml(nomeDoAnexo(u))}</a></p>`;
      }).join('')}
      <p style="margin: 8px 0 0 0; font-size: 11px; color: #64748b;">Clique na foto ou no botão para abrir em tamanho original.</p>
    </div>`;
}

export async function notifyLeadAssignment(
  indication: any,
  seller: { name: string; email: string; phone?: string },
  partner: { name: string; email: string; phone?: string }
) {
  try {
    console.log('[NOTIFICATION] notifyLeadAssignment triggering for:', indication.client_name);

    // Fotos e vídeos sobem em segundo plano depois que a indicação é criada: lê a versão mais nova
    // para o vendedor receber tudo o que foi anexado, e não só o que estava na tela da triagem.
    if (indication?.id) {
      try {
        const atual = await getDoc(doc(db, 'indications', indication.id));
        if (atual.exists()) indication = { ...indication, ...atual.data() };
      } catch (e) {
        console.warn('[NOTIFICATION] não foi possível reler a indicação, usando a cópia da tela:', e);
      }
    }

    // 1. Send email to the designated internal salesperson
    const sellerSubject = `🚀 NOVO LEAD COMERCIAL: ${indication.client_name || 'Cliente'} - Parceiro: ${partner.name}`;
    
    // Formatting items if any
    let itemsListHtml = '';
    if (indication.items && indication.items.length > 0) {
      itemsListHtml = `
        <div style="margin-top: 15px;">
          <p style="margin: 0 0 5px 0; font-size: 13px; font-weight: bold; color: #475569; text-transform: uppercase;">Equipamentos Solicitados:</p>
          <div style="display: flex; flex-wrap: wrap; gap: 6px;">
            ${indication.items.map((item: any) => `
              <span style="display: inline-block; background-color: #f1f5f9; border: 1px solid #cbd5e1; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; color: #1e293b; margin-right: 5px; margin-bottom: 5px;">
                ${item.quantity}x ${item.product_name}
              </span>
            `).join('')}
          </div>
        </div>
      `;
    }

    const sellerHtml = `
      <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); background-color: #ffffff;">
        <div style="background-color: #f97316; color: white; padding: 24px; text-align: center;">
          <img src="https://roderbrasil.com.br/wp-content/uploads/2024/05/Logo-Roder-Horizontal.png" alt="Roder" style="height: 35px; filter: brightness(0) invert(1); margin-bottom: 10px;">
          <h2 style="margin: 0; text-transform: uppercase; font-size: 20px; font-weight: bold; letter-spacing: 0.5px;">Novo Lead Atribuído</h2>
          <p style="margin: 5px 0 0 0; opacity: 0.9; font-size: 14px;">Você foi designado(a) para realizar o atendimento desta indicação</p>
        </div>
        
        <div style="padding: 24px; line-height: 1.6;">
          <p style="font-size: 15px; margin-top: 0;">Olá <strong>${seller.name}</strong>,</p>
          <p style="font-size: 15px; color: #475569;">Um novo lead vindo do canal de indicações da RODER foi direcionado para você. Você deve dar continuidade ao atendimento técnico-comercial e registrar o progresso no <strong>Roder Indica</strong>.</p>
          
          <!-- Client Card -->
          <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 18px; margin: 20px 0; border-radius: 4px;">
            <h3 style="margin: 0 0 10px 0; color: #b45309; font-size: 15px; text-transform: uppercase; font-weight: 800; border-bottom: 1px solid #fef3c7; padding-bottom: 4px;">
              Informações do Cliente
            </h3>
            <table style="font-size: 13px; border-collapse: collapse; width: 100%;">
              <tr>
                <td style="padding: 4px 0; color: #b45309; font-weight: bold; width: 35%;">Cliente:</td>
                <td style="padding: 4px 0; color: #1e293b; font-weight: bold;">${indication.client_name || indication.client_person_name || 'Não informado'}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #b45309; font-weight: bold;">Localização:</td>
                <td style="padding: 4px 0; color: #1e293b;">${indication.client_location || 'Não informada'}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #b45309; font-weight: bold;">WhatsApp / Contato:</td>
                <td style="padding: 4px 0; color: #1e293b; font-weight: bold;">${indication.client_phone || 'Não informado'}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #b45309; font-weight: bold;">Máquina Base:</td>
                <td style="padding: 4px 0; color: #1e293b;">${indication.base_machine || 'Não informada'} ${indication.machine_details || ''}</td>
              </tr>
            </table>
            ${itemsListHtml}
            ${indication.description ? `
              <div style="margin-top: 12px; padding-top: 10px; border-top: 1px dashed #fef3c7;">
                <p style="margin: 0; font-size: 11px; font-weight: bold; color: #b45309; text-transform: uppercase;">Observação / Descrição da Necessidade:</p>
                <p style="margin: 3px 0 0 0; font-size: 13px; color: #334155; white-space: pre-wrap;">${escaparHtml(indication.description)}</p>
              </div>
            ` : ''}
          </div>

          ${blocoAnexosHtml(indication)}

          <!-- Partner Card -->
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 18px; margin: 20px 0; border-radius: 8px;">
            <h3 style="margin: 0 0 10px 0; color: #1e293b; font-size: 15px; text-transform: uppercase; font-weight: 800; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
              Parceiro Indicador Responsável
            </h3>
            <p style="margin: 0 0 10px 0; font-size: 13px; color: #475569;">Este lead possui alto grau de confiança devido à recomendação do nosso parceiro credenciado. Entre em contato com ele para alinhar informações antes de ligar para o cliente!</p>
            <table style="font-size: 13px; border-collapse: collapse; width: 100%;">
              <tr>
                <td style="padding: 4px 0; color: #64748b; font-weight: bold; width: 35%;">Parceiro:</td>
                <td style="padding: 4px 0; color: #1e293b; font-weight: bold;">${partner.name}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #64748b; font-weight: bold;">WhatsApp / Celular:</td>
                <td style="padding: 4px 0; color: #1e293b; font-weight: bold;">
                  <a href="https://wa.me/${numeroWhats(partner.phone)}" style="color: #25d366; text-decoration: none; font-weight: bold;">
                    ${partner.phone || 'Não informado'} 💬
                  </a>
                </td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #64748b; font-weight: bold;">E-mail:</td>
                <td style="padding: 4px 0; color: #1e293b;">${partner.email}</td>
              </tr>
            </table>
          </div>

          <div style="background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 12px 16px; margin: 20px 0; border-radius: 4px; font-size: 13px; color: #1e40af;">
            <strong>💡 Dica de Ouro:</strong> Converse com o parceiro <strong>${partner.name}</strong> por WhatsApp! Ele pode possuir fotos ou vídeos da máquina do cliente, saber detalhes específicos da demanda, ou explicar como o cliente prefere ser atendido, garantindo um contato inicial muito mais assertivo e produtivo.
          </div>

          <div style="text-align: center; margin-top: 30px;">
            <a href="https://roderindica.roderbrasil.com.br/indicacoes" style="background-color: #f97316; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block; font-size: 14px;">ACESSAR PAINEL DO VENDEDOR</a>
          </div>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 0;">
        <div style="padding: 20px; background-color: #f8fafc; text-align: center;">
          <p style="font-size: 11px; color: #94a3b8; margin: 0; line-height: 1.4;">
            Roder Máquinas e Equipamentos Ltda.<br>
            Este é um e-mail automático gerado pelo sistema Roder Indica V2.
          </p>
        </div>
      </div>
    `;

    // Send to seller
    if (seller.email) await sendEmail({
      to: seller.email,
      subject: sellerSubject,
      html: sellerHtml,
      fromName: 'Roder Indica'
    });
    console.log(`[NOTIFICATION] Lead assignment email sent successfully to seller: ${seller.email}`);

    // 2. Send email to the partner indicator (external seller)
    if (partner.email && !partner.email.endsWith('@mobile.roder.com.br')) {
      // Texto pensado para o parceiro NÃO achar que perdeu a indicação: ela foi recebida,
      // continua no nome dele, e um vendedor da Roder está dando andamento.
      const partnerSubject = `✅ Sua indicação de ${indication.client_name || 'Cliente'} foi recebida e está em andamento`;
      
      const partnerHtml = `
        <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); background-color: #ffffff;">
          <div style="background-color: #10b981; color: white; padding: 24px; text-align: center;">
            <img src="https://roderbrasil.com.br/wp-content/uploads/2024/05/Logo-Roder-Horizontal.png" alt="Roder" style="height: 35px; filter: brightness(0) invert(1); margin-bottom: 10px;">
            <h2 style="margin: 0; text-transform: uppercase; font-size: 20px; font-weight: bold; letter-spacing: 0.5px;">Indicação recebida!</h2>
            <p style="margin: 5px 0 0 0; opacity: 0.9; font-size: 14px;">Ela está registrada no seu nome e já está em andamento</p>
          </div>
          
          <div style="padding: 24px; line-height: 1.6;">
            <p style="font-size: 15px; margin-top: 0;">Olá <strong>${partner.name}</strong>,</p>
            <p style="font-size: 15px; color: #475569;">Sua indicação do cliente <strong>${indication.client_name || 'Cliente'}</strong> foi recebida e continua registrada no seu nome. Um vendedor da Roder já está dando andamento na solicitação e vai entrar em contato com o cliente.</p>
            
            <!-- Seller Info Card -->
            <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; padding: 18px; margin: 20px 0; border-radius: 8px;">
              <h3 style="margin: 0 0 10px 0; color: #166534; font-size: 15px; text-transform: uppercase; font-weight: 800; border-bottom: 1px solid #bbf7d0; padding-bottom: 4px;">
                Vendedor(a) que está atendendo
              </h3>
              <table style="font-size: 13px; border-collapse: collapse; width: 100%;">
                <tr>
                  <td style="padding: 4px 0; color: #15803d; font-weight: bold; width: 35%;">Vendedor(a):</td>
                  <td style="padding: 4px 0; color: #1e293b; font-weight: bold;">${seller.name}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #15803d; font-weight: bold;">WhatsApp / Celular:</td>
                  <td style="padding: 4px 0; color: #1e293b; font-weight: bold;">
                    <a href="https://wa.me/${numeroWhats(seller.phone)}" style="color: #25d366; text-decoration: none; font-weight: bold;">
                      ${seller.phone || 'Não informado'} 💬
                    </a>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #15803d; font-weight: bold;">E-mail:</td>
                  <td style="padding: 4px 0; color: #1e293b;">${seller.email}</td>
                </tr>
              </table>
            </div>

            <div style="background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 16px; margin: 20px 0; border-radius: 4px; font-size: 13px; color: #1e40af; line-height: 1.5;">
              <p style="margin: 0 0 8px 0; font-weight: bold; font-size: 14px;">💡 Como você pode acelerar o fechamento e ajudar o seu cliente?</p>
              Se você possuir fotos ou vídeos da máquina do cliente, marca, modelo ou qualquer detalhe operacional específico sobre essa demanda, **compartilhe diretamente com o(a) vendedor(a) ${seller.name} por WhatsApp**!
              <br><br>
              Dessa forma, o(a) vendedor(a) poderá **gerar o orçamento correto diretamente baseado nas informações que você enviou**, reduzindo burocracias e otimizando o tempo. Após elaborar o orçamento, ele(a) enviará uma mensagem informando que a proposta foi feita com base nos detalhes precisos que você forneceu.
            </div>

            <p style="font-size: 14px; color: #475569;">Esta cooperação mútua garante que alinhemos as melhores expectativas, oferecendo o equipamento perfeitamente dimensionado para o trabalho do cliente.</p>
            
            <p style="font-size: 14px; color: #475569;">Você pode continuar acompanhando todo o histórico e a evolução deste atendimento diretamente no painel do <strong>RODER Indica</strong>.</p>
          </div>
          
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 0;">
          <div style="padding: 20px; background-color: #f8fafc; text-align: center;">
            <p style="font-size: 11px; color: #94a3b8; margin: 0; line-height: 1.4;">
              Roder Máquinas e Equipamentos Ltda.<br>
              Este é um e-mail automático de acompanhamento de parceria.
            </p>
          </div>
        </div>
      `;

      await sendEmail({
        to: partner.email,
        subject: partnerSubject,
        html: partnerHtml,
        fromName: 'Roder Indica'
      });
      console.log(`[NOTIFICATION] Lead assignment email sent successfully to partner: ${partner.email}`);
    }

    return { success: true };
  } catch (err: any) {
    console.error('Erro crítico em notifyLeadAssignment:', err);
    return { success: false, error: err.message };
  }
}

// Aviso ao financeiro: venda concluída gera comissão a pagar ao parceiro indicador
export async function notifyFinanceCommissionScheduled(ind: any, opts: { commissionValue?: number; orderNumber?: string; orderDate?: string } = {}) {
  const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  const partner = ind.external_seller_name || 'parceiro indicador';
  const equip = ind.base_machine || (ind.items && ind.items[0]?.product_name) || 'equipamento';
  const order = opts.orderNumber || ind.sale_order_number || '';
  const date = (opts.orderDate || ind.sale_order_date || ind.sale_date || '').split('-').reverse().join('/');
  const commission = opts.commissionValue ?? ind.commission_value ?? 0;
  const html = `
    <div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 620px; font-size: 14px; line-height: 1.6;">
      <p>Olá, equipe do financeiro!</p>
      <p>Este é um aviso automático do <strong>Roder Indica</strong>.</p>
      <p>Haverá uma programação de pagamento de comissão para o parceiro indicador <strong>${partner}</strong>, referente à venda concluída abaixo:</p>
      <table style="border-collapse: collapse; font-size: 14px; margin: 12px 0;">
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Cliente</td><td><strong>${ind.client_name || ''}</strong></td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Equipamento</td><td><strong>${equip}</strong></td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Pedido de venda</td><td><strong>${order ? 'nº ' + order : 'não informado'}</strong>${date ? ' de ' + date : ''}</td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Comissão prevista</td><td><strong>${brl(commission)}</strong></td></tr>
      </table>
      <p>Não é preciso fazer nada agora. No início do próximo mês, vocês receberão um e-mail com o valor e a data de pagamento da comissão desta venda e de outras vendas de parceiros indicadores, caso aconteçam.</p>
      <p>O parceiro indicador também receberá um e-mail automático pedindo a emissão da nota fiscal de serviço pela parceria no Roder Indica.</p>
      <p style="margin-top: 20px;">Roder Indica</p>
    </div>`;
  return sendEmail({
    to: 'financeiro@roderbrasil.com.br, financeiro2@roderbrasil.com.br',
    subject: `Roder Indica: comissão a programar para ${partner} (pedido ${order || ind.client_name || ''})`,
    html,
    fromName: 'Roder Indica',
  });
}
