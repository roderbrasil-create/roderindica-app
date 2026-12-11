import React, { useEffect, useState, useMemo } from 'react';
import { entradaParaGravar } from '../lib/observacaoParceiro';
import { avisoCrmTriagemVisivel, TEXTO_AVISO_CRM_TRIAGEM } from '../lib/avisoCrmTriagem';
import Layout from '../components/layout/Layout';
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc, getDocs, addDoc, getDoc, arrayUnion } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { Indication, UserProfile } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { cn, safeFormatDate, getSlaRemainingInfo, numeroWhats, getApiBaseUrl } from '../lib/utils';
import { 
  CheckCircle2, 
  XCircle, 
  UserPlus, 
  AlertTriangle, 
  History,
  Search,
  ArrowRight,
  MapPin,
  BookOpen,
  MessageCircle,
  Trash2,
  Loader2,
  Building2,
  Sparkles,
  ChevronRight,
  Calendar,
  Palmtree,
  UserCheck,
  Headset,
  Clock,
  Send,
  X,
  ExternalLink,
  Archive,
  Mail
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { HelpTooltip } from '../components/base/HelpTooltip';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogFooter
} from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel, SelectSeparator } from '../components/ui/select';
import { Label } from '../components/ui/label';
import { Switch } from '../components/ui/switch';
import { Input } from '../components/ui/input';

export default function Triagem() {
  const [indications, setIndications] = useState<Indication[]>([]);
  const [internalSellers, setInternalSellers] = useState<UserProfile[]>([]);
  const [selectedIndication, setSelectedIndication] = useState<Indication | null>(null);
  const [reenviandoEmail, setReenviandoEmail] = useState<string | null>(null);

  // Reenvia o e-mail da gestão de uma indicação do consultor (o servidor usa os dados gravados nela)
  const reenviarEmail = async (ind: Indication) => {
    if (reenviandoEmail) return;
    setReenviandoEmail(ind.id);
    try {
      const token = await auth.currentUser?.getIdToken();
      const r = await fetch(`${getApiBaseUrl()}/api/consultor/indicacao/${encodeURIComponent(ind.id)}/reenviar-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: '{}',
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || 'Não consegui reenviar o e-mail.');
      toast.success('E-mail reenviado para a gestão.');
    } catch (e: any) {
      toast.error(e?.message || 'Não consegui reenviar o e-mail.');
    } finally {
      setReenviandoEmail(null);
    }
  };
  const [selectedSeller, setSelectedSeller] = useState<string>('');
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [isDuplicateDialogOpen, setIsDuplicateDialogOpen] = useState(false);
  const [duplicateReason, setDuplicateReason] = useState<string>('');
  const [customReason, setCustomReason] = useState<string>('');
  const [duplicateAlert, setDuplicateAlert] = useState<{ sellerName: string; sellerUid: string; existingIndication?: Indication } | null>(null);
  const [externalSellers, setExternalSellers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRulesDialogOpen, setIsRulesDialogOpen] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [pendingFairLeadsCount, setPendingFairLeadsCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState<'pending' | 'negotiating'>('pending');
  const [searchTerm, setSearchTerm] = useState('');
  const [indicationToDelete, setIndicationToDelete] = useState<Indication | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Vacation states
  const [vacationSeller, setVacationSeller] = useState<UserProfile | null>(null);
  const [vacationStart, setVacationStart] = useState<string>('');
  const [vacationEnd, setVacationEnd] = useState<string>('');
  const [isVacationDialogOpen, setIsVacationDialogOpen] = useState(false);

  useEffect(() => {
    // Count pending records from fairs
    const q = query(
      collection(db, 'fair_leads'),
      where('status', '==', 'pending')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      // Filtrar apenas clientes pendentes (partners e suppliers não entram para a triagem da Luana)
      const pendingClients = snapshot.docs.filter(doc => {
        const data = doc.data();
        return data.type === 'client' || !data.type;
      });
      setPendingFairLeadsCount(pendingClients.length);
    });
    return () => unsubscribe();
  }, []);

  const handleDelete = (indication: Indication) => {
    setIndicationToDelete(indication);
  };

  const confirmDelete = async () => {
    if (!indicationToDelete) return;
    setDeleting(true);
    try {
      await updateDoc(doc(db, 'indications', indicationToDelete.id), {
        status: 'cancelled',
        cancellation_reason: 'Excluído pelo Administrador (Teste/Outros)',
        updated_at: new Date().toISOString(),
        is_test: true,
        is_deleted: true
      });
      toast.success('Solicitação excluída com sucesso.');
      setIndicationToDelete(null);
    } catch (error: any) {
      toast.error('Erro ao excluir: ' + error.message);
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    // Definir consulta baseada no filtro de status
    const q = query(
      collection(db, 'indications'),
      where('status', '==', statusFilter)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as Indication))
        .filter(ind => !ind.is_deleted);
      
      // Ordenar na memória: mais recentes primeiro
      docs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      
      // Se estiver visualizando "negotiating", limitar aos mais recentes ou apenas os de interesse da triagem
      // mas por enquanto mostramos todos os de negociação para permitir a redistribuição
      setIndications(docs);
      setLoading(false);
    }, (error) => {
      console.error("Erro na triagem:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [statusFilter]);

  useEffect(() => {
    // Buscar todos os usuários internos/admin/manager para garantir que Heloisa, Monali e Yury apareçam
    const q = query(
      collection(db, 'users'),
      where('status', '==', 'active')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const users = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
      const filtered = users.filter(u => 
        ['internal_seller', 'admin', 'manager', 'triagem', 'marketing', 'vendedor_padrao'].includes(u.role || '') ||
        ['heloisa', 'monali', 'yury'].some(name => u.name?.toLowerCase().includes(name))
      );
      setInternalSellers(filtered);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const q = query(
      collection(db, 'users'),
      where('role', 'in', ['external_seller', 'internal_seller', 'vendedor_padrao', 'admin', 'manager'])
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setExternalSellers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() })));
    });

    return () => unsubscribe();
  }, []);

  const getSellerName = (uid: string, fallbackName: string) => {
    if (!uid) return fallbackName || 'N/A';
    const seller = externalSellers.find(s => s.uid === uid) || internalSellers.find(s => s.uid === uid);
    if (seller?.name) return seller.name;
    
    // Clean up temporary names
    if (fallbackName && (fallbackName.toLowerCase().includes('temp') || fallbackName.toLowerCase().includes('vendedor'))) {
      if (seller?.email) return seller.email;
      if (seller?.phone) return seller.phone;
    }
    
    return fallbackName || 'Vendedor';
  };

  const getSellerSymbol = (sellerUid: string) => {
    const seller = externalSellers.find(s => s.uid === sellerUid) || internalSellers.find(s => s.uid === sellerUid);
    const role = seller?.role || 'external_seller';
    if (role === 'manager' || role === 'admin') return '👑';
    if (role === 'vendedor_padrao') return '💼';
    return '🤝';
  };

  const getInternalSellerName = (ind: Indication) => {
    if (ind.internal_seller_name && ind.internal_seller_name.trim() !== '') {
      return ind.internal_seller_name;
    }
    if (ind.internal_seller_uid) {
      const seller = internalSellers.find(s => s.uid === ind.internal_seller_uid) || externalSellers.find(s => s.uid === ind.internal_seller_uid);
      if (seller?.name) return seller.name;
    }
    return null;
  };

  const checkIntegrity = async (indication: Indication) => {
    // Se já está em negociação, estamos apenas redistribuindo, então não precisa validar duplicidade de novo
    if (indication.status === 'negotiating') return true;

    try {
      const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
      const q = query(
        collection(db, 'indications'),
        where('status', '==', 'negotiating')
      );

      const snapshot = await getDocs(q);
      const targetPhoneDigits = (indication.client_phone || '').replace(/\D/g, '');
      const targetNameLower = (indication.client_name || '').toLowerCase().trim();
      const targetPersonLower = (indication.client_person_name || '').toLowerCase().trim();
      const targetCnpjDigits = (indication.client_cnpj || '').replace(/\D/g, '');

      const existingNegotiations = snapshot.docs
        .filter(doc => doc.id !== indication.id)
        .filter(doc => {
          const data = doc.data() as Indication;
          // Check 60 days
          if (data.created_at && data.created_at <= sixtyDaysAgo) return false;

          const docPhoneDigits = (data.client_phone || '').replace(/\D/g, '');
          const docNameLower = (data.client_name || '').toLowerCase().trim();
          const docPersonLower = (data.client_person_name || '').toLowerCase().trim();
          const docCnpjDigits = (data.client_cnpj || '').replace(/\D/g, '');

          const phoneMatch = targetPhoneDigits.length >= 8 && docPhoneDigits.length >= 8 && targetPhoneDigits === docPhoneDigits;
          const cnpjMatch = targetCnpjDigits.length >= 8 && docCnpjDigits.length >= 8 && targetCnpjDigits === docCnpjDigits;
          const nameMatch = (targetNameLower && docNameLower && targetNameLower === docNameLower) ||
                            (targetPersonLower && docPersonLower && targetPersonLower === docPersonLower) ||
                            (targetNameLower && docPersonLower && targetNameLower === docPersonLower) ||
                            (targetPersonLower && docNameLower && targetPersonLower === docPersonLower);

          return phoneMatch || cnpjMatch || nameMatch;
        });

      if (existingNegotiations.length > 0) {
        const existingDoc = existingNegotiations[0];
        const existingData = existingDoc.data() as Indication;
        const existingIndication: Indication = {
          id: existingDoc.id,
          ...existingData
        };
        setDuplicateAlert({
          sellerName: existingIndication.internal_seller_name || 'Vendedor não identificado',
          sellerUid: existingIndication.internal_seller_uid || '',
          existingIndication
        });
        return false;
      }

      setDuplicateAlert(null);
      return true;
    } catch (error) {
      console.error("Integrity check failed", error);
      return true;
    }
  };

  const handleAssign = async (sellerUid?: string, sellerName?: string) => {
    const targetUid = sellerUid || selectedSeller;
    const targetName = sellerName || internalSellers.find(s => s.uid === targetUid)?.name;

    if (!selectedIndication) {
       toast.error('Nenhum lead selecionado.');
       return;
    }
    
    if (!targetUid) {
       toast.error('Selecione um vendedor para encaminhar.');
       return;
    }

    setAssigning(true);
    try {
      const prevSellerUid = selectedIndication.internal_seller_uid;
      const prevSellerName = selectedIndication.internal_seller_name;
      // redistribuição é tirar de quem JÁ estava atendendo; lead pendente pode nascer com vendedora gravada
      const ehRedistribuicao = !!prevSellerUid && selectedIndication.status !== 'pending' && prevSellerUid !== targetUid;
      let sellerEmail = internalSellers.find(u => u.uid === targetUid)?.email || '';
      let sellerPhone = internalSellers.find(u => u.uid === targetUid)?.phone || '';
      if (!sellerEmail) {
        try {
          const sellerSnap = await getDoc(doc(db, 'users', targetUid));
          if (sellerSnap.exists()) {
            sellerEmail = sellerSnap.data().email || '';
            sellerPhone = sellerSnap.data().phone || '';
          }
        } catch (err) {
          console.error("Error fetching seller details for email:", err);
        }
      }

      await updateDoc(doc(db, 'indications', selectedIndication.id), {
        internal_seller_uid: targetUid,
        internal_seller_name: targetName,
        // a Central reconhece a dona também pelo e-mail: sem trocar aqui, a anterior continuava vendo
        internal_seller_email: sellerEmail || null,
        status: 'negotiating',
        updated_at: new Date().toISOString(),
        duplicate_reviewed: true,
        // observação do parceiro na linha do tempo (só entra se ainda não existe)
        ...(entradaParaGravar(selectedIndication as any) ? { negotiation_history: arrayUnion(entradaParaGravar(selectedIndication as any)) } : {})
      });

      // (os e-mails saem uma vez só, mais abaixo: antes saíam aqui E lá, e todo mundo recebia dois)

      // Also update Fair Lead if exists
      if (selectedIndication.fair_lead_id) {
        try {
          await updateDoc(doc(db, 'fair_leads', selectedIndication.fair_lead_id), {
            status: 'forwarded', // Use 'forwarded' to match FairLeadsTriagem status
            updated_at: new Date().toISOString(),
            assigned_to_uid: targetUid,
            assigned_to_name: targetName
          });
        } catch (fairErr) {
          console.error("Error updating fair lead:", fairErr);
        }
      }

      // Notify the NOVO internal seller
      await addDoc(collection(db, 'notifications'), {
        user_uid: targetUid,
        title: prevSellerUid ? 'Lead Redistribuído para Você' : 'Novo Lead Atribuído',
        message: prevSellerUid 
          ? `O lead ${selectedIndication.client_name} (que estava com ${prevSellerName}) foi redistribuído para você.`
          : `Você recebeu um novo lead: ${selectedIndication.client_name}`,
        type: 'info',
        read: false,
        link: '/indicacoes?filter=negotiating',
        created_at: new Date().toISOString()
      });

      // Notify the PREVIOUS internal seller if it was a redistribution
      if (prevSellerUid && prevSellerUid !== targetUid) {
        await addDoc(collection(db, 'notifications'), {
          user_uid: prevSellerUid,
          title: 'Lead Removido / Redistribuído',
          message: `O lead ${selectedIndication.client_name} foi movido da sua carteira para ${targetName} pela triagem.`,
          type: 'warning',
          read: false,
          link: '/indicacoes',
          created_at: new Date().toISOString()
        });
      }

      // Notify the indicator (external seller)
      if (selectedIndication.external_seller_uid) {
        await addDoc(collection(db, 'notifications'), {
          user_uid: selectedIndication.external_seller_uid,
          title: 'Lead em Atendimento',
          message: `Sua indicação para ${selectedIndication.client_name} foi encaminhada para o setor comercial e já está em atendimento.`,
          type: 'success',
          read: false,
          link: '/indicacoes',
          created_at: new Date().toISOString()
        });
      }

      toast.success(`Lead encaminhado para ${targetName}`);

      // Fetch seller details and partner details for bidirectional email notification
      try {

        let partnerName = 'Parceiro';
        let partnerEmail = '';
        let partnerPhone = '';
        if (selectedIndication.external_seller_uid) {
          const pSnap = await getDoc(doc(db, 'users', selectedIndication.external_seller_uid));
          if (pSnap.exists()) {
            const pData = pSnap.data();
            partnerName = pData.name || 'Parceiro';
            partnerEmail = pData.email || '';
            partnerPhone = pData.phone || '';
          }
        }

        if (sellerEmail || partnerEmail) {
          const { notifyLeadAssignment } = await import('../services/emailService');
          await notifyLeadAssignment(
            selectedIndication,
            { name: targetName, email: sellerEmail, phone: sellerPhone },
            // redistribuição não manda de novo ao parceiro o "sua indicação foi recebida"
            { name: partnerName, email: ehRedistribuicao ? '' : partnerEmail, phone: partnerPhone }
          );
        }
      } catch (assignEmailErr) {
        console.error("Error triggering bidirectional lead assignment emails:", assignEmailErr);
      }

      setIsAssignDialogOpen(false);
      setDuplicateAlert(null);
      setSelectedIndication(null);
      setSelectedSeller('');
    } catch (error: any) {
      toast.error('Erro ao encaminhar lead: ' + error.message);
    } finally {
      setAssigning(false);
    }
  };

  const handleArchive = async () => {
    if (!selectedIndication) return;
    
    const finalReason = duplicateReason === 'others' ? customReason : duplicateReason;
    
    if (!finalReason) {
      toast.error('Por favor, informe o motivo.');
      return;
    }

    try {
      await updateDoc(doc(db, 'indications', selectedIndication.id), {
        status: 'archived',
        cancellation_reason: 'Duplicidade / Já em atendimento',
        cancellation_details: finalReason,
        updated_at: new Date().toISOString()
      });

      // Also update Fair Lead if exists
      if (selectedIndication.fair_lead_id) {
        try {
          await updateDoc(doc(db, 'fair_leads', selectedIndication.fair_lead_id), {
            status: 'archived',
            processed_at: new Date().toISOString()
          });
        } catch (fairErr) {
          console.error("Error updating fair lead:", fairErr);
        }
      }

      // Notify the indicator (external seller) about the archive
      if (selectedIndication.external_seller_uid) {
        await addDoc(collection(db, 'notifications'), {
          user_uid: selectedIndication.external_seller_uid,
          title: 'Lead Arquivado',
          message: `Sua indicação para ${selectedIndication.client_name} foi arquivada por: Duplicidade / Já em atendimento.`,
          type: 'warning',
          read: false,
          link: '/indicacoes',
          created_at: new Date().toISOString()
        });
      }

      toast.info('Indicação arquivada por duplicidade.');
      setIsDuplicateDialogOpen(false);
      setDuplicateReason('');
      setCustomReason('');
      setSelectedIndication(null);
    } catch (error: any) {
      toast.error('Erro ao arquivar: ' + error.message);
    }
  };

  const getTodayDateString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const isSellerOnVacation = (seller: UserProfile) => {
    if (!seller.vacation_start || !seller.vacation_end) return false;
    const today = getTodayDateString();
    return today >= seller.vacation_start && today <= seller.vacation_end;
  };

  const formatLocalDate = (dateStr?: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return safeFormatDate(dateStr);
  };

  const handleOpenVacationDialog = (seller: UserProfile) => {
    setVacationSeller(seller);
    setVacationStart(seller.vacation_start || '');
    setVacationEnd(seller.vacation_end || '');
    setIsVacationDialogOpen(true);
  };

  const handleSaveVacation = async () => {
    if (!vacationSeller) return;
    
    if (vacationStart && !vacationEnd) {
      toast.error('Por favor, defina a data de fim das férias.');
      return;
    }
    if (!vacationStart && vacationEnd) {
      toast.error('Por favor, defina a data de início das férias.');
      return;
    }
    if (vacationStart && vacationEnd && vacationEnd < vacationStart) {
      toast.error('A data de fim não pode ser anterior à data de início.');
      return;
    }

    try {
      await updateDoc(doc(db, 'users', vacationSeller.uid), {
        vacation_start: vacationStart || null,
        vacation_end: vacationEnd || null,
        updated_at: new Date().toISOString()
      });
      toast.success(`Férias de ${vacationSeller.name} salvas com sucesso!`);
      setIsVacationDialogOpen(false);
    } catch (err: any) {
      toast.error('Erro ao salvar férias: ' + err.message);
    }
  };

  const handleClearVacation = async (seller: UserProfile) => {
    try {
      await updateDoc(doc(db, 'users', seller.uid), {
        vacation_start: null,
        vacation_end: null,
        updated_at: new Date().toISOString()
      });
      toast.success(`Período de férias de ${seller.name} removido com sucesso.`);
    } catch (err: any) {
      toast.error('Erro ao remover férias: ' + err.message);
    }
  };

  // Filter internal sellers to manage in sidebar (deduplicated)
  const sellersToManage = useMemo(() => {
    const seenUids = new Set<string>();
    const seenNames = new Set<string>();
    return internalSellers.filter(u => {
      if (!u.uid || seenUids.has(u.uid)) return false;
      const cleanName = (u.name || '').toLowerCase().trim();
      if (cleanName && seenNames.has(cleanName)) return false;

      const isCandidate = u.role === 'internal_seller' || 
        ['monali', 'heloisa', 'yury'].some(name => (u.name || '').toLowerCase().includes(name));

      if (isCandidate) {
        seenUids.add(u.uid);
        if (cleanName) seenNames.add(cleanName);
        return true;
      }
      return false;
    });
  }, [internalSellers]);

  // Filter ONLY ACTIVE lead receivers for forwarding dialog (Highlighted at top)
  const activeLeadReceivers = useMemo(() => {
    const seenUids = new Set<string>();
    const seenNames = new Set<string>();
    return internalSellers
      .filter(seller => {
        if (!seller.is_lead_receiver) return false;
        if (!seller.uid || seenUids.has(seller.uid)) return false;
        const cleanName = (seller.name || '').toLowerCase().trim();
        if (cleanName && seenNames.has(cleanName)) return false;

        seenUids.add(seller.uid);
        if (cleanName) seenNames.add(cleanName);
        return true;
      })
      .sort((a, b) => {
        const names = ['heloisa', 'monali', 'yury'];
        const aName = (a.name || '').toLowerCase();
        const bName = (b.name || '').toLowerCase();
        const aSpecial = names.some(n => aName.includes(n));
        const bSpecial = names.some(n => bName.includes(n));
        if (aSpecial && !bSpecial) return -1;
        if (!aSpecial && bSpecial) return 1;
        if (aName.includes('heloisa') && bName.includes('monali')) return -1;
        if (aName.includes('monali') && bName.includes('heloisa')) return 1;
        return aName.localeCompare(bName);
      });
  }, [internalSellers]);

  // Filter OTHER internal sellers and management for manual selection (e.g. Yury for International, Gislene for Management)
  const otherSellers = useMemo(() => {
    const seenUids = new Set<string>();
    const seenNames = new Set<string>();

    // Register activeLeadReceivers to prevent duplication
    activeLeadReceivers.forEach(s => {
      if (s.uid) seenUids.add(s.uid);
      if (s.name) seenNames.add((s.name).toLowerCase().trim());
    });

    return internalSellers
      .filter(seller => {
        if (seller.is_lead_receiver) return false;
        if (!seller.uid || seenUids.has(seller.uid)) return false;
        const cleanName = (seller.name || '').toLowerCase().trim();
        if (cleanName && seenNames.has(cleanName)) return false;

        const isEligible = 
          ['internal_seller', 'manager', 'admin', 'vendedor_padrao', 'triagem'].includes(seller.role || '') ||
          ['yury', 'gislene', 'jeferson', 'heloisa', 'monali'].some(n => cleanName.includes(n));

        if (isEligible) {
          seenUids.add(seller.uid);
          if (cleanName) seenNames.add(cleanName);
          return true;
        }
        return false;
      })
      .sort((a, b) => {
        const aName = (a.name || '').toLowerCase();
        const bName = (b.name || '').toLowerCase();
        const aPriority = aName.includes('yury') || aName.includes('gislene');
        const bPriority = bName.includes('yury') || bName.includes('gislene');
        if (aPriority && !bPriority) return -1;
        if (!aPriority && bPriority) return 1;
        return aName.localeCompare(bName);
      });
  }, [internalSellers, activeLeadReceivers]);

  const filteredIndications = indications.filter(ind => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase().trim();
    const digits = searchTerm.replace(/\D/g, '');
    const phoneDigits = (ind.client_phone || '').replace(/\D/g, '');
    const phoneMatch = digits.length >= 3 && phoneDigits.includes(digits);

    return (
      ind.client_name?.toLowerCase().includes(term) ||
      ind.client_person_name?.toLowerCase().includes(term) ||
      ind.client_phone?.toLowerCase().includes(term) ||
      phoneMatch ||
      ind.client_location?.toLowerCase().includes(term) ||
      ind.base_machine?.toLowerCase().includes(term) ||
      ind.external_seller_name?.toLowerCase().includes(term) ||
      ind.internal_seller_name?.toLowerCase().includes(term) ||
      ind.items?.some(i => i.product_name.toLowerCase().includes(term))
    );
  });

  return (
    <Layout>
      <div className="space-y-6">
        {avisoCrmTriagemVisivel() && (
          <div role="status" className="rounded-xl border border-sky-300 bg-sky-50 px-4 py-3 text-sm font-medium leading-snug text-sky-900 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-200">
            {TEXTO_AVISO_CRM_TRIAGEM}
          </div>
        )}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-foreground">Triagem de Leads</h1>
              <HelpTooltip content="Fila de aprovação de novas indicações. Aqui você deve verificar se o lead já existe e direcionar para o vendedor interno correto." />
            </div>
            <p className="text-muted-foreground">Luana, valide e distribua as novas indicações para os vendedores internos.</p>
          </div>
          <div className="flex items-center gap-3">
            <Button 
              asChild
              variant="outline" 
              className={cn(
                "border-primary text-primary hover:bg-primary hover:text-white font-bold relative transition-all duration-500",
                pendingFairLeadsCount > 0 && "shadow-[0_0_20px_rgba(234,88,12,0.3)] border-orange-500 text-orange-600 animate-pulse"
              )}
            >
              <Link to="/feiras/triagem">
                <Building2 className="h-4 w-4 mr-2" />
                FEIRAS (LEADS)
                {pendingFairLeadsCount > 0 && (
                  <span className="absolute -top-2 -right-2 flex h-5 w-5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-5 w-5 bg-orange-600 text-[10px] text-white items-center justify-center font-black">
                      {pendingFairLeadsCount}
                    </span>
                  </span>
                )}
              </Link>
            </Button>

            <Button 
              variant="outline" 
              className="border-primary text-primary hover:bg-primary hover:text-white font-bold"
              onClick={() => setIsRulesDialogOpen(true)}
            >
              <BookOpen className="h-4 w-4 mr-2" />
              Regras de Atendimento
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex bg-muted p-1 rounded-xl w-fit">
            <Button 
              variant={statusFilter === 'pending' ? 'default' : 'ghost'} 
              size="sm" 
              onClick={() => setStatusFilter('pending')}
              className="text-xs font-black uppercase rounded-lg px-6"
            >
              Aguardando Triagem ({indications.filter(i => i.status !== 'negotiating').length})
            </Button>
            <Button 
              variant={statusFilter === 'negotiating' ? 'default' : 'ghost'} 
              size="sm" 
              onClick={() => setStatusFilter('negotiating')}
              className="text-xs font-black uppercase rounded-lg px-6"
            >
              Já Distribuídos (Redistribuir)
            </Button>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por cliente, telefone, cidade, máquina..." 
              className="pl-9 pr-9 bg-card border-border text-xs h-9"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1 rounded-full hover:bg-muted"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          {/* Coluna da Esquerda: Leads (3 das 4 colunas no desktop) */}
          <div className="lg:col-span-3 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredIndications.length === 0 ? (
            <Card className="bg-card border-border shadow-sm md:col-span-2 lg:col-span-3">
              <CardContent className="p-12 text-center text-muted-foreground">
                {searchTerm ? 'Nenhum lead encontrado com o termo pesquisado.' : 'Nenhum novo lead aguardando triagem.'}
              </CardContent>
            </Card>
          ) : (
            filteredIndications.map((ind) => (
              <Card key={ind.id} className="bg-card border-border shadow-sm flex flex-col justify-between hover:border-primary/40 transition-all text-xs">
                <div className="p-4 space-y-3 flex-1">
                  {/* Header row: Title and Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-black text-foreground uppercase tracking-tight" title={ind.client_person_name ? `${ind.client_person_name}${ind.client_name ? ` - ${ind.client_name}` : ''}` : ind.client_name || 'Nome não informado'}>
                        {ind.client_person_name ? (
                          <div className="flex flex-col">
                            <span className="text-slate-900 dark:text-white font-black text-sm truncate">{ind.client_person_name}</span>
                            {ind.client_name && ind.client_name.trim() !== '' && (
                              <span className="text-[10px] text-muted-foreground font-semibold mt-0.5 uppercase truncate">
                                Empresa: {ind.client_name}
                              </span>
                            )}
                          </div>
                        ) : (
                          ind.client_name || 'Nome não informado'
                        )}
                      </h3>
                      <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                        <History className="h-3 w-3 inline" /> Recebido em {safeFormatDate(ind.created_at, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>

                      {ind.status === 'pending' && (() => {
                        const slaInfo = getSlaRemainingInfo(ind.created_at, 4);
                        return (
                          <div className="mt-1.5 flex items-center gap-1">
                            <Badge variant="outline" className={cn("text-[9px] py-0.5 px-2 rounded flex items-center gap-1 border font-semibold", slaInfo.badgeColor)}>
                              <Clock className="h-3 w-3 shrink-0" />
                              <span>{slaInfo.label}</span>
                            </Badge>
                          </div>
                        );
                      })()}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {ind.is_export && (
                        <Badge className="bg-sky-600 text-white font-black uppercase text-[8px] py-0 px-1.5 h-4.5 rounded flex items-center gap-0.5 shadow-sm animate-pulse">
                          <span>🌎 EXPORTAÇÃO</span>
                          {ind.export_country && <span className="opacity-90">({ind.export_country})</span>}
                        </Badge>
                      )}
                      {ind.ai_score && (
                        <Badge className={cn(
                          "text-[8px] font-black uppercase py-0 px-1.5 h-4.5 rounded",
                          ind.ai_score === 'hot' ? "bg-red-500 text-white" : ind.ai_score === 'cold' ? "bg-blue-500 text-white" : "bg-amber-500 text-white"
                        )}>
                          {ind.ai_score === 'hot' ? '🔥 Quente' : ind.ai_score === 'cold' ? '❄️ Frio' : '⚖️ Morno'}
                        </Badge>
                      )}
                      <Badge variant="secondary" className="bg-orange-500/10 text-orange-400 border-orange-500/20 text-[8px] py-0 px-1.5 h-4.5 font-bold">
                        {ind.status === 'negotiating' ? 'Distribuído' : 'Novo Lead'}
                      </Badge>
                    </div>
                  </div>

                  {/* Contact and Indicator */}
                  <div className="grid grid-cols-2 gap-2 border-t border-border/40 pt-2 text-[11px]">
                    <div>
                      <p className="text-muted-foreground uppercase text-[9px] font-extrabold tracking-wider">Contato</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="font-semibold text-foreground truncate max-w-[120px]">{ind.client_phone || 'Não informado'}</span>
                        {ind.client_phone && (
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="h-5 w-5 text-emerald-500 hover:text-emerald-600 hover:bg-emerald-500/10 shrink-0"
                            onClick={() => window.open(`https://wa.me/${numeroWhats(ind.client_phone)}`, '_blank')}
                          >
                            <MessageCircle className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="text-muted-foreground uppercase text-[9px] font-extrabold tracking-wider">Indicador</p>
                      <div className="flex items-center gap-1.5 mt-0.5 overflow-hidden">
                        <span className="text-sm shrink-0 select-none">
                          {getSellerSymbol(ind.external_seller_uid || '')}
                        </span>
                        <span className="font-bold text-primary truncate max-w-[110px]" title={getSellerName(ind.external_seller_uid || '', ind.external_seller_name || '')}>
                          {getSellerName(ind.external_seller_uid || '', ind.external_seller_name || '')}
                        </span>
                        {ind.source === 'fair' && (
                          <Badge className="text-[7px] py-0 px-0.5 h-3.5 bg-primary text-primary-foreground border-none font-black scale-90 shrink-0">
                            FEIRA
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Vendedor Interno Responsável */}
                  <div className="border-t border-border/40 pt-2 text-[11px]">
                    <p className="text-muted-foreground uppercase text-[9px] font-extrabold tracking-wider flex items-center gap-1 mb-1">
                      <Headset className="h-3 w-3 text-blue-500 shrink-0" />
                      Vendedor Interno Responsável
                    </p>
                    {getInternalSellerName(ind) ? (
                      <div className="flex items-center gap-1.5 bg-blue-500/10 border border-blue-500/20 px-2.5 py-1 rounded-md text-blue-700 dark:text-blue-300 font-black text-[11px] w-full">
                        <UserCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="truncate uppercase tracking-tight">{getInternalSellerName(ind)}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-md text-amber-700 dark:text-amber-400 font-semibold text-[10px] w-full">
                        <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        <span className="italic">Aguardando atribuição de vendedor</span>
                      </div>
                    )}
                  </div>

                  {/* Location & Machine Info */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] border-t border-border/30 pt-2">
                    <div>
                      <p className="text-muted-foreground uppercase text-[9px] font-extrabold tracking-wider">Localização</p>
                      <p className="font-semibold text-foreground truncate mt-0.5 flex items-center gap-1" title={ind.client_location}>
                        <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                        <span className="truncate">{ind.client_location || 'Não informada'}</span>
                      </p>
                    </div>

                    <div>
                      <p className="text-muted-foreground uppercase text-[9px] font-extrabold tracking-wider">Máquina / Demanda</p>
                      <p className="font-semibold text-foreground truncate mt-0.5" title={`${ind.base_machine || ''} ${ind.machine_details || ''}`}>
                        {ind.base_machine || 'Solicitado'} {ind.machine_details || ''}
                      </p>
                    </div>
                  </div>

                  {/* Show CNPJ ONLY if filled & not 'Não informado' */}
                  {ind.client_cnpj && ind.client_cnpj.trim() !== '' && !ind.client_cnpj.toLowerCase().includes('não') && !ind.client_cnpj.toLowerCase().includes('nao') && (
                    <div className="text-[11px] border-t border-border/30 pt-1.5 flex justify-between">
                      <span className="text-muted-foreground uppercase text-[9px] font-extrabold">CNPJ:</span>
                      <span className="font-mono text-foreground font-semibold">{ind.client_cnpj}</span>
                    </div>
                  )}

                  {/* Requested items (Equip. Solicitados) and Options */}
                  {((ind.items && ind.items.length > 0) || ind.options) && (
                    <div className="border-t border-border/40 pt-2 space-y-1.5 text-[11px]">
                      {ind.items && ind.items.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {ind.items.map((item, i) => (
                            <Badge key={i} variant="secondary" className="bg-primary/5 text-primary border-primary/10 text-[9px] py-0 px-1 h-4 font-bold">
                              {item.quantity}x {item.product_name}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {ind.options && (
                        <div className="flex flex-wrap gap-1">
                          {ind.options.complete_installation && <Badge variant="outline" className="border-green-500/20 text-green-500 bg-green-500/5 text-[8px] py-0 px-1 h-3.5">Instalação Completa</Badge>}
                          {ind.options.kit_hydraulic && <Badge variant="outline" className="border-blue-500/20 text-blue-500 bg-blue-500/5 text-[8px] py-0 px-1 h-3.5">Kit Hidráulico</Badge>}
                          {ind.options.only_equipment && <Badge variant="outline" className="border-muted-foreground/20 text-muted-foreground bg-muted/5 text-[8px] py-0 px-1 h-3.5">Somente Equipamento</Badge>}
                          {ind.options.with_freight && <Badge variant="outline" className="border-orange-500/20 text-orange-500 bg-orange-500/5 text-[8px] py-0 px-1 h-3.5">Com Frete</Badge>}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Description Box - clamped to 2 lines to look super compact */}
                  {ind.description && (
                    <div className="bg-muted/40 border border-border/40 rounded p-2 text-[10px] text-muted-foreground relative group/desc">
                      <p className="font-extrabold uppercase text-[8px] text-muted-foreground/80 mb-0.5">Descrição do Campo</p>
                      <p className="italic line-clamp-2 text-foreground/90 group-hover/desc:line-clamp-none transition-all duration-300">
                        "{ind.description}"
                      </p>
                    </div>
                  )}
                </div>

                {/* E-mail da gestão das indicações feitas pelo consultor: mostra se saiu e deixa reenviar */}
                {(ind as any).origem === 'consultor' && (
                  <div className="px-3 py-1.5 border-t border-border/40 flex items-center justify-between gap-2 text-[10px]">
                    <span className={cn('font-semibold', (ind as any).email_gestao_ok === false ? 'text-red-600' : 'text-muted-foreground')}>
                      {(ind as any).email_gestao_ok === true ? 'E-mail da gestão enviado' : (ind as any).email_gestao_ok === false ? 'E-mail da gestão NÃO saiu' : 'E-mail da gestão sem registro'}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-[10px] font-bold uppercase"
                      disabled={reenviandoEmail === ind.id}
                      onClick={() => reenviarEmail(ind)}
                    >
                      {reenviandoEmail === ind.id ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Mail className="h-3 w-3 mr-1" />}
                      Reenviar e-mail
                    </Button>
                  </div>
                )}

                {/* Footer with action buttons */}
                <div className="px-3 py-2 bg-muted/30 border-t border-border flex items-center gap-1.5 justify-between shrink-0">
                  <Button 
                    size="sm"
                    className={cn(
                      "flex-1 text-[11px] font-black py-1 h-7.5 uppercase shadow-sm",
                      ind.status === 'negotiating' ? "bg-orange-600 hover:bg-orange-700 text-white" : "bg-primary hover:bg-primary/95 text-primary-foreground"
                    )}
                    onClick={async () => {
                      setSelectedIndication(ind);
                      const isValid = await checkIntegrity(ind);
                      if (isValid) {
                        setIsAssignDialogOpen(true);
                      }
                    }}
                  >
                    <UserPlus className="h-3 w-3 mr-1" />
                    {ind.status === 'negotiating' ? 'Redistribuir Lead' : 'Encaminhar'}
                  </Button>
                  <Button 
                    size="sm"
                    variant="outline" 
                    className="border-border text-foreground hover:bg-muted font-bold text-[11px] py-1 h-7.5 uppercase px-2 shrink-0"
                    onClick={() => {
                      setSelectedIndication(ind);
                      setIsDuplicateDialogOpen(true);
                    }}
                  >
                    <AlertTriangle className="h-3 w-3 mr-1 text-yellow-500" />
                    Duplicidade
                  </Button>
                  <Button 
                    size="icon"
                    variant="ghost" 
                    className="h-7.5 w-7.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                    onClick={() => handleDelete(ind)}
                    title="Excluir Lead"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            ))
          )}
            </div>
          </div>

          {/* Sidebar content: management of internal sellers */}
          <div className="space-y-6">
            <Card className="bg-card border-border shadow-xs">
              <CardHeader className="pb-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <Palmtree className="h-4 w-4 text-primary" />
                  <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    Recebedores de Lead / Férias
                  </CardTitle>
                </div>
                <CardDescription className="text-[11px] leading-relaxed">
                  Controle quem recebe os leads e agende férias para suspender o envio automático nesse período.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-4">
                {sellersToManage.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    Nenhum vendedor interno encontrado.
                  </p>
                ) : (
                  sellersToManage.map((seller) => {
                    const onVacation = isSellerOnVacation(seller);
                    const hasVacationConfigured = seller.vacation_start && seller.vacation_end;
                    return (
                      <div 
                        key={seller.uid} 
                        className={cn(
                          "p-3 rounded-lg border transition-all text-xs flex flex-col gap-2.5",
                          onVacation 
                            ? "bg-amber-500/5 border-amber-500/20" 
                            : "bg-muted/30 border-border/60 hover:border-border"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-foreground text-sm truncate">{seller.name}</p>
                            <p className="text-[10px] text-muted-foreground truncate">{seller.email}</p>
                          </div>
                          
                          {/* Toggle lead receiver switch */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-bold text-muted-foreground">
                              {seller.is_lead_receiver ? 'ATIVO' : 'INATIVO'}
                            </span>
                            <Switch 
                              checked={!!seller.is_lead_receiver} 
                              onCheckedChange={async (val) => {
                                try {
                                  await updateDoc(doc(db, 'users', seller.uid), {
                                    is_lead_receiver: val,
                                    updated_at: new Date().toISOString()
                                  });
                                  toast.success(`${seller.name} ${val ? 'ativado' : 'desativado'} para recebimento de leads.`);
                                } catch (err: any) {
                                  toast.error('Erro ao atualizar: ' + err.message);
                                }
                              }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-border/40 pt-2 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            {onVacation ? (
                              <Badge className="bg-amber-500 text-white font-black text-[9px] hover:bg-amber-500 rounded py-0 px-1.5 flex items-center gap-1">
                                <Palmtree className="h-3 w-3" /> EM FÉRIAS
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-600 text-white font-black text-[9px] hover:bg-emerald-600 rounded py-0 px-1.5 flex items-center gap-1">
                                <UserCheck className="h-3 w-3" /> DISPONÍVEL
                              </Badge>
                            )}
                            
                            {hasVacationConfigured && (
                              <span className="text-[10px] text-muted-foreground font-medium">
                                {formatLocalDate(seller.vacation_start)} até {formatLocalDate(seller.vacation_end)}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {hasVacationConfigured && (
                              <Button 
                                size="icon" 
                                variant="ghost" 
                                className="h-6 w-6 text-red-500 hover:text-red-600 hover:bg-red-500/10"
                                onClick={() => handleClearVacation(seller)}
                                title="Remover férias"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6 px-2 text-[10px] font-bold border-primary/30 text-primary hover:bg-primary/5 gap-1"
                              onClick={() => handleOpenVacationDialog(seller)}
                            >
                              <Calendar className="h-3 w-3" />
                              Férias
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Vacation Management Dialog */}
        <Dialog open={isVacationDialogOpen} onOpenChange={setIsVacationDialogOpen}>
          <DialogContent className="bg-card border-border text-card-foreground">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Palmtree className="h-5 w-5 text-primary" /> Agendar Férias - {vacationSeller?.name}
              </DialogTitle>
              <DialogDescription className="text-muted-foreground">
                Insira o período em que o vendedor estará de férias. O sistema bloqueará o encaminhamento automático de leads durante esse intervalo.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="vacation_start" className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                  Início das Férias
                </Label>
                <Input 
                  id="vacation_start" 
                  type="date" 
                  value={vacationStart} 
                  onChange={(e) => setVacationStart(e.target.value)}
                  className="bg-background border-border text-foreground text-sm font-bold h-10 px-3"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vacation_end" className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                  Fim das Férias (inclusive)
                </Label>
                <Input 
                  id="vacation_end" 
                  type="date" 
                  value={vacationEnd} 
                  onChange={(e) => setVacationEnd(e.target.value)}
                  className="bg-background border-border text-foreground text-sm font-bold h-10 px-3"
                />
              </div>

              <p className="text-[10px] text-muted-foreground italic leading-relaxed">
                * Nota: Ao fim do dia final, o vendedor voltará a receber leads normalmente, de forma 100% automatizada.
              </p>
            </div>

            <DialogFooter className="flex flex-col sm:flex-row gap-2">
              <Button 
                variant="outline" 
                onClick={() => setIsVacationDialogOpen(false)} 
                className="border-border text-xs"
              >
                Cancelar
              </Button>
              <Button 
                onClick={handleSaveVacation}
                className="bg-primary hover:bg-primary/95 text-primary-foreground font-bold text-xs"
              >
                Salvar Configurações
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Deletion Confirmation Dialog */}
        <Dialog open={!!indicationToDelete} onOpenChange={(open) => !open && setIndicationToDelete(null)}>
          <DialogContent className="bg-card border-border text-card-foreground">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <Trash2 className="h-5 w-5" /> Confirmar Exclusão de Lead
              </DialogTitle>
              <DialogDescription className="text-muted-foreground">
                Tem certeza que deseja excluir permanentemente o lead de <strong>{indicationToDelete?.client_name}</strong>?
              </DialogDescription>
            </DialogHeader>
            <div className="p-4 rounded-lg bg-muted text-sm space-y-3">
              <p>Esta ação é <strong>irreversível</strong> e o lead será cancelado sem gerar relatórios ou métricas comerciais.</p>
              <p className="text-[10px] text-muted-foreground italic">* Recomendado apenas para leads de teste ou enviados por engano.</p>
            </div>
            <DialogFooter className="flex flex-col sm:flex-row gap-2">
              <Button 
                variant="outline" 
                onClick={() => setIndicationToDelete(null)} 
                className="border-border"
                disabled={deleting}
              >
                Cancelar
              </Button>
              <Button 
                onClick={confirmDelete}
                disabled={deleting}
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground font-bold flex items-center gap-2"
              >
                {deleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Excluindo...
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    Sim, Excluir Lead
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Duplicate/Integrity Warning Dialog */}
        <Dialog open={!!duplicateAlert} onOpenChange={() => setDuplicateAlert(null)}>
          <DialogContent className="bg-card border-border text-card-foreground max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-500 font-black text-base">
                <AlertTriangle className="h-5 w-5 shrink-0" /> ALERTA DE CLIENTE EM ATENDIMENTO ATIVO
              </DialogTitle>
              <DialogDescription className="text-muted-foreground text-xs">
                O cliente <strong>{selectedIndication?.client_person_name || selectedIndication?.client_name}</strong> já possui um atendimento em aberto no sistema com o(a) vendedor(a) <strong>{duplicateAlert?.sellerName}</strong>.
              </DialogDescription>
            </DialogHeader>

            {/* Existing Lead Summary Box */}
            {duplicateAlert?.existingIndication && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-amber-500/20">
                  <span className="font-extrabold uppercase text-[10px] tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    Resumo do Atendimento Em Aberto
                  </span>
                  <span className="text-[10px] font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30">
                    Em Negociação
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-foreground/90">
                  <div>
                    <span className="text-[10px] text-muted-foreground font-semibold block uppercase">Data do Pedido</span>
                    <span className="font-bold">{safeFormatDate(duplicateAlert.existingIndication.created_at)}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-muted-foreground font-semibold block uppercase">Vendedor Responsável</span>
                    <span className="font-bold text-primary">{duplicateAlert.existingIndication.internal_seller_name || duplicateAlert.sellerName}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-muted-foreground font-semibold block uppercase">Indicador / Origem</span>
                    <span className="font-semibold">{duplicateAlert.existingIndication.external_seller_name || 'Sem Indicador / Triage'}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-muted-foreground font-semibold block uppercase">Equipamento / Solicitado</span>
                    <span className="font-semibold truncate block">
                      {duplicateAlert.existingIndication.base_machine || 
                       duplicateAlert.existingIndication.items?.map(i => i.product_name).join(', ') || 
                       'Não especificado'}
                    </span>
                  </div>
                </div>

                {/* Direct link button to Business Center */}
                <div className="pt-1.5 flex justify-end">
                  <a
                    href={`/indicacoes?search=${encodeURIComponent(
                      duplicateAlert.existingIndication.client_phone || 
                      duplicateAlert.existingIndication.client_person_name || 
                      duplicateAlert.existingIndication.client_name || ''
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary hover:text-primary/80 bg-background/90 hover:bg-background px-3 py-1.5 rounded-lg border border-border shadow-xs transition-all"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Ver Atendimento na Central de Negócios ↗
                  </a>
                </div>
              </div>
            )}

            <div className="p-3 rounded-lg bg-muted text-xs space-y-1">
              <p className="font-semibold text-foreground">Como deseja prosseguir com esta nova solicitação?</p>
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Você pode manter o atendimento centralizado com <strong>{duplicateAlert?.sellerName}</strong>, direcionar para outro vendedor caso seja um equipamento diferente, ou marcar como duplicidade.
              </p>
            </div>

            <DialogFooter className="flex flex-col sm:flex-wrap sm:flex-row gap-2 justify-end pt-1">
              <Button variant="outline" onClick={() => setDuplicateAlert(null)} className="border-border text-xs font-semibold">
                Avaliar Depois
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  setDuplicateAlert(null);
                  setIsDuplicateDialogOpen(true);
                }}
                className="border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-xs font-bold gap-1"
              >
                <Archive className="h-3.5 w-3.5" />
                Marcar como Duplicidade
              </Button>

              <Button 
                variant="secondary"
                onClick={() => {
                  setDuplicateAlert(null);
                  setIsAssignDialogOpen(true);
                }} 
                className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 font-bold text-xs border border-amber-500/30 gap-1"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Escolher Outro Vendedor
              </Button>

              <Button 
                onClick={() => handleAssign(duplicateAlert?.sellerUid, duplicateAlert?.sellerName)} 
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs gap-1"
              >
                <Send className="h-3.5 w-3.5" />
                Enviar p/ {duplicateAlert?.sellerName}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Manual Duplicate/Archive Dialog */}
        <Dialog open={isDuplicateDialogOpen} onOpenChange={setIsDuplicateDialogOpen}>
          <DialogContent className="bg-card border-border text-card-foreground">
            <DialogHeader>
              <DialogTitle>Marcar como Duplicidade</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                Por que este lead está sendo marcado como duplicado?
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Motivo da Duplicidade</Label>
                <Select onValueChange={setDuplicateReason} value={duplicateReason}>
                  <SelectTrigger className="bg-background border-border">
                    <SelectValue placeholder="Selecione o motivo..." />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border text-card-foreground">
                    <SelectItem value="Já temos um orçamento em aberto e em andamento para este cliente no CRM Agendor (Menos de 60 dias)">
                      Já existe oferta aberta no CRM Agendor (Menos de 60 dias)
                    </SelectItem>
                    <SelectItem value="Cliente já possui negociação ativa na plataforma RODER Indica com outro parceiro">
                      Já indicado por outro parceiro (Menos de 60 dias)
                    </SelectItem>
                    <SelectItem value="others">Outros (Descrever abaixo)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {duplicateReason === 'others' && (
                <div className="space-y-2">
                  <Label>Descreva o motivo</Label>
                  <textarea 
                    className="w-full min-h-[100px] p-3 rounded-md bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Explique o motivo da rejeição..."
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                  />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDuplicateDialogOpen(false)} className="border-border">
                Cancelar
              </Button>
              <Button onClick={handleArchive} className="bg-destructive hover:bg-destructive/90 text-white">
                Confirmar Arquivamento
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Standard Assign Dialog */}
        <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
          <DialogContent className="bg-card border-border text-card-foreground">
            <DialogHeader>
              <DialogTitle>{selectedIndication?.status === 'negotiating' ? 'Redistribuir Lead / Trocar Vendedor' : 'Encaminhar Lead'}</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                {selectedIndication?.status === 'negotiating' 
                  ? `Selecione o novo vendedor interno para assumir este lead. O vendedor anterior (${selectedIndication.internal_seller_name}) será notificado.`
                  : `Selecione o vendedor interno que assumirá a negociação com ${selectedIndication?.client_name}.`
                }
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <Label htmlFor="seller" className="mb-2 block font-semibold text-xs uppercase tracking-wider text-muted-foreground">
                Vendedor Interno Responsável
              </Label>
              <Select onValueChange={setSelectedSeller} value={selectedSeller}>
                <SelectTrigger className="bg-background border-border h-11">
                  <SelectValue placeholder="Selecione o vendedor responsável...">
                    {activeLeadReceivers.find(s => s.uid === selectedSeller)?.name || 
                     otherSellers.find(s => s.uid === selectedSeller)?.name ||
                     internalSellers.find(s => s.uid === selectedSeller)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-card border-border text-card-foreground max-h-80">
                  {/* Group 1: Active Lead Receivers (Highlighted at Top) */}
                  {activeLeadReceivers.length > 0 && (
                    <SelectGroup>
                      <SelectLabel className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 py-1.5 px-2 flex items-center gap-1.5 bg-emerald-500/10 rounded-md my-1">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        Recebedores de Lead Ativos (Destaque Fila)
                      </SelectLabel>
                      {activeLeadReceivers.map((seller) => {
                        const onVacation = isSellerOnVacation(seller);
                        return (
                          <SelectItem 
                            key={seller.uid} 
                            value={seller.uid}
                            label={seller.name}
                            className="font-bold text-foreground focus:bg-emerald-500/15 py-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                              <span>{seller.name}</span>
                              <span className="text-[10px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-extrabold px-1.5 py-0.5 rounded border border-emerald-500/30">
                                Ativo na Fila
                              </span>
                              {onVacation && (
                                <span className="text-[10px] text-amber-600 bg-amber-500/10 px-1.5 py-0.5 rounded">
                                  (Em Férias)
                                </span>
                              )}
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectGroup>
                  )}

                  {activeLeadReceivers.length > 0 && otherSellers.length > 0 && (
                    <SelectSeparator className="my-2 border-border" />
                  )}

                  {/* Group 2: Other Internal Sellers & Management (Available below) */}
                  {otherSellers.length > 0 && (
                    <SelectGroup>
                      <SelectLabel className="text-[10px] font-black uppercase tracking-wider text-muted-foreground py-1.5 px-2">
                        Outros Vendedores / Gerência (Internacional ou Direto)
                      </SelectLabel>
                      {otherSellers.map((seller) => {
                        const onVacation = isSellerOnVacation(seller);
                        const nameLower = (seller.name || '').toLowerCase();
                        const isGislene = nameLower.includes('gislene') || seller.role === 'manager';
                        const isYury = nameLower.includes('yury');

                        let roleTag = '';
                        if (isGislene) roleTag = 'Gerente Comercial';
                        else if (isYury) roleTag = 'Vendas Internacionais';
                        else if (seller.role === 'admin') roleTag = 'Diretoria / Admin';

                        return (
                          <SelectItem key={seller.uid} value={seller.uid} label={seller.name} className="py-2 cursor-pointer">
                            <div className="flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0" />
                              <span>{seller.name}</span>
                              {roleTag && (
                                <span className="text-[10px] bg-muted text-muted-foreground font-semibold px-1.5 py-0.5 rounded border border-border">
                                  {roleTag}
                                </span>
                              )}
                              {onVacation && (
                                <span className="text-[10px] text-amber-600 bg-amber-500/10 px-1.5 py-0.5 rounded">
                                  (Em Férias)
                                </span>
                              )}
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectGroup>
                  )}

                  {activeLeadReceivers.length === 0 && otherSellers.length === 0 && (
                    <div className="p-3 text-xs text-muted-foreground text-center font-medium">
                      Nenhum vendedor disponível.
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAssignDialogOpen(false)} className="border-border">
                Cancelar
              </Button>
              <Button 
                disabled={assigning}
                onClick={() => handleAssign()} 
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                {assigning ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Confirmar Envio
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Service Rules Dialog */}
        <Dialog open={isRulesDialogOpen} onOpenChange={setIsRulesDialogOpen}>
          <DialogContent className="max-w-2xl bg-card border-border text-card-foreground">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" /> Regras de Atendimento RODER
              </DialogTitle>
              <DialogDescription>
                Guia rápido para Luana realizar a triagem de forma eficiente.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 text-sm max-h-[60vh] overflow-y-auto pr-2">
              <section className="space-y-2">
                <h4 className="font-bold text-primary uppercase text-xs">1. Critérios de Aceitação</h4>
                <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                  <li><strong>Aceitar se:</strong> Não houver oferta aberta nos últimos 60 dias (mesmo que o cliente exista no CRM).</li>
                  <li><strong>Aceitar se:</strong> O <strong>MESMO</strong> indicador indicar um <strong>equipamento diferente</strong> para um cliente já em negociação.</li>
                  <li><strong>Arquivar se:</strong> Houver oferta aberta para o <strong>mesmo produto</strong> com menos de 60 dias.</li>
                  <li><strong>Arquivar se:</strong> Um <strong>OUTRO</strong> indicador indicar o cliente que já possui negociação ativa (mesmo se for outro equipamento).</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h4 className="font-bold text-primary uppercase text-xs">2. Distribuição (Encaminhamento)</h4>
                <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                  <li>Se o cliente já tem histórico com uma vendedora específica, <strong>sempre</strong> encaminhar para a mesma pessoa.</li>
                  <li>Novos clientes devem ser distribuídos seguindo a fila de vendas ou conforme necessidade.</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h4 className="font-bold text-primary uppercase text-xs">3. Vendedoras Internas</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3 rounded-lg bg-muted/50 border border-border">
                    <p className="font-bold">Monalí Souza</p>
                    <p className="text-muted-foreground">contato@roderbrasil.com.br</p>
                    <p className="text-muted-foreground">(14) 99811-5111</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50 border border-border">
                    <p className="font-bold">Heloisa Laira</p>
                    <p className="text-muted-foreground">heloisa@roderbrasil.com.br</p>
                    <p className="text-muted-foreground">(14) 99630-5110</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50 border border-border">
                    <p className="font-bold">Yury</p>
                    <p className="text-muted-foreground">yury@roderbrasil.com.br</p>
                  </div>
                </div>
              </section>

              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <p className="text-[10px] font-bold text-amber-600 uppercase mb-1">Dica Importante:</p>
                <p className="text-[10px] text-amber-700/80 leading-relaxed italic">
                  "Se houver dúvida sobre se a oferta é a mesma ou sobre os 60 dias, priorize o bom senso. O objetivo é proteger o canal de vendas mas incentivar novas oportunidades."
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => setIsRulesDialogOpen(false)} className="w-full">Entendido</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
