import React, { useEffect, useRef, useState } from 'react';
import Layout from '../components/layout/Layout';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, onSnapshot, orderBy, addDoc, updateDoc, doc, deleteDoc, getDoc, setDoc, where, getDocs } from 'firebase/firestore';
import { db, storage, auth } from '../lib/firebase';
import { CryptoService } from '../lib/CryptoService';
import { AuditService, AuditAction } from '../lib/AuditService';
import { corrigirFaixaCmf500UmaVez, corrigirFaixaCmf800UmaVez, corrigirEspecificacoesGtUmaVez, trazerFichaGt400ParaOAppUmaVez, trazerFichasGt280e360ParaOAppUmaVez, fichaPorModeloGcrUmaVez, rotatorPressaoFluxoGcrUmaVez, fichaCmf600UmaVez, fichasGarraFlorestalUmaVez, aberturaR1000UmaVez, fichaMiniSkidderUmaVez, fichaHighTipUmaVez, fotoMaquinaHighTipUmaVez, codigoGsrUmaVez } from '../lib/migracaoFaixaCmf500';
import { Product } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  EyeOff, 
  ExternalLink, 
  MessageCircle,
  Video,
  Youtube,
  FileText,
  Calculator,
  Loader2,
  Upload,
  Search,
  X,
  ChevronRight,
  ChevronLeft,
  FileDown,
  Share2,
  DollarSign,
  Info,
  Package,
  List,
  LayoutGrid,
  ArrowLeft,
  GripVertical,
  Megaphone,
  Layers,
  ClipboardCheck,
  Play,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription,
  DialogTrigger
} from '../components/ui/dialog';
import { ScrollArea } from '../components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Checkbox } from '../components/ui/checkbox';
import { ref, uploadBytes, getDownloadURL, uploadBytesResumable } from 'firebase/storage';
import { useNavigate, useLocation } from 'react-router-dom';
import { compressImage } from '../lib/imageUtils';
import { cn, getApiBaseUrl } from '../lib/utils';
import { ImageLightbox } from '../components/ui/ImageLightbox';
import { HighTipSelector } from '../components/catalog/HighTipSelector';
import { HighTipFicha } from '../components/catalog/HighTipFicha';
import { MulcherTechnicalDelivery } from '../components/catalog/MulcherTechnicalDelivery';
import { FresaSshFicha } from '../components/catalog/FresaSshFicha';
import { TrituradorLoaderFaeFicha } from '../components/catalog/TrituradorLoaderFaeFicha';
import { EngateRapidoFicha } from '../components/catalog/EngateRapidoFicha';
import { GarraEstufagemFicha } from '../components/catalog/GarraEstufagemFicha';
import { CabecotePodaFicha } from '../components/catalog/CabecotePodaFicha';
import { FichaGmt035 } from '../components/catalog/FichaGmt035';
import { FichaDestocador } from '../components/catalog/FichaDestocador';
import { ehDestocadorDth } from '../lib/fichaDestocador';
import { FichaRcu } from '../components/catalog/FichaRcu';
import { FichaGt } from '../components/catalog/FichaGt';
import { FichaFaePa, chaveFichaFaePa, type ChaveFichaFaePa } from '../components/catalog/FichaFaePa';
import { chaveFichaGt, ESPECIFICACOES_GT, type ChaveFichaGt } from '../lib/fichaGt';
import { ehRcu, chaveFichaRcu, type ChaveFichaRcu } from '../lib/fichaRcu';
import { comDestocadorDthCorrigido, comUnidade, rotuloDiametroDoModelo, ehModeloDth240b, perfisDoTexto, comporPerfis, ROTULOS_DTH240B } from '../lib/destocadorDth';
import { corrigirDestocadorDthUmaVez } from '../lib/migracaoDestocadorDth';
import { FichaSacador } from '../components/catalog/FichaSacador';
import { ehSacadorSac500 } from '../lib/fichaSacador';
import { FichaPadrao } from '../components/catalog/FichaPadrao';
import { FichaTrituradorFae } from '../components/catalog/FichaTrituradorFae';
import { chaveIndividualDoModelo, type ChaveFichaIndividual } from '../lib/fichaEscavadeira';
import { usePodeEnviarFicha } from '../components/catalog/fichaPdf';
import { EstudosComparativosModal } from '../components/catalog/EstudosComparativosModal';
import { RODER_LOGO_BASE64 } from '../components/catalog/RoderLogo';
import { useVoltarFecha } from '../lib/useVoltarFecha';
import { DEFAULT_FAE_SPECS } from '../lib/compartilharEquipamento';
import { textoEnvioModelo, prepararFotoEnvio, compartilharModeloComFoto } from '../lib/envioEquipamento';
import { perfilInstalacao, frasePara, maquinasDoProduto, NOME_MAQUINA, type TipoMaquina } from '../lib/instalacao';
import { abrirDocumento } from '../lib/abrirDocumento';
import { ehFichaPropria } from '../lib/fichaPropria';
import { modelosComFichaDoSite } from '../lib/fichasDoSite';
import { EnvioDeVideo } from '../components/catalog/EnvioDeVideo';
import { FICHA_ENGATE_POR_CODIGO, NOME_ENGATE_POR_CODIGO } from '../lib/fichasEngate';

function SmartImage({ src, alt, className, zoom = 1, objectFit = 'cover', ...props }: any) {
  const [resolvedSrc, setResolvedSrc] = useState('');
  const [attempts, setAttempts] = useState<string[]>([]);
  const [attemptIndex, setAttemptIndex] = useState(0);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    setFalhou(false);
    if (!src) {
      setResolvedSrc('');
      setAttempts([]);
      setAttemptIndex(0);
      return;
    }

    if (src.startsWith('db-file://')) {
      const fileId = src.replace('db-file://', '');
      getDoc(doc(db, 'app_files', fileId)).then(docSnap => {
        if (docSnap.exists()) {
          const base64Data = docSnap.data().data;
          setResolvedSrc(base64Data);
          setAttempts([base64Data]);
          setAttemptIndex(0);
        } else {
          setResolvedSrc('');
          setAttempts([]);
          setAttemptIndex(0);
          setFalhou(true);
        }
      }).catch(() => {
        setResolvedSrc('');
        setAttempts([]);
        setAttemptIndex(0);
        setFalhou(true);
      });
    } else {
      // Build high-availability hierarchy of attempts
      const list: string[] = [src];

      if (src.includes('roderbrasil.com.br')) {
        // Attempt 1: WebP express directory translation for same date
        if (src.includes('/wp-content/uploads/')) {
          const webpVer = src.replace('/wp-content/uploads/', '/wp-content/webp-express/webp-images/uploads/') + '.webp';
          list.push(webpVer);
        }

        // Attempt 2: Maybe it was uploaded under August 2025 (latest product batch)
        if (src.includes('/2021/05/')) {
          const aug2025Ver = src.replace('/2021/05/', '/2025/08/');
          list.push(aug2025Ver);
          
          const aug2025Webp = aug2025Ver.replace('/wp-content/uploads/', '/wp-content/webp-express/webp-images/uploads/') + '.webp';
          list.push(aug2025Webp);
        }

        // Attempt 3: Change 2021/05 to July 2024
        if (src.includes('/2021/05/')) {
          const jul2024Ver = src.replace('/2021/05/', '/2024/07/');
          list.push(jul2024Ver);
          const jul2024Webp = jul2024Ver.replace('/wp-content/uploads/', '/wp-content/webp-express/webp-images/uploads/') + '.webp';
          list.push(jul2024Webp);
        }
      }

      // Sem foto de banco de imagens no lugar (floresta, máquina de outra marca): no catálogo
      // ela parecia o equipamento Roder. Se a foto não abrir, aparece o quadro RODER EQUIPAMENTOS.

      setAttempts(list);
      setResolvedSrc(list[0]);
      setAttemptIndex(0);
    }
  }, [src, alt]);

  const handleImageError = () => {
    if (attemptIndex < attempts.length - 1) {
      const nextIndex = attemptIndex + 1;
      setAttemptIndex(nextIndex);
      setResolvedSrc(attempts[nextIndex]);
    } else {
      setFalhou(true);
    }
  };

  const isFailed = falhou;

  return (
    <div className={cn("overflow-hidden flex items-center justify-center bg-slate-900 relative border border-border/10", className)}>
      {isFailed ? (
        <div key="failed-placeholder" className="absolute inset-0 bg-gradient-to-br from-slate-950 to-slate-900 flex flex-col items-center justify-center p-4 text-center z-10 select-none">
          <div className="p-2.5 bg-amber-500/10 rounded-full border border-amber-500/20 mb-2.5 text-amber-500 animate-pulse">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-settings"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </div>
          <span className="font-sans text-[10px] font-bold uppercase tracking-widest text-amber-500">RODER EQUIPAMENTOS</span>
          <span className="font-sans text-[9px] font-medium text-slate-400 mt-0.5 truncate max-w-full px-2" title={alt}>{alt || 'Produto Catalogado'}</span>
        </div>
      ) : resolvedSrc ? (
        <div key="loaded-img-container" className="w-full h-full flex items-center justify-center">
          <img 
            src={resolvedSrc} 
            alt={alt} 
            style={{ 
              transform: `scale(${zoom})`,
              transformOrigin: 'center center'
            }}
            className={cn(
              "w-full h-full transition-transform duration-300 pointer-events-none",
              objectFit === 'contain' ? "object-contain p-1 md:p-2 bg-white" : "object-cover"
            )} 
            onError={handleImageError}
            {...props} 
            referrerPolicy="no-referrer" 
          />
        </div>
      ) : (
        <div className="w-full h-full bg-slate-950 animate-pulse flex items-center justify-center">
          <span className="text-[10px] text-zinc-500">Carregando...</span>
        </div>
      )}
    </div>
  );
}

function ImageCarousel({ images, zoom = 1, objectFit = 'cover', onClick }: { images: string[], zoom?: number, objectFit?: string, onClick?: () => void }) {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (images.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % images.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [images]);

  return (
    <div className="w-full h-full relative cursor-pointer group" onClick={onClick}>
      {images.map((img, idx) => (
        <SmartImage
          key={idx}
          src={img}
          alt=""
          zoom={zoom}
          objectFit={objectFit}
          className={cn(
            "absolute inset-0 w-full h-full transition-opacity duration-1000",
            idx === currentIndex ? "opacity-100" : "opacity-0"
          )}
        />
      ))}
      {images.length > 1 && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1 z-10">
          {images.map((_, idx) => (
            <div
              key={idx}
              className={cn(
                "w-1.5 h-1.5 rounded-full transition-all",
                idx === currentIndex ? "bg-primary w-3" : "bg-white/50"
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// Engate Rápido Hidráulico DHG (escavadeira, 13 a 22 t): tem ficha PDF própria. Não pode cair na ficha/texto
// do engate de pá carregadeira, que também tem "engate" no nome.
const ehEngateEscavadeira = (str?: string) => {
  const s = (str || '').toLowerCase().trim();
  return s === 'engate rápido hidráulico' || s === 'engate-rapido-hidraulico-dhg' || s.includes('ficha_engate_rapido_hidraulico');
};

const isEngateProduct = (nameOrUrl?: string) => {
  if (!nameOrUrl) return false;
  const lower = nameOrUrl.toLowerCase();
  if (ehEngateEscavadeira(lower)) return false;
  // Só o próprio Engate Rápido (antes pegava qualquer item "para pá carregadeira", como o triturador FAE)
  return lower.includes('engate') || lower.includes('coupler') || lower.includes('hitch');
};

const isHighTipProduct = (nameOrUrl?: string) => {
  if (!nameOrUrl) return false;
  const lower = nameOrUrl.toLowerCase();
  if (lower.includes('prolongador') || lower.includes('pcr') || lower.includes('destocador')) return false;
  return lower.includes('high tip') || 
         lower.includes('high-tip') || 
         lower.includes('cacamba-high-tip') || 
         lower.includes('concha-high-tip') ||
         lower.includes('caçamba de alto despejo') ||
         lower.includes('alto despejo') ||
         lower.includes('vuelco alto') ||
         lower.includes('despejo alto') ||
         lower.includes('high_tip');
};

const isFresaProduct = (nameOrUrl?: string) => {
  if (!nameOrUrl) return false;
  const lower = nameOrUrl.toLowerCase();
  return lower.includes('fresa') || lower.includes('ssh');
};

const isLoaderTrituradorProduct = (nameOrUrl?: string) => {
  if (!nameOrUrl) return false;
  const lower = nameOrUrl.toLowerCase();
  return (lower.includes('triturador') && (lower.includes('pá carregadeira') || lower.includes('pa carregadeira') || lower.includes('carregadeira') || lower.includes('loader'))) ||
         lower.includes('uml-ssl-vt') || lower.includes('uml ssl vt') || lower.includes('140 u pm') || lower.includes('140-u-pm') || lower.includes('uml_ssl_vt') || lower.includes('140_u_pm');
};

const isEstufagemProduct = (nameOrUrl?: string) => {
  if (!nameOrUrl) return false;
  const lower = nameOrUrl.toLowerCase();
  return lower.includes('estufagem') || 
         lower.includes('af-360') || 
         lower.includes('af-400') || 
         lower.includes('af-600') || 
         lower.includes('af-800') || 
         lower.includes('afg-600') || 
         lower.includes('afg-800') ||
         lower.includes('empilhadeira') ||
         lower.includes('forklift');
};

const isCabecoteGmt035Product = (nameOrUrl?: string) => {
  if (!nameOrUrl) return false;
  const lower = nameOrUrl.toLowerCase();
  return lower.includes('gmt');
};

const isCabecotePodaProduct = (nameOrUrl?: string) => {
  if (!nameOrUrl) return false;
  const lower = nameOrUrl.toLowerCase();
  if (lower.includes('gmt')) return false;
  return lower.includes('gp 150') || 
         lower.includes('gp150') || 
         (lower.includes('poda') && (lower.includes('cabeçote') || lower.includes('cabecote') || lower.includes('garra') || lower.includes('gp')));
};

const isAnyFichaSupported = (product: any) => {
  if (!product) return false;
  const url = (product.pdf_url || '').toLowerCase();
  const name = (product.name || '').toLowerCase();
  const desc = (product.description || '').toLowerCase().slice(0, 90); // só o começo, que nomeia o próprio produto
  const cat = (product.category || '').toLowerCase();
  
  // Guard for Prolongador com Concha / PCR: should not support high tip default fallbacks
  const isProlongador = url.includes('prolongador') || 
                        name.includes('prolongador') || 
                        desc.includes('prolongador') || 
                        cat.includes('prolongador') || 
                        name.includes('pcr') || 
                        (product.id && product.id.toLowerCase().includes('prolongador'));
  
  if (isProlongador) {
    return !!product.pdf_url;
  }
  
  const containsEngateKeyword = (str: string) => {
    const s = (str || '').toLowerCase();
    return !ehEngateEscavadeira(s) && (s.includes('engate') || s.includes('hitch') || s.includes('coupler'));
  };
  const isEngate = containsEngateKeyword(url) || containsEngateKeyword(name) ||
                    !!(product.id && (product.id.toLowerCase().includes('engate') || product.id.toLowerCase().includes('er-')));

  const containsHighTipKeyword = (str: string) => {
    const s = (str || '').toLowerCase();
    if (s.includes('prolongador') || s.includes('destocador')) return false;
    return s.includes('high tip') || 
           s.includes('high-tip') || 
           s.includes('high_tip') || 
           s.includes('hightip') || 
           s.includes('caçamba de alto') || 
           s.includes('cacamba de alto') || 
           s.includes('alto despejo') || 
           s.includes('vuelco alto') || 
           s.includes('despejo alto');
  };
  const isHighTip = !isProlongador && (containsHighTipKeyword(url) || containsHighTipKeyword(name) || containsHighTipKeyword(desc) || containsHighTipKeyword(cat));

  const containsFresaKeyword = (str: string) => {
    const s = (str || '').toLowerCase();
    return s.includes('fresa') || s.includes('ssh') || s.includes('triturador') || s.includes('trituradora');
  };
  const isFresa = containsFresaKeyword(url) || containsFresaKeyword(name) || containsFresaKeyword(desc) || containsFresaKeyword(cat);

  const isLoaderTriturador = isLoaderTrituradorProduct(url) || isLoaderTrituradorProduct(name) || isLoaderTrituradorProduct(desc) || isLoaderTrituradorProduct(cat) ||
                             !!(product.id && (product.id.toLowerCase().includes('loader') || product.id.toLowerCase().includes('triturador_loader') || product.id.toLowerCase().includes('uml-ssl-vt') || product.id.toLowerCase().includes('140-u-pm')));

  const isEstufagem = isEstufagemProduct(url) || isEstufagemProduct(name) || isEstufagemProduct(desc) || isEstufagemProduct(cat) ||
                      !!(product.id && (product.id.toLowerCase().includes('estufagem') || product.id.toLowerCase().includes('af-360')));

  const isCabecoteGmt = isCabecoteGmt035Product(url) || isCabecoteGmt035Product(name) || isCabecoteGmt035Product(desc) || isCabecoteGmt035Product(cat) ||
                        !!(product.id && (product.id.toLowerCase().includes('gmt') || product.id.toLowerCase().includes('035')));

  const isCabecotePoda = isCabecotePodaProduct(url) || isCabecotePodaProduct(name) || isCabecotePodaProduct(desc) || isCabecotePodaProduct(cat) ||
                         !!(product.id && (product.id.toLowerCase().includes('gp150') || product.id.toLowerCase().includes('poda')));

  const isDestocadorDth = ehDestocadorDth(url) || ehDestocadorDth(name) || ehDestocadorDth(product.id);

  const isSacador = ehSacadorSac500(name) || ehSacadorSac500(url) || ehSacadorSac500(product.id);

  const isRcu = ehRcu(name) || ehRcu(product.id);

  return !!product.pdf_url || isRcu || isSacador || isDestocadorDth || isEngate || isHighTip || isFresa || isEstufagem || isLoaderTriturador || isCabecoteGmt || isCabecotePoda;
};

// Mesma rota do cartão da galeria para todo botão "Ficha": a ficha própria quando existe,
// senão a ficha padrão (o PDF do site fica só no link "PDF do site" dentro dela).
const padraoDaFicha = (product: any, model?: any) => {
  const m = model || (product?.models || []).find((x: any) => x && x.name) ||
    { id: product?.id || 'modelo', name: product?.name || '', technical_specs: {}, pdf_url: product?.pdf_url || '' };
  // geral: ficha do card principal do produto (sem modelo escolhido), que abre a ficha geral com seletor
  return { product, model: m, geral: !model };
};



function SortableProductCard({ 
  product, 
  isManager, 
  isAdmin, 
  isMarketing,
  searchTerm, 
  onEdit, 
  onToggleBlock, 
  onToggleBanner,
  onDelete, 
  onSelectModels, 
  onOpenDigitalSelection,
  onIndicate, 
  onOpenLightbox,
  isExternalSeller,
  openPdf,
  user,
  animationType = 'tilt',
  viewMode = 'card'
}: any) {
  // modo olho: o link sai no nome do parceiro que está sendo visto, não de quem está logado
  const { profile: perfilVisto } = useAuth();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: product.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    opacity: isDragging ? 0.5 : undefined,
  };

  const minPrice = product.models && product.models.length > 0
    ? Math.min(...product.models.map(m => m.base_value || 0).filter(v => v > 0))
    : 0;

  // Pricing should ONLY be visible to managers, admins, and internal sellers (financial/internal)
  const canSeePrices = !isExternalSeller && (isManager || isAdmin);

  // Parceiro/indicador não manda o link do PDF da ficha (só vê a ficha)
  const podeEnviarFicha = usePodeEnviarFicha();

  const handleWhatsAppShare = () => {
    const budgetUrl = `${window.location.origin}/pedido-orcamento?uid=${perfilVisto?.uid || user?.uid || ''}&pid=${product.id}`;
    const text = `*RODER BRASIL - Equipamento Florestal*\n\n` +
      `*Produto:* ${product.name}\n` +
      `*Descrição:* ${product.description}\n\n` +
      (product.image_url ? `*Foto:* ${product.image_url}\n` : '') +
      (product.video_url ? `*Vídeo:* ${product.video_url}\n` : '') +
      (product.pdf_url && podeEnviarFicha ? `*Ficha Técnica (PDF):* ${product.pdf_url}\n` : '') +
      `*Solicite seu orçamento aqui:* ${budgetUrl}\n\n` +
      `\n_Enviado via RODER Indica_`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style}
      className={cn(
        "bg-card border-border overflow-hidden flex flex-col shadow-sm rounded-xl border transition-all duration-200 cursor-pointer active:scale-[0.98]",
        product.is_blocked && "opacity-50 grayscale",
        viewMode === 'list' && "md:flex-row md:w-full"
      )}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (!target.closest('button') && !target.closest('a')) {
          onSelectModels(product);
        }
      }}
    >
      <div className={cn("flex w-full", viewMode === 'list' ? "flex-row" : "flex-row md:flex-col")}> 
        {/* Image Section */}
        <div className={cn(
          "w-36 sm:w-44 aspect-square relative overflow-hidden bg-white flex-shrink-0 flex items-center justify-center border-r border-border/30",
          viewMode === 'list' ? "md:w-72 md:aspect-square md:rounded-none md:border-r" : "md:w-full md:aspect-square md:rounded-none md:border-b"
        )}>
          {(isManager || isAdmin || isMarketing) && !searchTerm && (
            <div 
              {...attributes} 
              {...listeners}
              className="absolute top-1 left-1 md:top-2 md:left-2 z-10 bg-black/50 p-1 rounded cursor-grab active:cursor-grabbing hover:bg-black/70 transition-colors"
            >
              <GripVertical className="h-3 w-3 md:h-4 md:w-4 text-white" />
            </div>
          )}
          
          <motion.div 
            animate={animationType === 'tilt' ? { 
              rotate: [0, -1.5, 1.5, -1.5, 0],
              scale: [1, 1.02, 1]
            } : {
              rotateY: [0, -10, 10, -10, 0],
              scale: [1, 1.03, 1]
            }}
            transition={{ 
              duration: 8, 
              repeat: Infinity, 
              ease: "easeInOut" 
            }}
            className="w-full h-full cursor-pointer"
            style={{ perspective: 1000 }}
            onClick={(e) => {
              // a foto do tipo abre os modelos, igual ao toque no cartão; as fotos ficam dentro de cada modelo
              e.stopPropagation();
              onSelectModels(product);
            }}
          >
            {Array.isArray(product.images) && product.images.length > 1 ? (
              // Produto com mais de uma foto no card principal (ex.: High Tip): troca sozinha
              <ImageCarousel images={product.images} zoom={product.image_zoom || 1} objectFit="contain" />
            ) : product.image_url ? (
              <SmartImage 
                src={product.image_url} 
                alt={product.name} 
                zoom={product.image_zoom || 1} 
                objectFit="contain"
                className="w-full h-full" 
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground text-[12px] bg-muted/20">Sem Foto</div>
            )}
          </motion.div>

          {product.is_blocked && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <Badge variant="destructive" className="text-[8px] md:text-xs">BLOQUEADO</Badge>
            </div>
          )}
        </div>

        {/* Content Section */}
        <div className={cn(
          "flex flex-col flex-1 min-w-0 p-2 md:p-0",
          viewMode === 'list' && "md:flex-row md:items-stretch md:gap-6 md:p-5"
        )}>
          {/* Text and Info Area */}
          <div className="flex-1 min-w-0 flex flex-col justify-between">
            <CardHeader className="p-0 md:p-4 pb-1 md:pb-2 md:px-0">
              <div className="flex items-start justify-between gap-1 relative w-full">
                <div className="min-w-0 flex-1 pr-[100px] sm:pr-[115px] md:pr-0">
                  <Badge variant="secondary" className="mb-0.5 md:mb-1 text-[13px] md:text-xs uppercase bg-muted text-muted-foreground px-1 h-3.5 md:h-4">{product.category}</Badge>
                  <CardTitle className="text-base md:text-xl font-bold text-foreground line-clamp-1 sm:line-clamp-2 leading-tight break-words whitespace-normal" title={product.name}>{product.name}</CardTitle>
                  {canSeePrices && minPrice > 0 && minPrice !== Infinity && (
                    <p className="text-[12px] md:text-xs font-bold text-primary mt-0.5">
                      A partir de {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(minPrice)}
                    </p>
                  )}
                </div>
                {(isAdmin || isManager || isMarketing) && (
                  <div className="absolute top-0 right-0 flex gap-1 flex-shrink-0 bg-muted/90 p-0.5 rounded-lg border border-border/40 shadow-xs" onClick={(e) => e.stopPropagation()}>
                    <Button variant="ghost" size="icon" className="h-6 w-6 md:h-8 md:w-8 text-muted-foreground hover:text-foreground hover:bg-background/80" onClick={() => onEdit(product)} title="Editar Produto">
                      <Edit className="h-3 w-3 md:h-4 md:w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 md:h-8 md:w-8 text-muted-foreground hover:text-foreground hover:bg-background/80" onClick={() => onToggleBlock(product)} title={product.is_blocked ? "Ativar Produto" : "Bloquear Produto"}>
                      {product.is_blocked ? <Eye className="h-3 w-3 md:h-4 md:w-4" /> : <EyeOff className="h-3 w-3 md:h-4 md:w-4" />}
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className={cn(
                        "h-6 w-6 md:h-8 md:w-8 hover:bg-background/80", 
                        product.show_banner ? "text-primary shadow-[0_0_10px_rgba(59,130,246,0.3)] bg-primary/10 hover:bg-primary/20" : "text-muted-foreground hover:text-foreground"
                      )} 
                      onClick={() => onToggleBanner(product)}
                      title={product.show_banner ? "Remover Propaganda do Dashboard" : "Ativar como Propaganda no Dashboard"}
                    >
                      <Megaphone className={cn("h-3 w-3 md:h-4 md:w-4", product.show_banner && "animate-pulse")} />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6 md:h-8 md:w-8 text-muted-foreground hover:text-red-500 hover:bg-red-50" 
                      onClick={() => onDelete(product.id, product.name)}
                      title="Excluir Produto Permanentemente"
                    >
                      <Trash2 className="h-3 w-3 md:h-4 md:w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0 md:p-4 pt-0 md:pt-0 md:px-0 flex-1">
              <p className={cn(
                "text-[12px] md:text-sm text-muted-foreground leading-snug",
                viewMode === 'list' ? "line-clamp-3 md:line-clamp-4" : "line-clamp-2 md:line-clamp-3"
              )}>{product.description}</p>
            </CardContent>
          </div>

          {/* Action Row - Responsive */}
          <div className={cn(
            "mt-auto",
            viewMode === 'list' ? "md:mt-0 md:w-60 md:shrink-0 md:border-l md:border-border/60 md:pl-6 md:flex md:flex-col md:justify-center" : "w-full"
          )}>
            {/* Mobile Actions: Compact in bottom right */}
            <div className="md:hidden flex items-center justify-end gap-1.5 px-2 pb-2.5 pt-1" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center">
                <Button 
                  size="sm"
                  className="h-8 bg-[#25D366] hover:bg-[#128C7E] text-white text-[7px] font-bold px-1.5 shadow-sm flex-col gap-0.5 justify-center leading-none min-w-[42px]" 
                  onClick={handleWhatsAppShare}
                >
                  <MessageCircle className="h-3 w-3" /> <span>Whats</span>
                </Button>
              </div>
              
              <div className="flex items-center">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-8 border-border px-1 text-[7px] font-bold flex-col gap-0.5 justify-center leading-none min-w-[42px]"
                  onClick={() => openPdf(product.pdf_url || '', product.name, product, padraoDaFicha(product))}
                >
                  <FileText className="h-3 w-3 text-red-500" /> <span>Ficha</span>
                </Button>
              </div>

              {product.name === 'Caçamba High Tip' && (
                <div className="flex items-center">
                  <Button 
                    size="sm"
                    className="h-8 bg-slate-950 hover:bg-slate-900 text-slate-100 text-[7px] font-black px-1.5 border border-slate-800 shadow-xs flex-col gap-0.5 justify-center leading-none min-w-[42px]" 
                    onClick={() => onOpenDigitalSelection && onOpenDigitalSelection(product)}
                  >
                    <Calculator className="h-3 w-3 text-amber-500" /> <span>Guia</span>
                  </Button>
                </div>
              )}

              {!isExternalSeller && product.video_url && (
                <div className="flex items-center">
                  <Button variant="outline" size="sm" className="h-8 border-border px-1 text-[7px] font-bold flex-col gap-0.5 justify-center leading-none min-w-[42px]" asChild>
                    <a href={product.video_url} target="_blank" rel="noreferrer">
                      <Video className="h-3 w-3 text-blue-500" /> <span>Vídeo</span>
                    </a>
                  </Button>
                </div>
              )}

              {product.models && product.models.length > 0 ? (
                <div className="flex items-center ml-auto">
                  <Button 
                    size="sm"
                    variant="secondary"
                    className="h-9 text-[9px] font-black px-2 bg-muted hover:bg-muted/80 text-foreground border border-border/50 shadow-none" 
                    onClick={() => onSelectModels(product)}
                  >
                    <List className="h-3.5 w-3.5 mr-1" /> Modelos ({product.models.length})
                  </Button>
                </div>
              ) : (
                isExternalSeller && (
                  <div className="flex items-center ml-auto">
                    <Button size="sm" className="h-9 bg-primary text-white text-[9px] font-bold px-2" onClick={() => onIndicate(product)}>
                      Indicar
                    </Button>
                  </div>
                )
              )}
            </div>

            {/* Desktop Actions */}
            <div className={cn(
              "hidden md:flex flex-col gap-2",
              viewMode === 'list' ? "w-full" : "p-4 border-t border-border mt-2"
            )} onClick={(e) => e.stopPropagation()}>
              {product.name === 'Caçamba High Tip' && (
                <Button 
                  className="w-full bg-slate-950 hover:bg-slate-900 text-slate-100 text-xs h-9 font-bold border border-slate-800 shadow-sm flex items-center justify-center gap-1.5" 
                  onClick={() => onOpenDigitalSelection && onOpenDigitalSelection(product)}
                >
                  <Calculator className="h-4 w-4 text-amber-500 animate-pulse" /> Guia de Seleção Digital
                </Button>
              )}

              {product.models && product.models.length > 0 ? (
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs h-9" 
                  onClick={() => onSelectModels(product)}
                >
                  <List className="h-4 w-4 mr-2" /> Modelos ({product.models.length})
                </Button>
              ) : (
                isExternalSeller && (
                  <Button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-9" onClick={() => onIndicate(product)}>
                    Indicar
                  </Button>
                )
              )}

              {!isExternalSeller && product.video_url && (
                <Button variant="ghost" className="w-full text-xs text-muted-foreground bg-muted/30 hover:bg-muted/50 h-9" asChild>
                  <a href={product.video_url} target="_blank" rel="noreferrer">
                    <Video className="h-4 w-4 mr-2 text-red-500" /> Vídeo Demonstrativo
                  </a>
                </Button>
              )}

              <div className="flex gap-2 w-full">
                <Button 
                  className="flex-1 bg-[#25D366] hover:bg-[#128C7E] text-white text-xs h-9" 
                  onClick={handleWhatsAppShare}
                >
                  <MessageCircle className="h-4 w-4 mr-1.5" /> WhatsApp
                </Button>
                 <Button 
                  variant="outline" 
                  className="flex-1 border-border text-xs h-9 text-foreground"
                  onClick={() => openPdf(product.pdf_url || '', product.name, product, padraoDaFicha(product))}
                >
                  <FileText className="h-4 w-4 mr-1.5" /> Ficha
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


let rachadoraEmAndamento = false;
let engateHidraulicoEmAndamento = false;
let garraSucateiraEmAndamento = false;
const fichasDoSiteEmAndamento = new Set<string>();
const videosRcuEmAndamento = new Set<string>();

// Ficha oficial do Feller Tesoura CFTA 60 (cód. 1000.1273.0000), enviada pelo Jeferson em 10/12/2026
const FICHA_CFTA60 = '/catalogo/feller-tesoura/Ficha_Feller_Tesoura_CFTA60.pdf';
const FICHA_ENGATE_DHG08_CAT320 = '/catalogo/engate/Ficha_Engate_DHG-08_CAT_320.pdf';
const FICHA_ENGATE_DHG08_XCMG = '/catalogo/engate/Ficha_Engate_DHG-08_XCMG_180_225.pdf';
const NOME_ENGATE_XCMG = 'DHG-08 | XCMG 180 / 225';

export default function Catalog() {
  const { user, profile, realProfile, isImpersonating, isManager, isAdmin, isExternalSeller, isMarketing, auth } = useAuth();
  // Parceiro/indicador só vê a ficha: compartilhar o arquivo fica com a equipe Roder
  const podeEnviarFicha = usePodeEnviarFicha();
  const navigate = useNavigate();
  const location = useLocation();
  const [products, setProducts] = useState<Product[]>([]);
  const [, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modelUploading, setModelUploading] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  // "Qual a máquina do seu cliente?" da tela inicial chega aqui como filtro
  const [filtroMaquina, setFiltroMaquina] = useState<TipoMaquina | null>(() => ((window.history.state?.usr as any)?.maquina as TipoMaquina) || null);
  const [selectedProductModels, setSelectedProductModels] = useState<Product | null>(null);
  const [selectedModel, setSelectedModel] = useState<any>(null);

  const [isHelperOpen, setIsHelperOpen] = useState(false);

  useEffect(() => {
    const handleHelperChange = (e: Event) => {
      const customEvent = e as CustomEvent;
      setIsHelperOpen(customEvent.detail);
    };
    window.addEventListener('roder_helper_isOpen_changed', handleHelperChange);
    return () => {
      window.removeEventListener('roder_helper_isOpen_changed', handleHelperChange);
    };
  }, []);
  const [viewMode, setViewMode] = useState<'card' | 'list'>(() => {
    return (localStorage.getItem('catalog_view_mode') as 'card' | 'list') || 'card';
  });

  const changeViewMode = (mode: 'card' | 'list') => {
    setViewMode(mode);
    localStorage.setItem('catalog_view_mode', mode);
  };
  const [animationType] = useState<'tilt' | 'rotate'>('rotate'); // Default to rotate as requested
  const [isHighTipFichaOpen, setIsHighTipFichaOpen] = useState(false);
  const [isFresaSshFichaOpen, setIsFresaSshFichaOpen] = useState(false);
  const [isTrituradorLoaderFaeFichaOpen, setIsTrituradorLoaderFaeFichaOpen] = useState(false);
  const [trituradorLoaderFaeDefaultModel, setTrituradorLoaderFaeDefaultModel] = useState<string>('fae-uml-ssl-vt-175');
  const [isEngateRapidoFichaOpen, setIsEngateRapidoFichaOpen] = useState(false);
  const [isGarraEstufagemFichaOpen, setIsGarraEstufagemFichaOpen] = useState(false);
  const [isCabecotePodaFichaOpen, setIsCabecotePodaFichaOpen] = useState(false);
  const [isCabecoteGmt035FichaOpen, setIsCabecoteGmt035FichaOpen] = useState(false);
  const [isFichaDestocadorOpen, setIsFichaDestocadorOpen] = useState(false);
  const [fichaRcu, setFichaRcu] = useState<ChaveFichaRcu | null>(null);
  const [fichaGt, setFichaGt] = useState<ChaveFichaGt | null>(null);
  const [fichaFaePa, setFichaFaePa] = useState<ChaveFichaFaePa | null>(null);
  const [isSacadorSac500FichaOpen, setIsSacadorSac500FichaOpen] = useState(false);
  // Ficha padrão em PDF (modelo sem ficha própria)
  const [fichaPadrao, setFichaPadrao] = useState<{ product: any; model: any } | null>(null);
  // Ficha individual dos trituradores FAE de escavadeira (UML/S, UML, BL2, UMM)
  const [fichaFae, setFichaFae] = useState<ChaveFichaIndividual | null>(null);
  const [isEstudosComparativosOpen, setIsEstudosComparativosOpen] = useState(false);
  const [garraEstufagemDefaultModel, setGarraEstufagemDefaultModel] = useState<string>('af-360');
  const [suspendedProductModels, setSuspendedProductModels] = useState<Product | null>(null);
  const [suspendedViewingGallery, setSuspendedViewingGallery] = useState<Product | null>(null);

  const [fresaSshDefaultModel, setFresaSshDefaultModel] = useState<string>('ssh-150');
  const [isHighTipSelectorOpen, setIsHighTipSelectorOpen] = useState(false);
  const [isTechnicalDeliveryOpen, setIsTechnicalDeliveryOpen] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({});
  const [isModelEditOpen, setIsModelEditOpen] = useState(false);
  const [editingModelData, setEditingModelData] = useState<any>(null);
  const [editingModelIndex, setEditingModelIndex] = useState<number | null>(null);
  const [modelVideoFile, setModelVideoFile] = useState<File | null>(null);
  const [productVideoFile, setProductVideoFile] = useState<File | null>(null);
  const [videoEnviando, setVideoEnviando] = useState(false);
  const [isEditingFromProductDialog, setIsEditingFromProductDialog] = useState(false);
  const [productToDelete, setProductToDelete] = useState<{id: string, name: string} | null>(null);
  const [applyImageToOtherModels, setApplyImageToOtherModels] = useState<string[]>([]);

  // Announcement states for new equipment notifications
  const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(false);
  const [announcementEquipment, setAnnouncementEquipment] = useState('');
  const [announcementMessage, setAnnouncementMessage] = useState(
    'Ficamos muito felizes em anunciar que possuímos novos equipamentos cadastrados e atualizados em nosso catálogo oficial Roder, prontos para serem compartilhados e enviados para os seus clientes!'
  );
  const [announcementLink, setAnnouncementLink] = useState(() => {
    return typeof window !== 'undefined' ? window.location.origin : 'https://roder-indica-v2-142737915053.us-west1.run.app';
  });
  const [announcementSending, setAnnouncementSending] = useState(false);
  const [announcementProgress, setAnnouncementProgress] = useState({ current: 0, total: 0 });

  const handleSendAnnouncement = async () => {
    if (!announcementEquipment.trim()) {
      toast.error('Por favor, informe o nome do novo equipamento cadastrado.');
      return;
    }
    
    try {
      setAnnouncementSending(true);
      // Fetch all registered users
      const usersSnap = await getDocs(collection(db, 'users'));
      const userDocs = usersSnap.docs.map(doc => doc.data());
      
      // Filter out simulated and invalid emails
      const validUsers = userDocs.filter(u => {
        const email = (u.email || '').toLowerCase().trim();
        return email && 
               !email.endsWith('@mobile.roder.com.br') && 
               email.includes('@');
      });

      const uniqueEmails = Array.from(new Set(validUsers.map(u => u.email.toLowerCase().trim())));
      const total = uniqueEmails.length;
      
      if (total === 0) {
        toast.error('Nenhum usuário com e-mail válido encontrado no sistema.');
        setAnnouncementSending(false);
        return;
      }

      setAnnouncementProgress({ current: 0, total });
      
      const { sendEmail } = await import('../services/emailService');
      
      let successCount = 0;
      
      for (let i = 0; i < total; i++) {
        const email = uniqueEmails[i];
        setAnnouncementProgress(prev => ({ ...prev, current: i + 1 }));
        
        const subject = `📢 NOVIDADE NO RODER INDICA: Novo Equipamento ${announcementEquipment}`;
        const htmlText = `
          <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; padding: 30px; border-radius: 15px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); background-color: #ffffff;">
            <div style="text-align: center; margin-bottom: 25px;">
              <img src="https://roderbrasil.com.br/wp-content/uploads/2024/05/Logo-Roder-Horizontal.png" alt="Roder Brasil" style="height: 55px; object-fit: contain;">
            </div>
            
            <h2 style="color: #15803d; text-align: center; font-size: 24px; margin-bottom: 10px;">Novos Equipamentos Cadastrados! 🚀</h2>
            <p style="font-size: 16px; line-height: 1.6; text-align: center; color: #4b5563;">Olá, parceiro!</p>
            
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 20px; border-radius: 10px; margin: 25px 0;">
              <p style="font-size: 16px; line-height: 1.6; color: #166534; font-weight: bold; margin-top: 0; margin-bottom: 5px;">Novidades no catálogo:</p>
              <p style="font-size: 18px; line-height: 1.6; color: #15803d; font-weight: 800; background: #ffffff; padding: 10px 15px; border-radius: 6px; border: 1px solid #dcfce7; display: inline-block; margin: 5px 0 15px 0; border-left: 4px solid #22c55e;">
                ${announcementEquipment}
              </p>
              
              <p style="margin: 0; font-size: 15px; line-height: 1.6; color: #1e3a1e;">
                ${announcementMessage}
              </p>
            </div>

            <p style="font-size: 15px; line-height: 1.6; text-align: center; color: #4b5563;">Os novos produtos já estão disponíveis no sistema com todas as suas especificações técnicas, garras, pesos, vazões, pressões, fotos de alta qualidade e links de fichas técnicas para download rápido.</p>

            <p style="font-size: 15px; line-height: 1.6; text-align: center; font-weight: bold; margin-top: 25px; color: #1f2937;">Aproveite agora para prospectar seus clientes e enviar orçamentos personalizados diretamente do aplicativo!</p>
            
            <p style="text-align: center; margin: 30px 0;">
              <a href="${announcementLink}" style="display: inline-block; background: #22c55e; color: #ffffff; padding: 14px 35px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; box-shadow: 0 4px 6px rgba(34, 197, 94, 0.2);">Acessar Catálogo Agora</a>
            </p>
            
            <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
            
            <p style="font-size: 12px; color: #999; text-align: center; line-height: 1.5;">
              <strong>Roder Brasil</strong> - Tecnologia em Equipamentos Florestais e Agrícolas<br>
              Este é um comunicado oficial de anúncio de produto enviado para toda a equipe comercial.
            </p>
          </div>
        `;

        try {
          await sendEmail({
            to: email,
            subject,
            html: htmlText,
            fromName: 'Roder Brasil'
          });
          successCount++;
        } catch (err) {
          console.error(`Falha ao enviar e-mail para ${email}:`, err);
        }
        
        // Small delay to prevent SMTP flooding
        await new Promise(resolve => setTimeout(resolve, 200));
      }

      await AuditService.log(AuditAction.SYNC_PWA, `Disparou comunicado do produto: ${announcementEquipment} para ${successCount} vendedores.`);
      toast.success(`Comunicado enviado com sucesso para ${successCount} vendedores!`);
      setIsAnnouncementOpen(false);
      setAnnouncementEquipment('');
    } catch (error: any) {
      console.error('Error sending announcement:', error);
      toast.error('Erro ao enviar comunicado: ' + (error.message || 'Erro desconhecido'));
    } finally {
      setAnnouncementSending(false);
    }
  };

  const [viewingGallery, setViewingGallery] = useState<Product | null>(null);
  // Link curto de cada modelo (roderindica.com/o/XXXXX), buscado assim que a lista de
  // modelos abre: o botão do WhatsApp precisa abrir na hora do toque, senão o celular
  // bloqueia a janela.
  const [linksCurtos, setLinksCurtos] = useState<Record<string, string>>({});
  const [usuarioPronto, setUsuarioPronto] = useState(!!auth.currentUser);
  useEffect(() => auth.onAuthStateChanged(u => setUsuarioPronto(!!u)), []);
  // Modelo cujo link curto está sendo criado agora (o botão mostra "Criando link...")
  const [criandoLinkDe, setCriandoLinkDe] = useState<string | null>(null);
  const linksCurtosRef = useRef<Record<string, string>>({});
  // trocou de "ver como" (ou saiu dele): os links guardados eram de outra pessoa, nascem de novo
  useEffect(() => { linksCurtosRef.current = {}; setLinksCurtos({}); }, [isImpersonating, profile?.uid]);
  const obterLinkCurto = async (pid: string, mid: string): Promise<string | null> => {
    const chave = `${pid}:${mid}`;
    if (linksCurtosRef.current[chave]) return linksCurtosRef.current[chave];
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return null;
      const r = await fetch(`${getApiBaseUrl()}/api/link-curto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        // modo olho: o link nasce no nome do parceiro que está sendo visto (o servidor só aceita de admin ou gerência)
        body: JSON.stringify({ pid, mid, uid: isImpersonating ? profile?.uid : undefined }),
      });
      if (!r.ok) return null;
      const j = await r.json();
      if (!j.codigo) return null;
      linksCurtosRef.current[chave] = j.codigo;
      setLinksCurtos(prev => ({ ...prev, [chave]: j.codigo }));
      return j.codigo;
    } catch { return null; }
  };
  // Foto de cada modelo já pronta como arquivo, para o botão WhatsApp mandar FOTO + texto.
  // A prévia do link pelo WhatsApp não aparecia (testado em 18/10 com vários equipamentos):
  // mandando a foto junto, ela chega sempre.
  useEffect(() => {
    const prod = viewingGallery || selectedProductModels;
    if (!prod?.id || !prod.models?.length || !usuarioPronto) return;
    let cancelado = false;
    (async () => {
      for (const m of prod.models!) {
        if (cancelado) return;
        await obterLinkCurto(prod.id, m.id);
      }
      for (const m of prod.models!) {
        if (cancelado) return;
        await prepararFotoEnvio(prod, m);
      }
    })();
    return () => { cancelado = true; };
  }, [viewingGallery?.id, selectedProductModels?.id, usuarioPronto]);

  // Lista de modelos aberta (inclusive enquanto uma ficha está por cima dela)
  const galeriaAberta = !!(viewingGallery || suspendedViewingGallery);
  // "Voltar" do app ou do celular fecha a lista de modelos e volta ao catálogo,
  // em vez de sair para o dashboard
  useVoltarFecha(galeriaAberta, () => {
    setViewingGallery(null);
    setSuspendedViewingGallery(null);
  });
  // A lista abria na altura em que o catálogo estava rolado (meio, fim...).
  // Agora abre sempre no primeiro modelo, e ao voltar o catálogo volta onde estava.
  const posicaoCatalogoRef = useRef(0);
  const galeriaJaAbriuRef = useRef(false);
  useEffect(() => {
    // na primeira montagem não mexe: deixa o navegador devolver a rolagem de quando a pessoa saiu
    if (!galeriaAberta && !galeriaJaAbriuRef.current) return;
    galeriaJaAbriuRef.current = true;
    if (galeriaAberta) {
      posicaoCatalogoRef.current = window.scrollY;
      window.scrollTo({ top: 0, behavior: 'auto' });
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));
    } else {
      const y = posicaoCatalogoRef.current;
      requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'auto' }));
    }
  }, [galeriaAberta]);

  // Janela de modelos (computador) também fecha no "voltar"
  useVoltarFecha(!!(selectedProductModels || suspendedProductModels), () => { setSelectedProductModels(null); setSuspendedProductModels(null); });

  // Catalog Image Lightbox States
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [lightboxTitle, setLightboxTitle] = useState<string>('');

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: '',
    image_url: '',
    video_url: '',
    pdf_url: '',
    image_zoom: 1,
    show_banner: false,
    is_banner: false,
    banner_message: '',
    parts_manual_url: '',
    is_blocked: false,
    models: [] as any[]
  });

  useEffect(() => {
    if (selectedProductModels) {
      const modelExistsInCurrent = selectedProductModels.models?.some(m => m.id === selectedModel?.id);
      if (!modelExistsInCurrent) {
        if (selectedProductModels.models && selectedProductModels.models.length > 0) {
          setSelectedModel(selectedProductModels.models[0]);
        } else {
          setSelectedModel(null);
        }
      }
    } else {
      setSelectedModel(null);
    }
  }, [selectedProductModels]);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('created_at', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const dadosBrutos = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      // Destocador DTH 240B: o card já aparece com os valores da ficha, mesmo antes da correção do banco
      const data = dadosBrutos.map(comDestocadorDthCorrigido);
      
      // Auto-seed if empty
      if (data.length === 0) {
        seedInitialProducts();
      }

      // Seamlessly add or unblock Cabeçote Multifuncional for the owner if missing
      const cabecote = data.find(p => p.name === 'Cabeçote Multifuncional');
      const garraTracadora = data.find(p => p.name === 'Garra Traçadora');
      const miniSkidder = data.find(p => p.name === 'Mini Skidder');

      if (user?.email === 'roderbrasil@gmail.com' || user?.email === 'roderindica@gmail.com') {
        corrigirFaixaCmf500UmaVez(data, db);
        corrigirFaixaCmf800UmaVez(data, db);
        corrigirEspecificacoesGtUmaVez(data, db);
        trazerFichaGt400ParaOAppUmaVez(data, db);
        trazerFichasGt280e360ParaOAppUmaVez(data, db);
        fichaPorModeloGcrUmaVez(data, db);
        fichaCmf600UmaVez(data, db);
        fichasGarraFlorestalUmaVez(data, db);
        aberturaR1000UmaVez(data, db);
        fichaMiniSkidderUmaVez(data, db);
        fichaHighTipUmaVez(data, db);
        fotoMaquinaHighTipUmaVez(data, db);
        codigoGsrUmaVez(data, db);
        rotatorPressaoFluxoGcrUmaVez(data, db);
        // Ficha ou vídeo salvo como link do Google Drive pede login e não abre para parceiro nem cliente.
        // Só avisa a diretoria (uma vez por abertura), dizendo quais equipamentos precisam de arquivo no app.
        const comDrive: string[] = [];
        data.forEach(p => {
          const temDrive = (u?: string) => /drive\.google\.com|docs\.google\.com/i.test(u || '');
          if (temDrive(p.pdf_url)) comDrive.push(`${p.name} (ficha)`);
          (p.models || []).forEach((m: any) => { if (temDrive(m.pdf_url)) comDrive.push(`${m.name} (ficha)`); });
        });
        if (comDrive.length) {
          console.warn('[Fichas] Link do Google Drive no cadastro:', comDrive);
          if (!sessionStorage.getItem('aviso_fichas_drive')) {
            sessionStorage.setItem('aviso_fichas_drive', '1');
            toast.warning(`Ficha com link do Google Drive (não abre para parceiro): ${comDrive.slice(0, 6).join(', ')}${comDrive.length > 6 ? ` e mais ${comDrive.length - 6}` : ''}.`, { duration: 12000 });
          }
        }
        corrigirDestocadorDthUmaVez(dadosBrutos, db);
        const fellerTesoura = data.find(p => p.name === 'Feller Tesoura');
        if (!fellerTesoura && data.length > 0) {
          addFellerTesoura();
        } else if (fellerTesoura?.is_blocked) {
          updateDoc(doc(db, 'products', fellerTesoura.id), { is_blocked: false });
        }

        if (!cabecote && data.length > 0) {
          addCabecoteMultifuncional();
        } else if (cabecote?.is_blocked) {
          updateDoc(doc(db, 'products', cabecote.id), { is_blocked: false });
        }

        const garraFrontal = data.find(p => p.name?.toLowerCase() === 'garra frontal');
        if (!garraFrontal && data.length > 0) {
          addGarraFrontal();
        }

        const garraEstufagem = data.find(p => p.name === 'Garra para Estufagem');
        if (!garraEstufagem && data.length > 0) {
          addGarraEstufagem();
        }

        // 25/10/2026 (Jeferson): AF-360, AF-400, AF-600 e AF-800 estavam com foto de carregador frontal.
        // Tira as fotos desses quatro modelos UMA vez (a marca no produto evita apagar as certas que
        // forem enviadas depois). Os AFG não mexem.
        if (garraEstufagem && !(garraEstufagem as any).fotos_af_limpas_2026_10_25) {
          const IDS_AF = ['af-360', 'af-400', 'af-600', 'af-800'];
          const modelosLimpos = (garraEstufagem.models || []).map((m: any) =>
            IDS_AF.includes(String(m?.id || '').toLowerCase()) ? { ...m, images: [], image_url: '' } : m);
          updateDoc(doc(db, 'products', garraEstufagem.id), { models: modelosLimpos, fotos_af_limpas_2026_10_25: true })
            .catch(err => console.warn('Não consegui limpar as fotos dos AF:', err));
        }

        const carregador = data.find(p => p.name?.toLowerCase() === 'carregador frontal');
        if (!carregador && data.length > 0) {
          addCarregadorFrontal();
        }

        if (!garraTracadora && data.length > 0) {
          addGarraTracadora();
        } else if (garraTracadora?.is_blocked) {
          updateDoc(doc(db, 'products', garraTracadora.id), { is_blocked: false });
        }

        if (!miniSkidder && data.length > 0) {
          addMiniSkidder();
        } else if (miniSkidder?.is_blocked) {
          updateDoc(doc(db, 'products', miniSkidder.id), { is_blocked: false });
        }

        // FAE RCU: um tipo principal com os 4 modelos (cria uma vez e esconde os cadastros antigos)
        if ((isAdmin || isManager) && data.length > 0 && !data.some(p => p.name === 'FAE RCU Triturador Rádio Controle')) {
          addFaeRcu(data);
        }

        // FAE RCU: vídeo de cada modelo (21/11/2026, Jeferson). RCU 55, 75 e 120 são os vídeos que a própria Roder
        // publicou no site; o RCU 45 não tem vídeo da Roder, então usa o oficial da FAE. Preenche só modelo SEM
        // vídeo, nunca troca um que alguém já pôs (a biblioteca de vídeos e a edição do modelo mandam).
        // Exceção (22/11/2026): o RCU 45 agora tem o vídeo próprio da Roder, em português, narrado pelo Jeferson
        // (arquivo em /videos/rcu45-pt.mp4). Ele substitui SÓ o vídeo oficial em inglês da FAE que o preenchimento
        // anterior gravou; um vídeo diferente posto por alguém continua mandando.
        if (isAdmin || isManager) {
          const rcu = data.find(p => p.name === 'FAE RCU Triturador Rádio Controle');
          const videosRcu: Record<string, string> = {
            'RCU 45': 'https://roderindica.com/videos/rcu45-pt.mp4',
            'RCU 55': 'https://youtu.be/Obat68xNVk8',
            'RCU 75': 'https://youtu.be/XNj-GcYbRYE',
            'RCU 120': 'https://youtu.be/dSFAiHNWG1o',
          };
          const videoAntigoFae = (m: any) => String(m.video_url || '').includes('Dfj8mEeNZik');
          const faltam = (rcu?.models || []).some((m: any) => videosRcu[String(m.name || '').trim().toUpperCase()] && (!m.video_url || videoAntigoFae(m)));
          if (rcu && faltam && !videosRcuEmAndamento.has(rcu.id)) {
            videosRcuEmAndamento.add(rcu.id);
            const novos = (rcu.models || []).map((m: any) => {
              const v = videosRcu[String(m.name || '').trim().toUpperCase()];
              return v && (!m.video_url || videoAntigoFae(m)) ? { ...m, video_url: v } : m;
            });
            updateDoc(doc(db, 'products', rcu.id), { models: novos })
              .catch(err => console.error('Erro ao cadastrar vídeos do RCU:', err))
              .finally(() => videosRcuEmAndamento.delete(rcu.id));
          }
        }

        // Garra Clamshell GCR: cria uma vez (não sobrescreve edições feitas depois)
        if ((isAdmin || isManager) && data.length > 0 && !data.some(p => (p.name || '').toLowerCase().includes('clamshell'))) {
          addGarraClamshell();
        }

        // 29/10/2026 (Jeferson), ajustes do Engate Rápido Hidráulico, cada um UMA vez (a marca no produto evita refazer).
        // Tudo numa só gravação: duas gravações seguidas partindo do mesmo retrato dos modelos se atropelariam.
        // 1) preço fica com o comercial, o consultor não lê, e máquinas do código 0015 confirmadas;
        // 2) foto nova no card principal e nos modelos DHG-06 e DHG-08 (DHG-02 mantém a dela).
        const engateDhg = data.find(p => p.id === 'engate-rapido-hidraulico-dhg');
        if (engateDhg && (isAdmin || isManager)) {
          const faltaAjuste = !(engateDhg as any).ajustes_engate_2026_10_29;
          const faltaFoto = !(engateDhg as any).foto_engate_2026_10_29;
          if (faltaAjuste || faltaFoto) {
            const FOTO = '/catalogo/engate/engate-hidraulico-dhg-06-08.jpg';
            const modelosNovos = (engateDhg.models || []).map((m: any) => {
              let novo = m;
              if (faltaAjuste) {
                const { preco_venda, ...resto } = m?.technical_specs || {};
                if (resto.codigo_roder === '6000.7000.0015') resto.maquina = 'HYUNDAI 210/220, PC210/200, SANY 215, VOLVO 220';
                novo = { ...novo, technical_specs: resto };
              }
              if (faltaFoto && ['DHG-06', 'DHG-08'].includes(String(m?.technical_specs?.modelo_engate || ''))) {
                novo = { ...novo, images: [FOTO] };
              }
              return novo;
            });
            const mudanca: any = { models: modelosNovos };
            if (faltaAjuste) {
              mudanca.ajustes_engate_2026_10_29 = true;
              mudanca.description = String(engateDhg.description || '').replace(/ Existem três tamanhos: DHG-02 \(R\$ [\d.,]+\), DHG-06 \(R\$ [\d.,]+\) e DHG-08 \(R\$ [\d.,]+\)\./, ' Existem três tamanhos: DHG-02, DHG-06 e DHG-08. Preço não é informado pelo consultor: fica com o comercial.');
            }
            if (faltaFoto) {
              mudanca.image_url = FOTO;
              mudanca.foto_engate_2026_10_29 = true;
            }
            updateDoc(doc(db, 'products', engateDhg.id), mudanca)
              .catch(err => console.warn('Não consegui ajustar o engate:', err));
          }
        }

        // 30/11/2026 (Jeferson): o engate 6000.7000.0015 também serve na CASE CX220. UMA vez (a marca no produto evita refazer).
        const engateCx220 = data.find(p => p.id === 'engate-rapido-hidraulico-dhg');
        if (engateCx220 && (isAdmin || isManager) && !(engateCx220 as any).cx220_engate_2026_11_30) {
          const modelosCx = (engateCx220.models || []).map((m: any) => {
            const maq = String(m?.technical_specs?.maquina || '');
            if (m?.technical_specs?.codigo_roder !== '6000.7000.0015' || /CX\s*220/i.test(maq)) return m;
            return { ...m, technical_specs: { ...m.technical_specs, maquina: `${maq}, CASE CX220` } };
          });
          updateDoc(doc(db, 'products', engateCx220.id), { models: modelosCx, cx220_engate_2026_11_30: true })
            .catch(err => console.warn('Não consegui incluir a CASE CX220 no engate:', err));
        }

        // 10/12/2026 (Jeferson): o engate 6000.7000.0013 também serve na XCMG 180. UMA vez (a marca no produto evita refazer).
        const engateXcmg = data.find(p => p.id === 'engate-rapido-hidraulico-dhg');
        if (engateXcmg && (isAdmin || isManager) && !(engateXcmg as any).xcmg180_engate_2026_12_10) {
          const modelosXcmg = (engateXcmg.models || []).map((m: any) => {
            const maq = String(m?.technical_specs?.maquina || '');
            if (m?.technical_specs?.codigo_roder !== '6000.7000.0013' || /XCMG\s*180/i.test(maq)) return m;
            return { ...m, technical_specs: { ...m.technical_specs, maquina: `${maq}, XCMG 180` } };
          });
          updateDoc(doc(db, 'products', engateXcmg.id), { models: modelosXcmg, xcmg180_engate_2026_12_10: true })
            .catch(err => console.warn('Não consegui incluir a XCMG 180 no engate:', err));
        }

        // 10/12/2026 (Jeferson): ficha específica do engate 6000.7000.0014 (DHG-08, CAT 320D/GC/NG). UMA vez (a marca no produto
        // evita refazer). Liga a ficha só a esse modelo; os demais seguem com a ficha de todos os modelos.
        const engateDhg08 = data.find(p => p.id === 'engate-rapido-hidraulico-dhg');
        if (engateDhg08 && (isAdmin || isManager) && !(engateDhg08 as any).ficha_dhg08_cat320_2026_12_10) {
          const modelosDhg08 = (engateDhg08.models || []).map((m: any) => {
            if (m?.technical_specs?.codigo_roder !== '6000.7000.0014') return m;
            return { ...m, pdf_url: FICHA_ENGATE_DHG08_CAT320 };
          });
          updateDoc(doc(db, 'products', engateDhg08.id), { models: modelosDhg08, ficha_dhg08_cat320_2026_12_10: true })
            .catch(err => console.warn('Não consegui ligar a ficha do engate DHG-08 CAT 320:', err));
        }

        // 11/12/2026 (Jeferson): ficha específica do engate 6000.7000.0013 (DHG-08, XCMG 180 e 225) e nome com as duas máquinas.
        // UMA vez (a marca no produto evita refazer). O cliente abria a ficha geral e o nome dizia só XCMG 225.
        const engateXcmgFicha = data.find(p => p.id === 'engate-rapido-hidraulico-dhg');
        if (engateXcmgFicha && (isAdmin || isManager) && !(engateXcmgFicha as any).ficha_dhg08_xcmg_2026_12_11) {
          const modelosXcmgFicha = (engateXcmgFicha.models || []).map((m: any) => {
            if (m?.technical_specs?.codigo_roder !== '6000.7000.0013') return m;
            return { ...m, name: NOME_ENGATE_XCMG, pdf_url: FICHA_ENGATE_DHG08_XCMG };
          });
          updateDoc(doc(db, 'products', engateXcmgFicha.id), { models: modelosXcmgFicha, ficha_dhg08_xcmg_2026_12_11: true })
            .catch(err => console.warn('Não consegui ligar a ficha do engate XCMG 180/225:', err));
        }

        // 11/12/2026 (Jeferson): ficha individual de TODOS os modelos do engate, pelo código Roder. UMA vez (a marca no produto
        // evita refazer). O card principal segue com a ficha de todos os modelos.
        const engateTodas = data.find(p => p.id === 'engate-rapido-hidraulico-dhg');
        if (engateTodas && (isAdmin || isManager) && !(engateTodas as any).fichas_engate_todas_2026_12_11) {
          const modelosTodas = (engateTodas.models || []).map((m: any) => {
            const cod = String(m?.technical_specs?.codigo_roder || '');
            const ficha = FICHA_ENGATE_POR_CODIGO[cod];
            if (!ficha) return m;
            return { ...m, pdf_url: ficha, ...(NOME_ENGATE_POR_CODIGO[cod] ? { name: NOME_ENGATE_POR_CODIGO[cod] } : {}) };
          });
          updateDoc(doc(db, 'products', engateTodas.id), { models: modelosTodas, fichas_engate_todas_2026_12_11: true })
            .catch(err => console.warn('Não consegui ligar as fichas individuais do engate:', err));
        }

        // Garra Sucateira GSR (400 e 600): cria uma vez, com id fixo (nunca dois cadastros)
        if ((isAdmin || isManager) && data.length > 0 && !data.some(p => p.id === 'garra-sucateira-gsr' || (p.name || '').toLowerCase().includes('sucateira'))) {
          addGarraSucateira();
        }

        // Engate Rápido Hidráulico (escavadeira): cria uma vez
        if ((isAdmin || isManager) && data.length > 0 && !data.some(p => p.id === 'engate-rapido-hidraulico-dhg' || (p.name || '').toLowerCase().trim() === 'engate rápido hidráulico')) {
          addEngateHidraulico();
        }

        // Garra Rachadora GR: cria se não existir; se o card já existir (criado na tela),
        // completa só os modelos GR600/GR800 que faltam, sem apagar o que já foi editado
        if ((isAdmin || isManager) && data.length > 0) {
          const rach = data.filter(p => (p.name || '').toLowerCase().includes('rachadora'));
          const alvo = rach.find(p => (p.name || '').toLowerCase().includes('garra')) || rach[0];
          const nomes = (alvo?.models || []).map((m: any) => String(m.name || '').toUpperCase().replace(/\s/g, ''));
          if (!alvo || !nomes.includes('GR600') || !nomes.includes('GR800')) {
            addGarraRachadora(alvo);
          }
        }

        // Ficha do site: preenche só modelo sem ficha (nunca troca link salvo nem a ficha própria do app)
        if (isAdmin || isManager) {
          for (const p of data) {
            const novos = modelosComFichaDoSite(p as any);
            if (!novos || fichasDoSiteEmAndamento.has(p.id)) continue;
            fichasDoSiteEmAndamento.add(p.id);
            updateDoc(doc(db, 'products', p.id), { models: novos })
              .catch(err => console.error('Erro ao preencher ficha do site:', err))
              .finally(() => fichasDoSiteEmAndamento.delete(p.id));
          }
        }

        const fellerDisco = data.find(p => p.name === 'Feller de Disco');
        if (!fellerDisco && data.length > 0) {
          addFellerDeDisco();
        } else if (fellerDisco?.is_blocked) {
          updateDoc(doc(db, 'products', fellerDisco.id), { is_blocked: false });
        }

        // 04/11/2026 (Jeferson), ficha nova do Feller de Disco CFD 40 no lugar da antiga (criada pelo Google AI Studio):
        // vale para o produto que já existe, UMA vez (a marca no produto evita refazer e preserva edições posteriores).
        // Mantém fotos e valor dos modelos; troca só ficha, descrição e dados técnicos.
        if (fellerDisco && (isAdmin || isManager) && !(fellerDisco as any).ficha_cfd40_2026_11_04) {
          const FICHA_CFD40 = '/catalogo/feller-disco/Ficha_Feller_Disco_CFD40.pdf';
          const modelosCfd = (fellerDisco.models || []).map((m: any) => {
            const ehCfd40 = String(m?.id || '') === 'cfd-40' || /^cfd\s*40$/i.test(String(m?.name || '').trim());
            if (!ehCfd40) return m;
            return {
              ...m,
              pdf_url: FICHA_CFD40,
              technical_specs: {
                ...(m.technical_specs || {}),
                codigo_roder: '1000.1404.0000',
                diametro_corte: '420',
                peso: '1850',
                acumulador: 'SIM',
                dentes_disco: '18 dentes',
                disco: '1230',
                dimensoes: '1.700 x 1.967 x 1.630 mm',
                maquina_base: '20 a 35 Ton.',
                pressao: '280',
                vazao: '250 a 350',
                preparacao_hidraulica: 'Técnicos Roder, bloco hidráulico exclusivo',
              },
            };
          });
          updateDoc(doc(db, 'products', fellerDisco.id), {
            pdf_url: FICHA_CFD40,
            description: 'O Feller de Disco Roder CFD 40 corta e acumula árvores em florestas plantadas, tanto em eucalipto de primeiro ciclo quanto em áreas de rebrota, com tocos de até 42 cm de diâmetro. Disco de 1.230 mm com 18 dentes de metal duro, estrutura em aço Strenx 700 e base em Hardox. A escavadeira precisa de preparação hidráulica específica, feita pelos técnicos Roder com bloco hidráulico exclusivo.',
            models: modelosCfd,
            ficha_cfd40_2026_11_04: true,
          }).catch(err => console.warn('Não consegui atualizar a ficha do Feller de Disco:', err));
        }

        // 10/12/2026 (Jeferson), ficha nova do Feller Tesoura CFTA 60 (cód. 1000.1273.0000): vale UMA vez no produto
        // que já existe. Liga a ficha só ao modelo CFTA 60 (os outros seguem com a ficha padrão) e acerta o peso
        // para o do desenho, 2.480 kg. Não mexe em fotos, valor nem nos demais dados do modelo.
        if (fellerTesoura && (isAdmin || isManager) && !(fellerTesoura as any).ficha_cfta60_2026_12_10) {
          const modelosCfta = (fellerTesoura.models || []).map((m: any) => {
            const ehCfta60 = String(m?.id || '') === 'cfta-60' || /^cfta\s*-?\s*60$/i.test(String(m?.name || '').trim());
            if (!ehCfta60) return m;
            return {
              ...m,
              pdf_url: FICHA_CFTA60,
              technical_specs: { ...(m.technical_specs || {}), codigo_roder: '1000.1273.0000', peso: '2480 kg' },
            };
          });
          updateDoc(doc(db, 'products', fellerTesoura.id), {
            models: modelosCfta,
            ficha_cfta60_2026_12_10: true,
          }).catch(err => console.warn('Não consegui atualizar a ficha do Feller Tesoura CFTA 60:', err));
        }

        // 10/12/2026 (Jeferson): pressão de trabalho do CFTA 60 é de 220 a 300 bar; o diâmetro máximo de corte
        // (600 mm) só é atingido com 300 bar. Vale UMA vez, só no modelo CFTA 60, e só troca a pressão.
        if (fellerTesoura && (isAdmin || isManager) && !(fellerTesoura as any).cfta60_pressao_300_2026_12_10) {
          const modelosPressao = (fellerTesoura.models || []).map((m: any) => {
            const ehCfta60 = String(m?.id || '') === 'cfta-60' || /^cfta\s*-?\s*60$/i.test(String(m?.name || '').trim());
            if (!ehCfta60) return m;
            return { ...m, technical_specs: { ...(m.technical_specs || {}), pressao: '220-300 bar' } };
          });
          updateDoc(doc(db, 'products', fellerTesoura.id), {
            models: modelosPressao,
            cfta60_pressao_300_2026_12_10: true,
          }).catch(err => console.warn('Não consegui atualizar a pressão do CFTA 60:', err));
        }

        const destocadorBroca = data.find(p => p.name === 'Destocador Tipo Broca');
        if (!destocadorBroca && data.length > 0) {
          addDestocadorBroca();
        } else if (destocadorBroca) {
          if (destocadorBroca.is_blocked || destocadorBroca.pdf_url !== 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Destocador-Roder.pdf') {
            updateDoc(doc(db, 'products', destocadorBroca.id), { 
              is_blocked: false,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Destocador-Roder.pdf' 
            });
          }
        }

        const desbastadorFae = data.find(p => p.name === 'Desbastador Florestal FAE para Escavadeiras e Retroescavadeira');
        if (!desbastadorFae && data.length > 0) {
          addDesbastadorFlorestalFAE();
        } else if (desbastadorFae?.is_blocked) {
          updateDoc(doc(db, 'products', desbastadorFae.id), { is_blocked: false });
        }

        const trituradorLoaderFae = data.find(p => p.name === 'Triturador / Desbastador FAE p/ Pá Carregadeira');
        if (!trituradorLoaderFae && data.length > 0) {
          addTrituradorFAELoader();
        } else if (trituradorLoaderFae?.is_blocked) {
          updateDoc(doc(db, 'products', trituradorLoaderFae.id), { is_blocked: false });
        } else if (trituradorLoaderFae && (trituradorLoaderFae as any).ficha_versao !== "2026-12-19" && (isAdmin || isManager)) {
          // Cadastro antigo (sem o DML e sem as fichas novas): atualiza uma vez, por quem pode gravar
          addTrituradorFAELoader();
        }

        const fresaSsh = data.find(p => p.name === 'FRESA FAE SSH');
        if (!fresaSsh && data.length > 0) {
          addFresaFAESSH();
        } else if (fresaSsh?.is_blocked) {
          updateDoc(doc(db, 'products', fresaSsh.id), { is_blocked: false });
        }
      }
      
      // Sort by sort_order if available, otherwise by created_at
      const sortedData = data.sort((a, b) => {
        if (a.sort_order !== undefined && b.sort_order !== undefined) {
          return a.sort_order - b.sort_order;
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      setProducts(sortedData);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (location.state && (location.state as any).openProductId && products.length > 0) {
      const productId = (location.state as any).openProductId;
      const foundProduct = products.find(p => p.id === productId);
      if (foundProduct) {
        setViewingGallery(foundProduct);
        // Clean up state so it doesn't open again on page refresh
        navigate(location.pathname, { replace: true, state: null });
      }
    }
  }, [location.state, products]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const oldIndex = products.findIndex((p) => p.id === active.id);
      const newIndex = products.findIndex((p) => p.id === over.id);
      
      const newOrder = arrayMove(products, oldIndex, newIndex) as Product[];
      setProducts(newOrder);

      if (!isAdmin && !isManager) return;

      try {
        const batch = newOrder.map((p: Product, index: number) => {
          return updateDoc(doc(db, 'products', p.id), {
            sort_order: index
          });
        });
        await Promise.all(batch);
      } catch (error) {
        console.error('Error saving order:', error);
        toast.error('Erro ao salvar nova ordem');
      }
    }
  };

  // FAE RCU, transportadores radiocontrolados sobre esteiras (13/11/2026, Jeferson): UM tipo principal com os 4 modelos
  // dentro, no lugar dos dois cadastros separados e errados. Cria uma vez; os cadastros antigos de RCU são
  // ESCONDIDOS (olhinho do card), nunca apagados, para dar para voltar atrás.
  // Dados das fichas oficiais (manuais do operador e de peças, catálogo FAE 11/2026). O consumo por hora não é
  // divulgado pela FAE, então não entra: nada de número inventado.
  const addFaeRcu = async (todos: any[]) => {
    try {
      const NOME = 'FAE RCU Triturador Rádio Controle';
      const q = query(collection(db, 'products'), where('name', '==', NOME));
      const snap = await getDocs(q);
      if (!snap.empty) return;
      const ficha = '/fichas-rcu/Ficha_FAE_RCU_Comparativo.pdf';
      const modelo = (n: 45 | 55 | 75 | 120, specs: Record<string, string>) => ({
        id: `rcu-${n}`, name: `RCU ${n}`, base_value: 0,
        images: [`/fichas-rcu/rcu${n}.webp`], image_url: `/fichas-rcu/rcu${n}.webp`,
        pdf_url: `/fichas-rcu/Ficha_FAE_RCU${n}.pdf`,
        technical_specs: specs,
      });
      await addDoc(collection(db, 'products'), {
        name: NOME,
        description: 'Transportador radiocontrolado sobre esteiras FAE RCU, para triturador florestal e outros implementos FAE em terrenos de difícil acesso e declives de até 55° em todas as direções, com o operador fora da área de risco. Quatro modelos: RCU 45, RCU 55, RCU 75 e RCU 120. Todos a diesel, Tier 4 Final / Stage V, com esteira de borracha e rádio controle. Só o RCU 120 usa Arla 32.',
        category: 'Triturador Florestal',
        image_url: '/fichas-rcu/rcu75.webp',
        pdf_url: ficha,
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          modelo(45, { motor: 'Yanmar 3TNV86CT, 44 hp, diesel turbo (DOC/DPF), sem Arla', peso_operacional: '1.320 kg', largura: '1.300 mm', capacidade_carga: 'Implemento de até 450 kg', vazao: '62 l/min', pressao: '290 bar', combustivel: 'Diesel, tanque de 31 l', arla: 'Não usa', implementos: 'BL0/RCU45-125 (facas, até 100 mm) e PML/RCU45-130 (martelos)' }),
          modelo(55, { motor: 'Kohler KDI 1903 TCR, 56 hp, diesel common rail, sem Arla', peso_operacional: '2.220 kg', largura: '1.450 a 1.750 mm (bitola variável)', capacidade_carga: 'Implemento de até 600 kg', vazao: '75 l/min', pressao: '290 bar', combustivel: 'Diesel, tanque de 42 l', arla: 'Não usa', implementos: 'BL1/RCU55-125 (facas), PML/RCU55-150 (martelos) e SCL/RCU (destocador)' }),
          modelo(75, { motor: 'Kohler KDI 2504 TCR, 74 hp, diesel common rail, sem Arla', peso_operacional: '3.380 kg', largura: '1.700 a 2.100 mm (bitola variável)', capacidade_carga: 'Implemento de até 950 kg', vazao: '105 l/min', pressao: '320 bar', combustivel: 'Diesel, tanque de 63,5 l', arla: 'Não usa', implementos: 'BL2/RCU75-150 (facas, Limitador de Mordida), PMM/RCU75-175 (martelos) e SCL/RCU75 (destocador até 400 mm)' }),
          modelo(120, { motor: 'Kohler KDI 3404 TCR, 120 hp, diesel DOC/DPF/SCR', peso_operacional: '3.850 kg', largura: '1.750 a 2.150 mm (bitola variável)', capacidade_carga: 'Implemento de até 1.350 kg', vazao: '105 l/min', pressao: '355 bar', combustivel: 'Diesel, tanque de 75 l', arla: 'Usa Arla 32 (DEF), tanque de 16 l', implementos: 'UML/SONIC/RCU120-150 (facas, até 200 mm), PMM/SSL-175 (martelos), SCL/SSL (destocador até 400 mm) e STC/SSL (triturador de pedras)' }),
        ],
      });
      // Esconde (não apaga) os cadastros antigos de RCU, que ficaram errados e separados
      const antigos = todos.filter(p => p?.id && p.name !== NOME && /\brcu\b|\brcu[-_ ]?\d/i.test(String(p.name || '')) && !p.is_blocked);
      await Promise.all(antigos.map(p => updateDoc(doc(db, 'products', p.id), { is_blocked: true })));
      toast.success('FAE RCU criado com os 4 modelos.' + (antigos.length ? ` ${antigos.length} cadastro(s) antigo(s) de RCU foram escondidos.` : ''));
    } catch (err) {
      console.error('Error adding FAE RCU:', err);
    }
  };

  const addGarraClamshell = async () => {
    try {
      const q = query(collection(db, 'products'), where('name', '==', 'Garra Clamshell GCR'));
      const snap = await getDocs(q);
      if (!snap.empty) return;
      const img = '/catalogo/gcr/gcr-produto.jpg';
      const imgOp = '/catalogo/gcr/gcr-operacao.jpg';
      const ficha = '/catalogo/gcr/Ficha_Garra_Clamshell_GCR.pdf';
      // Vídeo hospedado no próprio Roder Indica: abre para qualquer pessoa pelo link (WhatsApp)
      const video = 'https://roderindica.com/catalogo/gcr/Garra-Clamshell-Roder.mp4';
      const modelo = (id: string, name: string, specs: Record<string, string>) => ({
        id, name, base_value: 0, images: [img, imgOp], pdf_url: `/catalogo/gcr/Ficha_Garra_Clamshell_${name}.pdf`, video_url: video, technical_specs: specs
      });
      await addDoc(collection(db, 'products'), {
        name: 'Garra Clamshell GCR',
        description: 'A linha de Garras Clamshell Roder (GCR) foi desenvolvida para movimentar cavaco de madeira, areia, brita, terra e outros materiais a granel. Fabricada em aço Strenx®, com pinos em aço SAE 4140 com tratamento térmico, oferece alta capacidade de carga, durabilidade e baixo custo operacional. Modelos GCR1000 (1,0 m³), GCR1500 (1,5 m³) e GCR2500 (2,5 m³). Indicação por escavadeira: para cavaco de madeira (até 500 kg/m³) GCR1000 em 12 a 16 t, GCR1500 em 14 a 20 t e GCR2500 em 20 a 25 t; para areia (1.600 a 1.900 kg/m³) GCR1000 em 14 a 20 t, GCR1500 em 20 a 25 t e GCR2500 em 30 a 36 t, trabalhando a até 6 m de raio. Confirmar sempre na tabela de capacidade de levantamento da escavadeira.',
        category: 'Movimentação de Materiais',
        image_url: img,
        video_url: video,
        pdf_url: ficha,
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          modelo('gcr-1000', 'GCR1000', { volume: '1,0 m³', peso: '650 kg', abertura_maxima: '2.000 mm', dimensoes: '905 x 1.715 x 1.365 mm (C x L x A)', escavadeira_cavaco: '12 a 16 ton', rotator_compativel: '12 ou 16 ton', pressao_trabalho: '190', fluxo_oleo: '80 a 150 l/min', escavadeira_areia: '14 a 20 ton' }),
          modelo('gcr-1500', 'GCR1500', { volume: '1,5 m³', peso: '1.050 kg', abertura_maxima: '2.000 mm', dimensoes: '1.300 x 1.715 x 1.465 mm (C x L x A)', escavadeira_cavaco: '14 a 20 ton', rotator_compativel: '12 ou 16 ton', pressao_trabalho: '190', fluxo_oleo: '80 a 150 l/min', escavadeira_areia: '20 a 25 ton' }),
          modelo('gcr-2500', 'GCR2500', { volume: '2,5 m³', peso: '1.555 kg', abertura_maxima: '2.000 mm', dimensoes: '2.050 x 1.715 x 1.465 mm (C x L x A)', escavadeira_cavaco: '20 a 25 ton', rotator_compativel: '12 ou 16 ton', pressao_trabalho: '190', fluxo_oleo: '80 a 150 l/min', escavadeira_areia: '30 a 36 ton' }),
        ],
      });
      toast.success('Garra Clamshell GCR adicionada ao catálogo.');
    } catch (err) {
      console.error('Erro ao criar Garra Clamshell GCR:', err);
    }
  };

  // Garra Sucateira GSR (01/12/2026): card principal com a ficha das duas garras e um card por modelo com a ficha própria.
  const addGarraSucateira = async () => {
    if (garraSucateiraEmAndamento) return;
    garraSucateiraEmAndamento = true;
    try {
      const ref = doc(db, 'products', 'garra-sucateira-gsr');
      if ((await getDoc(ref)).exists()) return;
      const f400 = '/catalogo/sucateira/gsr400.png';
      const f600 = '/catalogo/sucateira/gsr600.png';
      const modelo = (id: string, name: string, foto: string, specs: Record<string, string>) => ({
        id, name, base_value: 0, images: [foto], pdf_url: `/catalogo/sucateira/Ficha_Garra_Sucateira_${name.replace(' ', '')}.pdf`, technical_specs: specs
      });
      await setDoc(ref, {
        name: 'Garra Sucateira',
        description: 'A Garra Sucateira Roder (GSR) é projetada para manipular entulhos, restos de obras, sucatas em geral, ferros e papéis, com movimentação eficiente e segura das cargas. As pinças garantem mais produtividade e vida útil. Acopla em escavadeiras, guindastes ou gruas. Dois modelos: GSR 400 (400 litros, guindaste ou escavadeira até 14 t, rotator de 6 a 12 t) e GSR 600 (600 litros, escavadeira até 22 t, rotator IR10). Quatro unhas, em aço Domex 700 com ponta em Hardox 450. Dados indicativos: confirmar sempre na tabela de capacidade de levantamento da escavadeira.',
        category: 'Movimentação de Materiais',
        image_url: f600,
        images: [f600, f400],
        video_url: '',
        pdf_url: '/catalogo/sucateira/Ficha_Garra_Sucateira_GSR.pdf',
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          modelo('gsr-400', 'GSR 400', f400, { codigo_roder: '1000.2083.0000 (sem rotator)', capacidade: '400 litros', peso: '580 kg', carga_maxima: '4.000 kg', numero_unhas: '4', pressao_trabalho: '190 bar', rotator_compativel: '6 a 12 ton', maquina_base: 'Guindaste ou escavadeira até 14 ton', materiais: 'Domex 700, ponta Hardox 450' }),
          modelo('gsr-600', 'GSR 600', f600, { codigo_roder: '1000.2082.0000 (sem rotator)', capacidade: '600 litros', peso: '1.000 kg', carga_maxima: '6.000 kg', numero_unhas: '4', pressao_trabalho: '220 bar', rotator_compativel: 'IR10', maquina_base: 'Escavadeira até 22 ton', materiais: 'Domex 700, ponta Hardox 450' }),
        ],
      });
      toast.success('Garra Sucateira adicionada ao catálogo.');
    } catch (err) {
      console.error('Erro ao criar Garra Sucateira:', err);
    } finally {
      garraSucateiraEmAndamento = false;
    }
  };

  // Engate Rápido Hidráulico DHG (escavadeiras e retroescavadeiras de 13 a 22 t). Criado uma vez; não sobrescreve edições.
  const addEngateHidraulico = async () => {
    if (engateHidraulicoEmAndamento) return;
    engateHidraulicoEmAndamento = true;
    try {
      // id fixo: duas sessões abrindo ao mesmo tempo gravam o MESMO documento (nunca dois cadastros)
      const ref = doc(db, 'products', 'engate-rapido-hidraulico-dhg');
      if ((await getDoc(ref)).exists()) return;
      const img = '/catalogo/engate/engate-hidraulico-produto.jpg';
      // 29/10/2026 (Jeferson): foto do card principal e dos modelos DHG-06 e DHG-08
      const imgPrincipal = '/catalogo/engate/engate-hidraulico-dhg-06-08.jpg';
      const ficha = '/catalogo/engate/Ficha_Engate_Rapido_Hidraulico.pdf';
      const brl = (n: number) => 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
      const PRECO: Record<string, number> = { 'DHG-02': 9800, 'DHG-06': 14175, 'DHG-08': 19775 };
      const modelo = (codigo: string, dhg: string, pino: string, maquina: string) => ({
        id: `engate-${codigo.replace(/\./g, '')}`,
        name: codigo === '6000.7000.0013' ? NOME_ENGATE_XCMG : `${dhg} | ${maquina.split(',')[0]}`,
        base_value: PRECO[dhg],
        images: [dhg === 'DHG-02' ? img : imgPrincipal],
        pdf_url: codigo === '6000.7000.0014' ? FICHA_ENGATE_DHG08_CAT320 : codigo === '6000.7000.0013' ? FICHA_ENGATE_DHG08_XCMG : ficha,
        technical_specs: {
          codigo_roder: codigo,
          modelo_engate: dhg,
          maquina,
          pino,
          kit_eletro_hidraulico: 'incluso no valor',
          instalacao: 'por técnicos Roder, valor à parte',
        },
      });
      await setDoc(ref, {
        name: 'Engate Rápido Hidráulico',
        description: 'O Engate Rápido Hidráulico Roder (linha DHG) permite trocar conchas e implementos em segundos, sem o operador sair da cabine. É fabricado sob medida para cada marca e modelo de máquina e atende retroescavadeiras e escavadeiras de 13 a 22 toneladas. Acionamento eletro-hidráulico por botão próprio ao lado do painel, só para engatar e desengatar. O kit monta uma linha hidráulica exclusiva só para o engate: a máquina não precisa ter linha extra de fábrica e, se tiver, ela continua livre para os implementos. KIT ELETRO-HIDRÁULICO INCLUSO NO VALOR DO EQUIPAMENTO: 8 mangueiras hidráulicas, 4 conexões 90°, 3 abraçadeiras de tubo, 2 conexões e adaptadores, 2 conexões em T, 1 válvula solenoide, 1 interruptor de acionamento e 2 tubos de aço. A instalação é feita por técnicos Roder e o valor é à parte. Existem três tamanhos: DHG-02, DHG-06 e DHG-08. Preço não é informado pelo consultor: fica com o comercial. O modelo certo depende da marca e do modelo da máquina e dos pinos dela (cada modelo abaixo traz o código Roder, a máquina e a medida do pino). Para perguntar "qual o engate da máquina X", procure a máquina na lista de modelos. Máquina que não está na lista: engate sob consulta, sob medida pela marca e modelo.',
        category: 'Engates Rápidos',
        image_url: imgPrincipal,
        video_url: '',
        pdf_url: ficha,
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          modelo('6000.7000.0006', 'DHG-02', 'PINO 55/50 x 258/133 x 356 mm', 'CASE 580N'),
          modelo('6000.7000.0007', 'DHG-02', 'PINO 44,5 x 169 x 343 mm', 'JCB 3CX'),
          modelo('6000.7000.0008', 'DHG-02', 'PINO 50/45 x 255/210 x 347 mm', 'CAT 416'),
          modelo('6000.7000.0009', 'DHG-06', 'PINO 65 x 260 x 390 mm', 'HYUNDAI 140/150'),
          modelo('6000.7000.0010', 'DHG-06', 'PINO 60/65 x 255 x 375 mm', 'SANY 135/155'),
          modelo('6000.7000.0011', 'DHG-06', 'PINO 65 x 275 x 380 mm', 'VOLVO 140'),
          modelo('6000.7000.0012', 'DHG-06', 'PINO 65 x 255 x 365 mm', 'XCMG 150'),
          modelo('6000.7000.0013', 'DHG-08', 'PINO 80 x 337 x 475 mm', 'XCMG 225, XCMG 180'),
          modelo('6000.7000.0014', 'DHG-08', 'PINO 80 x 310 x 445 mm', 'CAT 320D/GC/NG'),
          modelo('6000.7000.0015', 'DHG-08', 'PINO 80 x 330 x 460 mm', 'HYUNDAI 210/220, PC210/200, SANY 215, VOLVO 220, CASE CX220'),
          modelo('6000.7000.0016', 'DHG-06', 'PINO 60 x 260 x 375 mm', 'PC130'),
        ],
      });
      toast.success('Engate Rápido Hidráulico adicionado ao catálogo.');
    } catch (err) {
      console.error('Erro ao criar Engate Rápido Hidráulico:', err);
    } finally {
      engateHidraulicoEmAndamento = false;
    }
  };

  const addGarraRachadora = async (existente?: Product) => {
    // o catálogo escuta em tempo real: sem esta trava, dois avisos seguidos gravariam os modelos duas vezes
    if (rachadoraEmAndamento) return;
    rachadoraEmAndamento = true;
    try {
      const img = '/catalogo/gr/gr600-produto.jpg';
      const ficha = '/catalogo/gr/Ficha_Garra_Rachadora_GR600.pdf';
      const descricao = 'A Garra Rachadora Roder (GR) racha toras e movimenta a madeira com o mesmo equipamento, sem precisar de rachador separado. Projeto robusto para alta produtividade, durabilidade e segurança nas operações florestais. Indicação por escavadeira: GR600 para escavadeiras de 12 a 22 toneladas e GR800 para escavadeiras de 20 a 30 toneladas. Modelo GR600: racha toras de até 600 mm de diâmetro, abertura máxima de 762 mm, altura com a garra aberta de 1.444 mm, peso de 821 kg sem rotator e 896 kg com rotator, rotator de 16 t e pressão de trabalho de 180 a 240 bar. Modelo GR800 (código 1000.2089.0000): racha toras de grande diâmetro, até 800 mm, abertura de 1.107 mm entre as pontas das unhas, capacidade de carga de 7.000 kg, altura com a garra aberta de 1.574 mm, peso de 900 kg, rotator IR10, pressão de trabalho de 180 a 280 bar, vazão máxima de até 200 l/min para abrir e fechar e hidráulica de 4 linhas (abre, fecha e giro).';
      const modelos: any[] = [
          {
            id: 'gr-600', name: 'GR600', base_value: 0, images: [img], pdf_url: ficha,
            technical_specs: {
              maquina_base: '12 a 22 Ton.',
              diametro_rachamento: '600 mm',
              abertura_maxima: '762 mm',
              altura_garra_aberta: '1.444 mm',
              peso_sem_rotator: '821 kg',
              peso_com_rotator: '896 kg',
              rotator: '16 t',
              pressao: '180 a 240 bar',
            },
          },
          {
            id: 'gr-800', name: 'GR800', base_value: 0, images: ['/catalogo/gr/gr800-produto.jpg'], pdf_url: '/catalogo/gr/Ficha_Garra_Rachadora_GR800.pdf',
            technical_specs: {
              codigo_roder: '1000.2089.0000',
              maquina_base: '20 a 30 Ton.',
              diametro_max_tora: '800 mm',
              abertura_maxima: '1.107 mm',
              capacidade_carga: '7.000 kg',
              altura_garra_aberta: '1.574 mm',
              peso: '900 kg',
              rotator: 'IR10',
              pressao: '180 a 280 bar',
              vazao: 'Até 200 l/min (abre e fecha)',
              hidraulica: '4 linhas (abre, fecha e giro)',
            },
          },
      ];
      if (existente) {
        const atuais = [...(existente.models || [])];
        const nomes = atuais.map((m: any) => String(m.name || '').toUpperCase().replace(/\s/g, ''));
        const faltam = modelos.filter(m => !nomes.includes(m.name));
        if (!faltam.length) return;
        const update: any = { models: [...atuais, ...faltam] };
        if (!existente.image_url) update.image_url = img;
        if (!existente.pdf_url) update.pdf_url = ficha;
        const d = String(existente.description || '');
        if (!d.includes('GR600')) update.description = d.trim() ? `${d.trim()} ${descricao}` : descricao;
        if (existente.is_blocked) update.is_blocked = false;
        await updateDoc(doc(db, 'products', existente.id), update);
        toast.success(`Garra Rachadora: ${faltam.map(m => m.name).join(' e ')} adicionada(s).`);
        return;
      }
      const q = query(collection(db, 'products'), where('name', '==', 'Garra Rachadora GR'));
      const snap = await getDocs(q);
      if (!snap.empty) return;
      await addDoc(collection(db, 'products'), {
        name: 'Garra Rachadora GR',
        description: descricao,
        category: 'Garras Florestais',
        image_url: img,
        video_url: '',
        pdf_url: ficha,
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: modelos,
      });
      toast.success('Garra Rachadora GR adicionada ao catálogo.');
    } catch (err) {
      console.error('Erro ao criar Garra Rachadora GR:', err);
    } finally {
      rachadoraEmAndamento = false;
    }
  };

  const addFellerDeDisco = async () => {
    try {
      setLoading(true);
      const q = query(collection(db, 'products'), where('name', '==', 'Feller de Disco'));
      const snap = await getDocs(q);
      
      const fellerDiscoData = {
        name: 'Feller de Disco',
        description: 'O Feller de Disco Roder CFD 40 corta e acumula árvores em florestas plantadas, tanto em eucalipto de primeiro ciclo quanto em áreas de rebrota, com tocos de até 42 cm de diâmetro. Disco de 1.230 mm com 18 dentes de metal duro, estrutura em aço Strenx 700 e base em Hardox. A escavadeira precisa de preparação hidráulica específica, feita pelos técnicos Roder com bloco hidráulico exclusivo.',
        category: 'Cabeçote Florestal',
        image_url: 'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-feller-de-disco.jpg.webp',
        video_url: '',
        pdf_url: '/catalogo/feller-disco/Ficha_Feller_Disco_CFD40.pdf',
        is_blocked: false,
        created_at: snap.empty ? new Date().toISOString() : (snap.docs[0].data() as any).created_at,
        models: [
          {
            id: 'cfd-40',
            name: 'CFD 40',
            base_value: 0,
            images: [
              'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-feller-de-disco.jpg.webp'
            ],
            pdf_url: '/catalogo/feller-disco/Ficha_Feller_Disco_CFD40.pdf',
            technical_specs: {
              codigo_roder: '1000.1404.0000',
              diametro_corte: '420',
              peso: '1850',
              acumulador: 'SIM',
              dentes_disco: '18 dentes',
              disco: '1230',
              dimensoes: '1.700 x 1.967 x 1.630 mm',
              maquina_base: '20 a 35 Ton.',
              pressao: '280',
              vazao: '250 a 350',
              preparacao_hidraulica: 'Técnicos Roder, bloco hidráulico exclusivo'
            }
          }
        ]
      };

      if (!snap.empty) {
        await updateDoc(doc(db, 'products', snap.docs[0].id), fellerDiscoData);
      } else {
        await addDoc(collection(db, 'products'), fellerDiscoData);
      }
      
      toast.success('Feller de Disco sincronizado com sucesso!');
    } catch (err) {
      console.error('Error adding Feller de Disco:', err);
    } finally {
      setLoading(false);
    }
  };

  const addDestocadorBroca = async () => {
    try {
      setLoading(true);
      const q = query(collection(db, 'products'), where('name', '==', 'Destocador Tipo Broca'));
      const snap = await getDocs(q);
      
      const destocadorData = {
        name: 'Destocador Tipo Broca',
        description: 'O Destocador tipo Broca Roder é o equipamento patenteado ideal para a eliminação rápida, segura e sustentável de tocos através de perfuração circular com baixíssimo impacto e perturbação do solo. Projetado com alto coeficiente de engenharia de torque e dentes de metal duro intercambiáveis, garante eficiência máxima na preparação de solo e renovação de florestas plantadas.',
        category: 'Acessório Florestal',
        image_url: 'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2025/08/destocador.jpg.webp',
        video_url: 'https://youtu.be/Y7304GPW_p4',
        pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Destocador-Roder.pdf',
        is_blocked: false,
        created_at: snap.empty ? new Date().toISOString() : (snap.docs[0].data() as any).created_at,
        models: [
          {
            id: 'dth-240b',
            name: 'DTH 240B',
            base_value: 0,
            pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Destocador-Roder.pdf',
            images: [
              'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2025/08/destocador.jpg.webp',
              'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-destocador-roder-03.jpg.webp'
            ],
            technical_specs: {
              diametro_corte: '700',
              peso: '750',
              comprimento_total: '1.452 mm',
              profundidade_trabalho: '740 mm',
              maquina_base: '14 a 22 t (escavadeira) | 6 a 10 t (retro/escav. pequena)',
              pressao: '280 a 350 bar (escavadeira) | 190 a 220 bar (retro)',
              vazao: '140 a 220 L/min (escavadeira) | 100 a 150 L/min (retro)'
            }
          }
        ]
      };

      if (!snap.empty) {
        await updateDoc(doc(db, 'products', snap.docs[0].id), destocadorData);
      } else {
        await addDoc(collection(db, 'products'), destocadorData);
      }
      
      toast.success('Destocador Tipo Broca sincronizado com sucesso!');
    } catch (err) {
      console.error('Error adding Destocador Tipo Broca:', err);
    } finally {
      setLoading(false);
    }
  };

  const addFellerTesoura = async () => {
    try {
      setLoading(true);
      const q = query(collection(db, 'products'), where('name', '==', 'Feller Tesoura'));
      const snap = await getDocs(q);
      
      const fellerData = {
        name: 'Feller Tesoura',
        description: 'O Cabeçote Feller Tesoura Roder é a ferramenta ideal para a colheita florestal de biomassa e desbastes. Com alta produtividade e baixo custo de manutenção, este equipamento permite o corte e acúmulo de árvores de forma ágil e segura, sendo compatível com escavadeiras e carregadeiras florestais.',
        category: 'Cabeçote Florestal',
        image_url: 'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2025/08/Feller-Tesoura.jpg.webp',
        video_url: 'https://www.youtube.com/embed/VP0FmUzJYRo',
        pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Feller-Tesoura-Roder.pdf',
        is_blocked: false,
        created_at: snap.empty ? new Date().toISOString() : (snap.docs[0].data() as any).created_at,
        models: [
          {
            id: 'cft-35',
            name: 'CFT 35',
            base_value: 0,
            technical_specs: {
              diametro_max_corte: '300 mm',
              peso: '900 kg',
              n_facas: '2',
              acumulador: 'NÃO',
              carregadeira: '9-12 Ton.',
              escavadeira: '12-16 Ton.',
              pressao: '220-260 bar'
            }
          },
          {
            id: 'cft-50',
            name: 'CFT 50',
            base_value: 0,
            images: [
              'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/06/img-cabecote-feller-tesoura-02.jpg.webp',
              'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/06/img-cabecote-feller-tesoura-01.jpg.webp',
              'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/06/img-cabecote-feller-tesoura-04.jpg.webp'
            ],
            technical_specs: {
              diametro_max_corte: '450 mm',
              peso: '1650 kg',
              n_facas: '1',
              acumulador: 'SIM',
              carregadeira: '12-16 Ton.',
              escavadeira: '16-22 Ton.',
              pressao: '220-260 bar'
            }
          },
          {
            id: 'cft-60',
            name: 'CFT 60',
            base_value: 0,
            technical_specs: {
              diametro_max_corte: '600 mm',
              peso: '1980 kg',
              n_facas: '2',
              acumulador: 'NÃO',
              carregadeira: '-',
              escavadeira: '22-25 Ton.',
              pressao: '220-260 bar'
            }
          },
          {
            id: 'cfta-60',
            name: 'CFTA 60',
            base_value: 0,
            pdf_url: FICHA_CFTA60,
            technical_specs: {
              codigo_roder: '1000.1273.0000',
              diametro_max_corte: '600 mm',
              peso: '2480 kg',
              n_facas: '2',
              acumulador: 'SIM',
              carregadeira: '-',
              escavadeira: '22-25 Ton.',
              pressao: '220-300 bar'
            }
          }
        ]
      };

      if (!snap.empty) {
        await updateDoc(doc(db, 'products', snap.docs[0].id), fellerData);
      } else {
        await addDoc(collection(db, 'products'), fellerData);
      }
      
      toast.success('Feller Tesoura sincronizado com sucesso!');
    } catch (err) {
      console.error('Error adding Feller Tesoura:', err);
    } finally {
      setLoading(false);
    }
  };

  const addGarraTracadora = async () => {
    try {
      setLoading(true);
      const q = query(collection(db, 'products'), where('name', '==', 'Garra Traçadora'));
      const snap = await getDocs(q);
      
      if (!snap.empty) {
        const productDoc = snap.docs[0];
        await updateDoc(doc(db, 'products', productDoc.id), { is_blocked: false });
        return;
      }

      const garra = {
        name: 'Garra Traçadora',
        description: 'A Garra Traçadora Roder é a ferramenta definitiva para o processamento de madeira em pátios ou no campo. Equipada com um sistema de serra hidráulica de alta performance, permite o traçamento preciso de toras simultaneamente ao carregamento, otimizando o tempo de ciclo e eliminando a necessidade de equipamentos adicionais para o corte.',
        category: 'Garras Florestais',
        image_url: 'https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg', // Placeholder image
        video_url: 'https://youtube.com/shorts/Z7-3cheDGSI?si=jh-RMEaw5F_WZcLm',
        pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Tracadora-Roder.pdf',
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          {
            id: 'gt-280',
            name: 'GT 280',
            base_value: 0,
            technical_specs: ESPECIFICACOES_GT.gt280
          },
          {
            id: 'gt-360',
            name: 'GT 360',
            base_value: 0,
            technical_specs: ESPECIFICACOES_GT.gt360
          },
          {
            id: 'gt-400',
            name: 'GT 400',
            base_value: 0,
            images: ['db-file://gt400x_cad_render_file'],
            technical_specs: ESPECIFICACOES_GT.gt400
          },
          {
            id: 'gt-600x',
            name: 'GT 600x',
            base_value: 0,
            technical_specs: ESPECIFICACOES_GT.gt600x
          },
          {
            id: 'gt-800x',
            name: 'GT 800x',
            base_value: 0,
            technical_specs: ESPECIFICACOES_GT.gt800x
          },
          {
            id: 'gt-1000x',
            name: 'GT 1000x',
            base_value: 0,
            technical_specs: ESPECIFICACOES_GT.gt1000x
          }
        ]
      };
      
      await addDoc(collection(db, 'products'), garra);
      toast.success('Garra Traçadora adicionada com sucesso!');
    } catch (err) {
      console.error('Error adding Garra Traçadora:', err);
      toast.error('Erro ao adicionar equipamento');
    } finally {
      setLoading(false);
    }
  };

  const addMiniSkidder = async () => {
    try {
      setLoading(true);
      const q = query(collection(db, 'products'), where('name', '==', 'Mini Skidder'));
      const snap = await getDocs(q);
      
      const skidderData = {
        name: 'Mini Skidder',
        description: 'O Mini Skidder Roder é o equipamento ideal para arraste de madeira em curtas distâncias, oferecendo agilidade e robustez para sua operação florestal. Sua construção simplificada e alto desempenho garantem eficiência no campo.',
        category: 'Equipamento de Arraste',
        image_url: 'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-mini-skidder.jpg.webp',
        video_url: 'https://youtu.be/OE0bsl5FlRw',
        pdf_url: '/catalogo/mini-skidder/Ficha_Mini_Skidder_MSR600_MSR1000.pdf',
        is_blocked: false,
        created_at: snap.empty ? new Date().toISOString() : (snap.docs[0].data() as any).created_at,
        models: [
          {
            id: 'msr-600',
            name: 'MSR 600',
            base_value: 0,
            pdf_url: '/catalogo/mini-skidder/Ficha_Mini_Skidder_MSR600_MSR1000.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Mini-Skidder-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-mini-skidder.jpg.webp'],
            technical_specs: {
              area_da_garra: '0,60 m²',
              potencia_do_trator: '110-160 HP',
              capacidade_de_carga: '1800',
              peso_do_equipamento: '550',
              abertura_maxima: '1280'
            }
          },
          {
            id: 'msr-1000',
            name: 'MSR 1000',
            base_value: 0,
            pdf_url: '/catalogo/mini-skidder/Ficha_Mini_Skidder_MSR600_MSR1000.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Mini-Skidder-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-mini-skidder.jpg.webp'],
            technical_specs: {
              area_da_garra: '1,00 m²',
              potencia_do_trator: '145-200 CV',
              capacidade_de_carga: '3000',
              peso_do_equipamento: '750',
              abertura_maxima: '1500'
            }
          }
        ]
      };

      if (!snap.empty) {
        const productDoc = snap.docs[0];
        await updateDoc(doc(db, 'products', productDoc.id), skidderData);
      } else {
        await addDoc(collection(db, 'products'), skidderData);
      }
      
      toast.success('Mini Skidder atualizado com sucesso!');
    } catch (err) {
      console.error('Error adding Mini Skidder:', err);
      toast.error('Erro ao adicionar equipamento');
    } finally {
      setLoading(false);
    }
  };

  const addCabecoteMultifuncional = async () => {
    try {
      setLoading(true);
      
      // Check if it already exists (even if blocked)
      const q = query(collection(db, 'products'), where('name', '==', 'Cabeçote Multifuncional'));
      const snap = await getDocs(q);
      
      if (!snap.empty) {
        // If it exists, just unblock it
        const productDoc = snap.docs[0];
        await updateDoc(doc(db, 'products', productDoc.id), { is_blocked: false });
        toast.success('Cabeçote Multifuncional reativado com sucesso!');
        return;
      }

      const cabecote = {
        name: 'Cabeçote Multifuncional',
        description: 'O Cabeçote Multifuncional Roder é a solução ideal para colheita florestal, oferecendo versatilidade e alto desempenho em diferentes tipos de madeira e condições de terreno.',
        category: 'Cabeçote Florestal',
        image_url: 'https://roderbrasil.com.br/wp-content/uploads/2021/06/Cabecote-Multifuncional-Roder.jpg',
        video_url: 'https://youtu.be/yK7pnHbW8rE',
        pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Cabecote-Multifuncional-Roder.pdf',
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          {
            id: 'cmf-500',
            name: 'CMF 500',
            base_value: 0,
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/06/Cabecote-Multifuncional-Roder.jpg'],
            technical_specs: {
              diametro_corte: '500',
              sabre: '88 cm',
              corrente: '0,404',
              vazao: '100 a 200',
              pressao: '200 a 220',
              peso_operacional: '8 a 13 Ton.',
              motor: '24 cc'
            }
          },
          {
            id: 'cmf-600',
            name: 'CMF 600',
            base_value: 0,
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/06/Cabecote-Multifuncional-Roder.jpg'],
            pdf_url: '/catalogo/cmf/Ficha_Cabecote_Multifuncional_CMF600.pdf',
            technical_specs: {
              diametro_corte: '600',
              sabre: '45"',
              corrente: '3/4"',
              vazao: '150 a 200',
              pressao: '200 a 240',
              peso_operacional: '13 a 22 Ton.',
              motor: '60 cc'
            }
          },
          {
            id: 'cmf-800',
            name: 'CMF 800',
            base_value: 0,
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/06/Cabecote-Multifuncional-Roder.jpg'],
            technical_specs: {
              diametro_corte: '800',
              sabre: '48"',
              corrente: '3/4"',
              vazao: '200 a 250',
              pressao: '200 a 240',
              peso_operacional: '20 a 35 Ton.',
              motor: '60 cc'
            }
          }
        ]
      };
      
      await addDoc(collection(db, 'products'), cabecote);
      toast.success('Cabeçote Multifuncional adicionado com sucesso!');
    } catch (err) {
      console.error('Error adding Cabeçote:', err);
      toast.error('Erro ao adicionar equipamento');
    } finally {
      setLoading(false);
    }
  };

  const addCarregadorFrontal = async () => {
    try {
      setLoading(true);
      // Search for either version of the name to avoid duplication
      const qOld = query(collection(db, 'products'), where('name', '==', 'Carregador Frontal Roder'));
      const qNew = query(collection(db, 'products'), where('name', '==', 'Carregador frontal'));
      const snapOld = await getDocs(qOld);
      const snapNew = await getDocs(qNew);
      
      const existingDoc = !snapNew.empty ? snapNew.docs[0] : (!snapOld.empty ? snapOld.docs[0] : null);

      const carregadorData = {
        name: 'Carregador frontal',
        description: 'O Carregador Frontal Roder é um equipamento robusto e versátil, projetado para otimizar o carregamento e movimentação de materiais em diversas aplicações. Com construção reforçada e sistemas hidráulicos de alta precisão, oferece durabilidade e eficiência operacional superior.',
        category: 'Carregadores e Garras',
        image_url: 'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-carregador-frontal.jpg.webp',
        video_url: 'https://www.youtube.com/watch?v=nUj95ImEqb0',
        pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Carregador-Frontal-Roder.pdf',
        is_blocked: false,
        created_at: !existingDoc ? new Date().toISOString() : (existingDoc.data() as any).created_at,
        models: [
          {
            id: 'cfr-280',
            name: 'CFR 280',
            base_value: 0,
            technical_specs: {
              trator: '4 a 6 Ton.',
              peso: '800 kg',
              abertura_total: '1465 mm',
              diametro_max_carga: '550 mm',
              comprimento_giro: '2200 mm'
            },
            images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-carregador-frontal.jpg.webp']
          },
          {
            id: 'cfr-400',
            name: 'CFR 400',
            base_value: 0,
            technical_specs: {
              trator: '6 a 8 Ton.',
              peso: '930 kg',
              abertura_total: '1900 mm',
              diametro_max_carga: '760 mm',
              comprimento_giro: '2200 mm'
            },
            images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-carregador-frontal.jpg.webp']
          },
          {
            id: 'crf-600',
            name: 'CRF 600',
            base_value: 0,
            technical_specs: {
              trator: '8 a 10 Ton.',
              peso: '1300 kg',
              abertura_total: '1900 mm',
              diametro_max_carga: '760 mm',
              comprimento_giro: '3000 mm'
            },
            images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-carregador-frontal.jpg.webp']
          },
          {
            id: 'cfr-800',
            name: 'CFR 800',
            base_value: 0,
            technical_specs: {
              trator: '10 a 17 Ton.',
              peso: '1650 kg',
              abertura_total: '2120 mm',
              diametro_max_carga: '840 mm',
              comprimento_giro: '3000 mm'
            },
            images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-carregador-frontal-01.jpg.webp']
          },
          {
            id: 'crf-1000',
            name: 'CRF 1000',
            base_value: 0,
            technical_specs: {
              trator: '14 a 18 Ton.',
              peso: '1880 kg',
              abertura_total: '2670 mm',
              diametro_max_carga: '1040 mm',
              comprimento_giro: '3000 mm'
            },
            images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-carregador-frontal.jpg.webp']
          },
          {
            id: 'crf-1200',
            name: 'CRF 1200',
            base_value: 0,
            technical_specs: {
              trator: '17 a 21 Ton.',
              peso: '2100 kg',
              abertura_total: '3015 mm',
              diametro_max_carga: '1170 mm',
              comprimento_giro: '3000 mm'
            },
            images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-carregador-frontal.jpg.webp']
          },
          {
            id: 'cfr-1500',
            name: 'CFR 1500',
            base_value: 0,
            technical_specs: {
              trator: '17 a 21 Ton.',
              peso: '2386 kg',
              abertura_total: '3430 mm',
              diametro_max_carga: '1340 mm',
              comprimento_giro: '3000 mm'
            },
            images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-carregador-frontal.jpg.webp']
          }
        ]
      };
      
      if (existingDoc) {
        await updateDoc(doc(db, 'products', existingDoc.id), carregadorData);
      } else {
        await addDoc(collection(db, 'products'), carregadorData);
      }
      
      toast.success('Carregador frontal atualizado com sucesso!');
    } catch (err) {
      console.error('Error adding Carregador Frontal:', err);
      toast.error('Erro ao adicionar equipamento');
    } finally {
      setLoading(false);
    }
  };

   const addGarraFrontal = async () => {
     try {
       setLoading(true);
       // Fetch all products to check case-insensitively
       const snapAll = await getDocs(collection(db, 'products'));
       const existingDoc = snapAll.docs.find(d => d.data().name?.toLowerCase() === 'garra frontal');
       
       const garraData = {
         name: 'Garra Frontal',
         description: 'A Garra Frontal Roder é projetada para o carregamento e movimentação de toras com máxima agilidade. Compatível com diversos modelos de pás carregadeiras, oferece alta durabilidade e eficiência operacional em pátios de madeira e indústrias.',
         category: 'Carregadores e Garras',
         image_url: 'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2025/08/Garra-Frontal.jpg.webp',
         video_url: 'https://youtu.be/tlp3Grju-LM',
         pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Frontal-Roder.pdf',
         is_blocked: false,
         created_at: !existingDoc ? new Date().toISOString() : (existingDoc.data() as any).created_at,
         models: [
           {
             id: 'grf-1200',
             name: 'GRF 1200',
             base_value: 0,
             pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Frontal-Roder.pdf',
             images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-garra-frontal-01.jpg.webp'],
             technical_specs: { 
               trator: '8 a 14 Ton.',
               peso: '970',
               area_carga: '1,2 M²',
               medida_a: '1315',
               medida_b: '1476',
               medida_c: '1260'
             }
           },
           {
             id: 'grf-2000',
             name: 'GRF 2000',
             base_value: 0,
             pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Frontal-Roder.pdf',
             images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-garra-frontal-04.jpg.webp'],
             technical_specs: { 
               trator: '12 a 17 Ton.',
               peso: '1200',
               area_carga: '2,0 M²',
               medida_a: '1900',
               medida_b: '2000',
               medida_c: '1260'
             }
           }
         ]
       };

       if (existingDoc) {
         await updateDoc(doc(db, 'products', existingDoc.id), garraData);
       } else {
         await addDoc(collection(db, 'products'), garraData);
       }
       
       toast.success('Garra frontal atualizada com sucesso!');
     } catch (err) {
       console.error('Error adding Garra frontal:', err);
     } finally {
       setLoading(false);
     }
   };

   const addGarraEstufagem = async () => {
     try {
       setLoading(true);
       const snapAll = await getDocs(collection(db, 'products'));
       const existingDoc = snapAll.docs.find(d => d.data().name === 'Garra para Estufagem');
       
       const garraData = {
         name: 'Garra para Estufagem',
         description: 'A Garra para Estufagem Roder é a solução definitiva para o carregamento e descarregamento de toras em containers (estufagem) ou vagões. Projetada para oferecer máxima eficiência e agilidade, este equipamento conta com sistema giratório opcional e construção robusta para suportar regimes de trabalho intensos, garantindo segurança e produtividade na sua logística de madeira.',
         category: 'Garras Florestais',
         image_url: 'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2025/08/Garra-para-Estufagem-giratoria.jpg.webp',
         video_url: 'https://youtu.be/tlp3Grju-LM',
         pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-para-Estufagem-Roder.pdf',
         is_blocked: false,
         created_at: !existingDoc ? new Date().toISOString() : (existingDoc.data() as any).created_at,
         models: [
           {
             id: 'afmc-280',
             name: 'AFMC-280',
             base_value: 0,
             pdf_url: '/catalogo/estufagem/Ficha_AFMC-280.pdf',
             image_url: '/catalogo/estufagem/afmc-280.jpg',
             images: ['/catalogo/estufagem/afmc-280.jpg'],
             technical_specs: {
               codigo_roder: '1000.0000.0184',
               maquina_base: 'Mini carregadeiras',
               engate: 'Engate rápido padrão de mini carregadeira',
               garra: 'R280L',
               abertura_total: '1.604 mm',
               area_da_garra: '0,28 m² (Ø máx. 557 mm)',
               dimensoes: '1.200 x 1.167 x 748 mm',
               peso: '360',
               pressao: '160 a 250',
               vazao: '50 a 120',
               conexao_hidraulica: '2 mangueiras, engate rápido face plana',
             },
      },
           {
             id: 'af-360',
             name: 'AF - 360',
             base_value: 0,
             technical_specs: { 
               maquina_base: 'Empilhadeira',
               peso_operacional: '2,4 a 4,0',
               area_da_garra: '0,36 m³',
               peso: '680',
               capacidade_de_carga: '800'
             }
           },
           {
             id: 'af-400',
             name: 'AF - 400',
             base_value: 0,
             technical_specs: { 
               maquina_base: 'Pá Carregadeira',
               peso_operacional: '6 a 10',
               area_da_garra: '0,36 m³',
               peso: '680',
               capacidade_de_carga: '800'
             }
           },
           {
             id: 'af-600',
             name: 'AF - 600',
             base_value: 0,
             technical_specs: { 
               maquina_base: 'Pá Carregadeira',
               peso_operacional: '10 a 14',
               area_da_garra: '0,60 m³',
               peso: '1300',
               capacidade_de_carga: '1200'
             }
           },
           {
             id: 'af-800',
             name: 'AF - 800',
             base_value: 0,
             technical_specs: { 
               maquina_base: 'Pá Carregadeira',
               peso_operacional: '12 a 17',
               area_da_garra: '0,80 m³',
               peso: '1500',
               capacidade_de_carga: '1600'
             }
           },
           {
             id: 'afg-600',
             name: 'AFG-600',
             base_value: 0,
             images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2025/08/Garra-para-Estufagem-giratoria.jpg.webp'],
             technical_specs: { 
               maquina_base: 'Pá Carregadeira',
               peso_operacional: '10 a 17',
               area_da_garra: '0,60 m³',
               peso: '1550',
               capacidade_de_carga: '1200',
               giro_360: 'Sim'
             }
           },
           {
             id: 'afg-800',
             name: 'AFG-800',
             base_value: 0,
             images: ['https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2025/08/Garra-para-Estufagem-giratoria.jpg.webp'],
             technical_specs: { 
               maquina_base: 'Pá Carregadeira',
               peso_operacional: '12 a 17',
               area_da_garra: '0,80 m³',
               peso: '1820',
               capacidade_de_carga: '1600',
               giro_360: 'Sim'
             }
           }
         ]
       };

       if (existingDoc) {
         await updateDoc(doc(db, 'products', existingDoc.id), garraData);
       } else {
         await addDoc(collection(db, 'products'), garraData);
       }
       
       toast.success('Garra para Estufagem sincronizada com sucesso!');
     } catch (err) {
       console.error('Error adding Garra para Estufagem:', err);
     } finally {
       setLoading(false);
     }
   };

    const addDesbastadorFlorestalFAE = async () => {
      try {
        setLoading(true);
        const q = query(collection(db, 'products'), where('name', '==', 'Desbastador Florestal FAE para Escavadeiras e Retroescavadeira'));
        const snap = await getDocs(q);
        
        const desbastadorData = {
          name: 'Desbastador Florestal FAE para Escavadeiras e Retroescavadeira',
          description: 'O desbastador florestal é um equipamento robusto e eficiente utilizado principalmente em atividades de manejo florestal, como a limpeza de terrenos, remoção de vegetação densa e preparação de áreas para plantio ou construção.',
          category: 'Triturador Florestal',
          image_url: 'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg',
          video_url: 'https://youtu.be/MM6lKPveo0A',
          pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/BL1_EX.pdf',
          is_blocked: false,
          created_at: snap.empty ? new Date().toISOString() : (snap.docs[0].data() as any).created_at,
          models: [
            {
              id: 'fae-bl0-ex',
              name: 'FAE BL0/EX',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/BL0_EX.pdf',
              images: [
                'db-file://tpaBKAFko6LXkBTbjYBr',
                'db-file://YyvWLpsskmBHVznLiSSC',
                'db-file://eavAWBFBYBssN8fmaCCd'
              ],
              technical_specs: {
                peso_do_equipamento: '290 a 325',
                maquina_base: '2 a 4 Ton.',
                pressao: '180 a 250',
                vazao: '50 a 90',
                diametro_max_trituracao: '80 mm (8 cm)',
                tipo_dente: 'Mini BL (Bite Limiter) / Lâmina ou Martelo Vídea (Fixo)'
              }
            },
            {
              id: 'fae-pml-ex',
              name: 'FAE PML/EX',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/PML_EX.pdf',
              images: [
                'db-file://o250muUq0PnA7fQR5nCR',
                'db-file://QsxxAqUDFJRo40oMtXpt',
                'db-file://uigCh3oqg876krXWU0qa'
              ],
              technical_specs: {
                peso_do_equipamento: '190 a 210',
                maquina_base: '1.5 a 5.5 Ton.',
                pressao: '150 a 220',
                vazao: '20 a 90',
                diametro_max_trituracao: '50 mm (5 cm)',
                tipo_dente: 'Mini PML Lâminas Y ou Martelos PML'
              }
            },
            {
              id: 'fae-bl1-ex-vt',
              name: 'FAE BL1/EX/VT',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/BL1_EX.pdf',
              video_url: 'https://youtu.be/MM6lKPveo0A',
              images: [
                'db-file://KxCghJ5QsKPTfZaoAR7R',
                'db-file://4y38tfNrliO7S3VXj9nT',
                'db-file://sS0Iavw9T0X4n0GDW4az',
                'db-file://65MBZrx9KoO7oJ947rgS'
              ],
              technical_specs: {
                peso_do_equipamento: '350 a 410',
                maquina_base: '4 a 8 Ton.',
                pressao: '180 a 350',
                vazao: '50 a 140',
                diametro_max_trituracao: '120 mm (12 cm)',
                tipo_dente: 'Mini BL (Bite Limiter) dentes fixos planos com Vídea'
              }
            },
            {
              id: 'fae-dml-hy',
              name: 'FAE DML/HY',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/DML_HY.pdf',
              images: [
                'db-file://8h8pALZN9iG5fd4Q9Snb',
                'db-file://mhymO2tQOxcvGSqUS4h4',
                'db-file://ohgeHtitPErHqIgDMHI7'
              ],
              technical_specs: {
                peso_do_equipamento: '490 a 590',
                maquina_base: '5 a 13 Ton.',
                pressao: '200 a 350',
                vazao: '50 a 160',
                diametro_max_trituracao: '120 mm (12 cm)',
                tipo_dente: 'Dentes cilíndricos tipo E com Vídea'
              }
            },
            {
              id: 'fae-bl2-ex-vt',
              name: 'FAE BL2/EX/VT',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/BL2_EX.pdf',
              images: [
                'db-file://US9zYchyK8uPhI2ymmd0',
                'db-file://hM1qTk09k1O977KpPSSV'
              ],
              technical_specs: {
                peso_do_equipamento: '570',
                maquina_base: '8 a 14 Ton.',
                pressao: '180 a 350',
                vazao: '100 a 140',
                diametro_max_trituracao: '150 mm (15 cm)',
                tipo_dente: 'Lâmina BL/MINI de série; dente de vídea C/3/MINI opcional'
              }
            },
            {
              id: 'fae-bl3-ex-vt',
              name: 'FAE BL3/EX/VT',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/BL3_EX.pdf',
              video_url: 'https://youtu.be/8FpMPUB7-jE',
              images: [
                'db-file://8tiM6rH16NMur1q4xqOv',
                'db-file://jw4WyK6lEiyBgjIYErPd',
                'db-file://2Cj5FikMsYfxGC7kObpG'
              ],
              technical_specs: {
                peso_do_equipamento: '1050 a 1250',
                maquina_base: '14 a 20 Ton.',
                pressao: '220 a 350',
                vazao: '100 a 200',
                diametro_max_trituracao: '200 mm (20 cm)',
                tipo_dente: 'Dentes fixos BL3 de Vídea tipo plano com limitador'
              }
            },
            {
              id: 'fae-uml-ex-vt',
              name: 'FAE UML/EX/VT',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/UML_EX.pdf',
              images: [
                'db-file://GuwOnI3DutvvG4fZn1h5',
                'db-file://L8gy9gjs9CSUcIf2M6mA',
                'db-file://Dwtp2CuoZNYB5bBIUzG4'
              ],
              technical_specs: {
                peso_do_equipamento: '1170',
                maquina_base: '14 a 20 Ton.',
                pressao: '220 a 350',
                vazao: '130 a 210',
                diametro_max_trituracao: '200 mm (20 cm)',
                tipo_dente: 'Dentes de vídea C/3 ou lâmina BL nos dentes centrais (a Roder fornece o outro para troca); C/3/HD só opcional'
              }
            },
            {
              id: 'fae-uml-s-ex-vt',
              name: 'FAE UML/S/EX/VT',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/pdf/catalogo-triturador-debastador-fae-uml-s-ex-vt.pdf',
              video_url: 'https://youtu.be/1DCvCoX9W3w',
              images: [
                'db-file://YMeLIo2amVNuUgto0c3G',
                'db-file://rorAafjsU30y9P9W2g9o',
                'db-file://EueQzUxvKuDIiEwQmdpK'
              ],
              technical_specs: {
                peso_do_equipamento: '1450',
                maquina_base: '18 a 25 Ton.',
                pressao: '220 a 350',
                vazao: '145 a 240',
                diametro_max_trituracao: '300 mm (30 cm)',
                tipo_dente: 'Dentes de vídea C/3 ou lâmina BL nos dentes centrais (a Roder fornece o outro para troca)'
              }
            },
            {
              id: 'fae-umm-ex-vt',
              name: 'FAE UMM/EX/VT',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/UMM_EX.pdf',
              video_url: 'https://youtu.be/1-94slIjaoA',
              images: [
                'db-file://SLdlo717yZP2smStzcnJ',
                'db-file://En5ZqIOVmzb1uoBm9JCn',
                'db-file://tvABksEedUjzZdNWqzcr'
              ],
              technical_specs: {
                peso_do_equipamento: '2120',
                maquina_base: '20 a 30 Ton.',
                pressao: '240 a 350',
                vazao: '130 a 210',
                diametro_max_trituracao: '300 mm (30 cm)',
                tipo_dente: 'Dentes de vídea C/3 (a Roder sempre fornece assim), lâmina BL nos dentes centrais com suporte adaptador'
              }
            }
          ]
        };

        // No dynamic enhancement (it overwrites custom and restored models images)

        if (snap.docs.length > 0) {
          await updateDoc(doc(db, 'products', snap.docs[0].id), desbastadorData);
        } else {
          await addDoc(collection(db, 'products'), desbastadorData);
        }
        
        toast.success('Desbastador Florestal FAE sincronizado com sucesso!');
      } catch (err) {
        console.error('Error adding Desbastador Florestal FAE:', err);
      } finally {
        setLoading(false);
      }
    };

    const addTrituradorFAELoader = async () => {
      try {
        setLoading(true);
        const q = query(collection(db, 'products'), where('name', '==', 'Triturador / Desbastador FAE p/ Pá Carregadeira'));
        const snap = await getDocs(q);
        
        const trituradorLoaderData = {
          name: 'Triturador / Desbastador FAE p/ Pá Carregadeira',
          description: 'O Triturador/Desbastador Florestal FAE para Pás Carregadeiras (Mulcher) é um equipamento de alta performance desenvolvido para trabalhos pesados de manejo florestal, limpeza de áreas e trituração de restos vegetais. A compatibilidade é definida pela vazão e pela pressão hidráulicas disponíveis na máquina, e não pela marca ou modelo da pá carregadeira.',
          category: 'Triturador Florestal',
          image_url: 'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-triturador-florestal-fae-uml-ssl-vt.jpg.webp',
          video_url: '',
          pdf_url: '',
          is_blocked: false,
          ficha_versao: '2026-12-19',
          created_at: snap.empty ? new Date().toISOString() : (snap.docs[0].data() as any).created_at,
          models: [
            {
              id: 'fae-dml-ssl-vt-150',
              name: 'FAE DML SSLVT 150',
              base_value: 0,
              pdf_url: '/fichas-fae/pdf/FAE-DML-SSLVT-150.pdf',
              images: [
                '/fichas-fae/pdf/dml-ssl-vt-150.png'
              ],
              technical_specs: {
                maquina_base: 'Mini carregadeira e pá carregadeira de até 11 t, que atendam à vazão e à pressão',
                observacao: 'Atenção à vazão e à pressão necessárias. A máquina precisa ter as linhas hidráulicas auxiliares correspondentes. Envie a ficha à concessionária da máquina para validar a necessidade hidráulica (vazão, pressão e resfriador hidráulico) e preparar a máquina.',
                motor: 'Hidráulico de pistão VT 55 cc',
                vazao: '60 - 125 L/min',
                pressao: '180 - 350 bar',
                largura_trabalho: '1.480 mm',
                largura_total: '1.732 mm',
                peso: '730 kg',
                diametro_rotor: '310 mm',
                diametro_max_trituracao: '120 mm',
                numero_de_dentes: '32',
                tipo_dente: 'C/3/MINI (Vídea)'
              }
            },
            {
              id: 'fae-uml-ssl-vt-175',
              name: 'FAE UML SSL VT 175',
              base_value: 0,
              pdf_url: '/fichas-fae/pdf/FAE-UML-SSL-VT-175.pdf',
              images: [
                'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-triturador-florestal-fae-uml-ssl-vt.jpg.webp'
              ],
              technical_specs: {
                maquina_base: 'De 9 a 14 t, que atenda à vazão e à pressão',
                observacao: 'Atenção à vazão e à pressão necessárias. A máquina precisa ter as linhas hidráulicas auxiliares correspondentes. Envie a ficha à concessionária da máquina para validar a necessidade hidráulica (vazão, pressão e resfriador hidráulico) e preparar a máquina.',
                motor: 'Hidráulico de pistão VT 110/60 cc',
                vazao: '120 - 200 L/min',
                pressao: '200 - 350 bar',
                largura_trabalho: '1.820 mm',
                largura_total: '2.120 mm',
                peso: '1.400 kg',
                diametro_rotor: '425 mm',
                diametro_max_trituracao: '200 mm',
                numero_de_dentes: 'C/3: 36 + 2 | BL: 50 + 2',
                tipo_dente: 'C/3 (Vídia) ou Lâmina BL'
              }
            },
            {
              id: 'fae-140-u-pm-200',
              name: 'FAE 140 U PM 200',
              base_value: 0,
              pdf_url: '/fichas-fae/pdf/FAE-140U-PM200.pdf',
              images: [
                'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-triturador-florestal-cat-930.jpg.webp'
              ],
              technical_specs: {
                maquina_base: 'Pá carregadeira de fluxo bem alto e feller buncher, que atendam à vazão e à pressão',
                observacao: 'Atenção à vazão e à pressão necessárias. A máquina precisa ter as linhas hidráulicas auxiliares correspondentes. Envie a ficha à concessionária da máquina para validar a necessidade hidráulica (vazão, pressão e resfriador hidráulico) e preparar a máquina.',
                motor: 'Hidráulico de pistão VT 110/60 cc',
                vazao: '150 - 360 L/min',
                pressao: '250 - 415 bar',
                largura_trabalho: '2.064 mm',
                largura_total: '2.464 mm',
                peso: '2.960 kg',
                diametro_rotor: '500 mm',
                diametro_max_trituracao: '350 mm',
                numero_de_dentes: '42 + 2',
                tipo_dente: 'C/3 (Vídia) ou Lâmina BL'
              }
            }
          ]
        };

        if (snap.docs.length > 0) {
          await updateDoc(doc(db, 'products', snap.docs[0].id), trituradorLoaderData);
        } else {
          await addDoc(collection(db, 'products'), trituradorLoaderData);
        }
        
        toast.success('Triturador FAE para Pá Carregadeira sincronizado com sucesso!');
      } catch (err) {
        console.error('Error adding Triturador FAE Loader:', err);
      } finally {
        setLoading(false);
      }
    };

    const addFresaFAESSH = async () => {
      try {
        setLoading(true);
        const q = query(collection(db, 'products'), where('name', '==', 'FRESA FAE SSH'));
        const snap = await getDocs(q);
        
        const fresaSshData = {
          name: 'FRESA FAE SSH',
          description: 'A Fresa FAE SSH é um triturador de tocos e pedras de alta performance, desenvolvido, testado e homologado exclusivamente para operar com tratores de alta potência equipados com transmissão CVT (Continuously Variable Transmission). Garante máxima eficiência na destoca em linha, limpeza de áreas florestais, e preparação de solo.',
          category: 'Triturador Florestal',
          image_url: 'https://roderbrasil.com.br/wp-content/uploads/2024/07/img-fresa-ssh-trituradora-tocos-02.jpg',
          video_url: 'https://youtu.be/1nEPwzt8K4k',
          pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/09/CATALOGO-TRATORES-compactado.pdf',
          is_blocked: false,
          created_at: snap.empty ? new Date().toISOString() : (snap.docs[0].data() as any).created_at,
          models: [
            {
              id: 'fae-ssh-150',
              name: 'SSH 150',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/09/CATALOGO-TRATORES-compactado.pdf',
              video_url: 'https://youtu.be/1nEPwzt8K4k',
              images: [
                'https://roderbrasil.com.br/wp-content/uploads/2024/07/img-fresa-ssh-trituradora-tocos-02.jpg'
              ],
              technical_specs: {
                trator_hp: '160 - 280 hp',
                pto_rpm: '1000 rpm',
                largura_de_trabalho_mm: '1600 mm',
                largura_total_mm: '1980 mm',
                peso_kg: '3690 kg',
                diametro_do_rotor_mm: '900 mm',
                diametro_max_de_trituracao_mm: '700 mm (70 cm)',
                profundidade_max_de_trabalho_mm: '500 mm (50 cm)',
                numero_de_dentes: '58 + 4'
              }
            },
            {
              id: 'fae-ssh-200',
              name: 'SSH 200',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/09/CATALOGO-TRATORES-compactado.pdf',
              images: [
                'https://roderbrasil.com.br/wp-content/uploads/2024/07/img-fresa-ssh-trituradora-tocos-02.jpg'
              ],
              technical_specs: {
                trator_hp: '200 - 360 (400) hp',
                pto_rpm: '1000 rpm',
                largura_de_trabalho_mm: '2080 mm',
                largura_total_mm: '2472 mm',
                peso_kg: '4850 kg',
                diametro_do_rotor_mm: '900 mm',
                diametro_max_de_trituracao_mm: '700 mm (70 cm)',
                profundidade_max_de_trabalho_mm: '500 mm (50 cm)',
                numero_de_dentes: '78 + 4'
              }
            },
            {
              id: 'fae-ssh-225',
              name: 'SSH 225',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/09/CATALOGO-TRATORES-compactado.pdf',
              images: [
                'https://roderbrasil.com.br/wp-content/uploads/2024/07/img-fresa-ssh-trituradora-tocos-02.jpg'
              ],
              technical_specs: {
                trator_hp: '200 - 360 (400) hp',
                pto_rpm: '1000 rpm',
                largura_de_trabalho_mm: '2320 mm',
                largura_total_mm: '2712 mm',
                peso_kg: '5200 kg',
                diametro_do_rotor_mm: '900 mm',
                diametro_max_de_trituracao_mm: '700 mm (70 cm)',
                profundidade_max_de_trabalho_mm: '500 mm (50 cm)',
                numero_de_dentes: '88 + 4'
              }
            },
            {
              id: 'fae-ssh-250',
              name: 'SSH 250',
              base_value: 0,
              pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/09/CATALOGO-TRATORES-compactado.pdf',
              video_url: 'https://www.youtube.com/watch?v=na5Z2tLWMgA',
              images: [
                'https://roderbrasil.com.br/wp-content/uploads/2024/07/img-fresa-ssh-trituradora-tocos-02.jpg'
              ],
              technical_specs: {
                trator_hp: '240 - 360 (400) hp',
                pto_rpm: '1000 rpm',
                largura_de_trabalho_mm: '2560 mm',
                largura_total_mm: '2950 mm',
                peso_kg: '5600 kg',
                diametro_do_rotor_mm: '900 mm',
                diametro_max_de_trituracao_mm: '700 mm (70 cm)',
                profundidade_max_de_trabalho_mm: '500 mm (50 cm)',
                numero_de_dentes: '98 + 4'
              }
            }
          ]
        };

        if (snap.docs.length > 0) {
          await updateDoc(doc(db, 'products', snap.docs[0].id), fresaSshData);
        } else {
          await addDoc(collection(db, 'products'), fresaSshData);
        }
        
        toast.success('Fresa FAE SSH sincronizada com sucesso!');
      } catch (err) {
        console.error('Error adding Fresa FAE SSH:', err);
      } finally {
        setLoading(false);
      }
    };

  const seedInitialProducts = async () => {
    const initialProducts = [
      {
        name: 'Garra Florestal',
        description: 'Equipamento de alta performance projetado para o manuseio preciso de toras em ambientes florestais exigentes. Construída com aço de alta resistência, a Garra Florestal Roder oferece o melhor equilíbrio entre peso e capacidade de carga, garantindo produtividade e longevidade para sua operação.',
        category: 'Garras Florestais',
        image_url: 'https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg',
        video_url: 'https://www.youtube.com/watch?v=Kzqi_Cn2WG4',
        pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_LinhaR.pdf',
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          { 
            id: 'r250', 
            name: 'R250', 
            base_value: 15000, 
            pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_R250.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Florestal-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg'],
            technical_specs: { area_carga: '0,25', diametro_minimo: '100', abertura_maxima: '1190', peso: '160', pressao_trabalho: '180', maquina_base: '5-8 Ton.' } 
          },
          { 
            id: 'r280', 
            name: 'R280', 
            base_value: 18000, 
            pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_R280.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Florestal-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg'],
            technical_specs: { area_carga: '0,28', diametro_minimo: '140', abertura_maxima: '1465', peso: '250', pressao_trabalho: '180', maquina_base: '6-10 Ton.' } 
          },
          { 
            id: 'r360', 
            name: 'R360', 
            base_value: 22000, 
            pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_R360.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Florestal-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg'],
            technical_specs: { area_carga: '0,36', diametro_minimo: '170', abertura_maxima: '1830', peso: '330', pressao_trabalho: '180', maquina_base: '8-12 Ton.' } 
          },
          { 
            id: 'r400', 
            name: 'R400', 
            base_value: 26000, 
            pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_R400.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Florestal-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg'],
            technical_specs: { area_carga: '0,40', diametro_minimo: '180', abertura_maxima: '1905', peso: '360', pressao_trabalho: '180', maquina_base: '12-18 Ton.' } 
          },
          { 
            id: 'r400ca-g5', 
            name: 'R400CA G5', 
            base_value: 0, 
            pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_R400CA_G5.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Florestal-Roder.pdf',
            images: ['/catalogo/garra-florestal/r400ca-g5.png'],
            technical_specs: { area_carga: '0,40', diametro_minimo: '260', abertura_maxima: '1829', peso: '465', pressao_trabalho: '190', maquina_base: '12-22 Ton.' } 
          },
          { 
            id: 'r600', 
            name: 'R600', 
            base_value: 35000, 
            pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_R600_CA_CB.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Florestal-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg'],
            technical_specs: { area_carga: '0,60', diametro_minimo: '190', abertura_maxima: '2130', peso: '710', pressao_trabalho: '190', maquina_base: '14-22 Ton.' } 
          },
          { 
            id: 'r800', 
            name: 'R800', 
            base_value: 42000, 
            pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_R800CA.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Florestal-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg'],
            technical_specs: { area_carga: '0,80', diametro_minimo: '230', abertura_maxima: '2675', peso: '890', pressao_trabalho: '190', maquina_base: '18-25 Ton.' } 
          },
          { 
            id: 'r1000', 
            name: 'R1000', 
            base_value: 55000, 
            pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_R1000CA.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Florestal-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg'],
            technical_specs: { area_carga: '1,00', diametro_minimo: '400', abertura_maxima: '2606', peso: '1125', pressao_trabalho: '220', maquina_base: '22-30 Ton.' } 
          },
          { 
            id: 'r1200', 
            name: 'R1200', 
            base_value: 68000, 
            pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_LinhaR.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Florestal-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg'],
            technical_specs: { area_carga: '1,20', diametro_minimo: '400', abertura_maxima: '3430', peso: '1410', pressao_trabalho: '220', maquina_base: '24-35 Ton.' } 
          },
          { 
            id: 'r1400', 
            name: 'R1400', 
            base_value: 85000, 
            pdf_url: '/catalogo/garra-florestal/Ficha_Garra_Florestal_LinhaR.pdf',
            parts_manual_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Garra-Florestal-Roder.pdf',
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/05/garra-florestal-roder.jpg'],
            technical_specs: { area_carga: '1,40', diametro_minimo: '400', abertura_maxima: '3450', peso: '1500', pressao_trabalho: '220', maquina_base: '25-35 Ton.' } 
          },
        ]
      },
      {
        name: 'Cabeçote Multifuncional',
        description: 'O Cabeçote Multifuncional Roder é a solução ideal para colheita florestal, oferecendo versatilidade e alto desempenho em diferentes tipos de madeira e condições de terreno.',
        category: 'Cabeçote Florestal',
        image_url: 'https://roderbrasil.com.br/wp-content/uploads/2021/06/Cabecote-Multifuncional-Roder.jpg',
        video_url: 'https://youtu.be/yK7pnHbW8rE',
        pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Cabecote-Multifuncional-Roder.pdf',
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          {
            id: 'cmf-500',
            name: 'CMF 500',
            base_value: 0,
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/06/Cabecote-Multifuncional-Roder.jpg'],
            technical_specs: {
              diametro_corte: '500',
              sabre: '88 cm',
              corrente: '0,404',
              vazao: '100 a 200',
              pressao: '200 a 220',
              peso_operacional: '8 a 13 Ton.',
              motor: '24 cc'
            }
          },
          {
            id: 'cmf-600',
            name: 'CMF 600',
            base_value: 0,
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/06/Cabecote-Multifuncional-Roder.jpg'],
            pdf_url: '/catalogo/cmf/Ficha_Cabecote_Multifuncional_CMF600.pdf',
            technical_specs: {
              diametro_corte: '600',
              sabre: '45"',
              corrente: '3/4"',
              vazao: '150 a 200',
              pressao: '200 a 240',
              peso_operacional: '13 a 22 Ton.',
              motor: '60 cc'
            }
          },
          {
            id: 'cmf-800',
            name: 'CMF 800',
            base_value: 0,
            images: ['https://roderbrasil.com.br/wp-content/uploads/2021/06/Cabecote-Multifuncional-Roder.jpg'],
            technical_specs: {
              diametro_corte: '800',
              sabre: '48"',
              corrente: '3/4"',
              vazao: '200 a 250',
              pressao: '200 a 240',
              peso_operacional: '20 a 35 Ton.',
              motor: '60 cc'
            }
          }
        ]
      },
      {
        name: 'Feller de Disco',
        description: 'O Feller de Disco Roder CFD 40 corta e acumula árvores em florestas plantadas, tanto em eucalipto de primeiro ciclo quanto em áreas de rebrota, com tocos de até 42 cm de diâmetro. Disco de 1.230 mm com 18 dentes de metal duro, estrutura em aço Strenx 700 e base em Hardox. A escavadeira precisa de preparação hidráulica específica, feita pelos técnicos Roder com bloco hidráulico exclusivo.',
        category: 'Cabeçote Florestal',
        image_url: 'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-feller-de-disco.jpg.webp',
        video_url: '',
        pdf_url: '/catalogo/feller-disco/Ficha_Feller_Disco_CFD40.pdf',
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          {
            id: 'cfd-40',
            name: 'CFD 40',
            base_value: 0,
            images: [
              'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-feller-de-disco.jpg.webp'
            ],
            pdf_url: '/catalogo/feller-disco/Ficha_Feller_Disco_CFD40.pdf',
            technical_specs: {
              codigo_roder: '1000.1404.0000',
              diametro_corte: '420',
              peso: '1850',
              acumulador: 'SIM',
              dentes_disco: '18 dentes',
              disco: '1230',
              dimensoes: '1.700 x 1.967 x 1.630 mm',
              maquina_base: '20 a 35 Ton.',
              pressao: '280',
              vazao: '250 a 350',
              preparacao_hidraulica: 'Técnicos Roder, bloco hidráulico exclusivo'
            }
          }
        ]
      },
      {
        name: 'Destocador Tipo Broca',
        description: 'O Destocador tipo Broca Roder é o equipamento patenteado ideal para a eliminação rápida, segura e sustentável de tocos através de perfuração circular com baixíssimo impacto e perturbação do solo. Projetado com alto coeficiente de engenharia de torque e dentes de metal duro intercambiáveis, garante eficiência máxima na preparação de solo e renovação de florestas plantadas.',
        category: 'Acessório Florestal',
        image_url: 'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2025/08/destocador.jpg.webp',
        video_url: 'https://youtu.be/Y7304GPW_p4',
        pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/10/Destocador-Roder.pdf',
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          {
            id: 'dth-240b',
            name: 'DTH 240B',
            base_value: 0,
            images: [
              'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2025/08/destocador.jpg.webp',
              'https://roderbrasil.com.br/wp-content/webp-express/webp-images/uploads/2024/07/img-destocador-roder-03.jpg.webp'
            ],
            technical_specs: {
              diametro_corte: '700',
              peso: '750',
              comprimento_total: '1.452 mm',
              profundidade_trabalho: '740 mm',
              maquina_base: '14 a 22 t (escavadeira) | 6 a 10 t (retro/escav. pequena)',
              pressao: '280 a 350 bar (escavadeira) | 190 a 220 bar (retro)',
              vazao: '140 a 220 L/min (escavadeira) | 100 a 150 L/min (retro)'
            }
          }
        ]
      },
      {
        name: 'Desbastador Florestal FAE para Escavadeiras e Retroescavadeira',
        description: 'O desbastador florestal é um equipamento robusto e eficiente utilizado principalmente em atividades de manejo florestal, como a limpeza de terrenos, remoção de vegetação densa e preparação de áreas para plantio ou construção.',
        category: 'Triturador Florestal',
        image_url: 'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg',
        video_url: 'https://youtu.be/MM6lKPveo0A',
        pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/BL1_EX.pdf',
        is_blocked: false,
        created_at: new Date().toISOString(),
        models: [
          {
            id: 'fae-bl0-ex',
            name: 'FAE BL0/EX',
            base_value: 0,
            pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/BL0_EX.pdf',
            images: [
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae-bl0-ex.jpg',
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg'
            ],
            technical_specs: {
              peso_do_equipamento: '290 a 325',
              maquina_base: '2 a 4 Ton.',
              pressao: '180 a 250',
              vazao: '50 a 90',
              diametro_max_trituracao: '80 mm (8 cm)',
              tipo_dente: 'Mini BL (Bite Limiter) / Lâmina ou Martelo Vídea (Fixo)'
            }
          },
          {
            id: 'fae-pml-ex',
            name: 'FAE PML/EX',
            base_value: 0,
            pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/PML_EX.pdf',
            images: [
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae-pml-ex.jpg',
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg'
            ],
            technical_specs: {
              peso_do_equipamento: '190 a 210',
              maquina_base: '1.5 a 5.5 Ton.',
              pressao: '150 a 220',
              vazao: '20 a 90',
              diametro_max_trituracao: '50 mm (5 cm)',
              tipo_dente: 'Mini PML Lâminas Y ou Martelos PML'
            }
          },
          {
            id: 'fae-bl1-ex-vt',
            name: 'FAE BL1/EX/VT',
            base_value: 0,
            pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/BL1_EX.pdf',
            video_url: 'https://youtu.be/MM6lKPveo0A',
            images: [
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae-bl1-ex-vt.jpg',
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg'
            ],
            technical_specs: {
              peso_do_equipamento: '350 a 410',
              maquina_base: '4 a 8 Ton.',
              pressao: '180 a 350',
              vazao: '50 a 140',
              diametro_max_trituracao: '120 mm (12 cm)',
              tipo_dente: 'Mini BL (Bite Limiter) dentes fixos planos com Vídea'
            }
          },
          {
            id: 'fae-dml-hy',
            name: 'FAE DML/HY',
            base_value: 0,
            pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/DML_HY.pdf',
            images: [
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae-dml-hy.jpg',
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg'
            ],
            technical_specs: {
              peso_do_equipamento: '490 a 590',
              maquina_base: '5 a 13 Ton.',
              pressao: '200 a 350',
              vazao: '50 a 160',
              diametro_max_trituracao: '120 mm (12 cm)',
              tipo_dente: 'Dentes cilíndricos tipo E com Vídea'
            }
          },
          {
            id: 'fae-bl2-ex-vt',
            name: 'FAE BL2/EX/VT',
            base_value: 0,
            pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/BL2_EX.pdf',
            images: [
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae-bl2-ex-vt.jpg',
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg'
            ],
            technical_specs: {
              peso_do_equipamento: '570',
              maquina_base: '8 a 14 Ton.',
              pressao: '180 a 350',
              vazao: '100 a 140',
              diametro_max_trituracao: '150 mm (15 cm)',
              tipo_dente: 'Lâmina BL/MINI de série; dente de vídea C/3/MINI opcional'
            }
          },
          {
            id: 'fae-bl3-ex-vt',
            name: 'FAE BL3/EX/VT',
            base_value: 0,
            pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/BL3_EX.pdf',
            video_url: 'https://youtu.be/8FpMPUB7-jE',
            images: [
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae-bl3-ex-vt.jpg',
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg'
            ],
            technical_specs: {
              peso_do_equipamento: '1050 a 1250',
              maquina_base: '14 a 20 Ton.',
              pressao: '220 a 350',
              vazao: '100 a 200',
              diametro_max_trituracao: '200 mm (20 cm)',
              tipo_dente: 'Dentes fixos BL3 de Vídea tipo plano com limitador'
            }
          },
          {
            id: 'fae-uml-ex-vt',
            name: 'FAE UML/EX/VT',
            base_value: 0,
            pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/UML_EX.pdf',
            images: [
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae-uml-ex-vt.jpg',
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg'
            ],
            technical_specs: {
              peso_do_equipamento: '1170',
              maquina_base: '14 a 20 Ton.',
              pressao: '220 a 350',
              vazao: '130 a 210',
              diametro_max_trituracao: '200 mm (20 cm)',
              tipo_dente: 'Dentes de vídea C/3 ou lâmina BL nos dentes centrais (a Roder fornece o outro para troca); C/3/HD só opcional'
            }
          },
          {
            id: 'fae-uml-s-ex-vt',
            name: 'FAE UML/S/EX/VT',
            base_value: 0,
            pdf_url: 'https://roderbrasil.com.br/pdf/catalogo-triturador-debastador-fae-uml-s-ex-vt.pdf',
            video_url: 'https://youtu.be/1DCvCoX9W3w',
            images: [
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae-uml-s-ex-vt.jpg',
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg'
            ],
            technical_specs: {
              peso_do_equipamento: '1450',
              maquina_base: '18 a 25 Ton.',
              pressao: '220 a 350',
              vazao: '145 a 240',
              diametro_max_trituracao: '300 mm (30 cm)',
              tipo_dente: 'Dentes de vídea C/3 ou lâmina BL nos dentes centrais (a Roder fornece o outro para troca)'
            }
          },
          {
            id: 'fae-umm-ex-vt',
            name: 'FAE UMM/EX/VT',
            base_value: 0,
            pdf_url: 'https://roderbrasil.com.br/wp-content/uploads/2025/08/UMM_EX.pdf',
            video_url: 'https://youtu.be/1-94slIjaoA',
            images: [
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae-umm-ex-vt.jpg',
              'https://roderbrasil.com.br/wp-content/uploads/2021/05/triturador-florestal-fae.jpg'
            ],
            technical_specs: {
              peso_do_equipamento: '2120',
              maquina_base: '20 a 30 Ton.',
              pressao: '240 a 350',
              vazao: '130 a 210',
              diametro_max_trituracao: '300 mm (30 cm)',
              tipo_dente: 'Dentes de vídea C/3 (a Roder sempre fornece assim), lâmina BL nos dentes centrais com suporte adaptador'
            }
          }
        ]
      }
    ];

    for (const prod of initialProducts) {
      await addDoc(collection(db, 'products'), prod);
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      description: product.description,
      category: product.category,
      image_url: product.image_url || '',
      video_url: product.video_url || '',
      pdf_url: product.pdf_url || '',
      image_zoom: product.image_zoom || 1,
      show_banner: !!product.show_banner,
      is_banner: !!product.is_banner,
      banner_message: product.banner_message || '',
      parts_manual_url: product.parts_manual_url || '',
      is_blocked: !!product.is_blocked,
      models: product.models || []
    });
    setImageUrlInput(product.image_url);
    setIsDialogOpen(true);
  };

  const smartUploadVideo = async (file: File | null, path: string): Promise<string> => {
    if (!file) return '';
    try {
      toast.loading(`Processando vídeo: ${file.name}...`, { id: 'video-upload' });
      // Clean filename
      const cleanName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
      const storageRef = ref(storage, `${path}/${Date.now()}_${cleanName}`);
      
      // Upload bytes
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      toast.success('Vídeo disponível!', { id: 'video-upload' });
      return url;
    } catch (err: any) {
      console.error('Error uploading video:', err);
      toast.error('Erro ao enviar vídeo: ' + (err.message || ''), { id: 'video-upload' });
      return '';
    }
  };

  const smartUpload = async (fileOrBase64: File | string, path: string): Promise<string> => {
    if (!fileOrBase64) return '';
    if (typeof fileOrBase64 === 'string' && !fileOrBase64.startsWith('data:image/')) return fileOrBase64;

    try {
      let blob: Blob;
      let fileName: string;
      let base64Data: string;

      if (typeof fileOrBase64 === 'string') {
        base64Data = fileOrBase64;
        // Correct base64 to blob conversion without fetch
        const part = fileOrBase64.split(';base64,');
        const contentType = part[0].split(':')[1];
        const raw = window.atob(part[1]);
        const rawLength = raw.length;
        const uInt8Array = new Uint8Array(rawLength);
        for (let i = 0; i < rawLength; ++i) {
          uInt8Array[i] = raw.charCodeAt(i);
        }
        blob = new Blob([uInt8Array], { type: contentType });
        fileName = `pasted_${Date.now()}.${contentType.split('/')[1] || 'jpg'}`;
      } else {
        // If it's a file, compress it first if it's large
        const compressed = fileOrBase64.size > 200 * 1024 ? await compressImage(fileOrBase64) : fileOrBase64;
        blob = compressed;
        fileName = fileOrBase64.name || `image_${Date.now()}.png`;
        
        // Need to read as base64 for Firestore fallback
        base64Data = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
      }

      // Priority 1: Firestore (app_files) for small files - very fast
      if (blob.size < 900 * 1024 && blob.type.startsWith('image/')) {
        try {
          console.log(`SmartUpload: Using Firestore for ${fileName} (${blob.size} bytes)`);
          const docRef = await addDoc(collection(db, 'app_files'), {
            name: fileName,
            type: blob.type,
            data: base64Data,
            created_at: new Date().toISOString()
          });
          return `db-file://${docRef.id}`;
        } catch (e) {
          console.warn('Firestore upload failed, falling back to Storage', e);
        }
      }

      // Priority 2: Storage
      console.log(`SmartUpload: Using Storage for ${fileName} (${blob.size} bytes)`);
      try {
        const storageRef = ref(storage, `${path}/${Date.now()}_${fileName.replace(/[^a-zA-Z0-9.]/g, '_')}`);
        await uploadBytes(storageRef, blob, { contentType: blob.type });
        return await getDownloadURL(storageRef);
      } catch (storageError: any) {
        console.warn(`Direct client-side Firebase Storage upload failed for ${fileName}. Trying robust server-side proxy fallback...`, storageError);
        try {
          const uploadFile = blob instanceof File ? blob : new File([blob], fileName, { type: blob.type });
          const formDataObj = new FormData();
          formDataObj.append('image', uploadFile);
          formDataObj.append('folder', path);
          
          const baseUrl = getApiBaseUrl();
          const proxyRes = await fetch(`${baseUrl}/api/upload-image`, {
            method: 'POST',
            credentials: 'include',
            body: formDataObj
          });
          
          if (proxyRes.ok) {
            const data = await proxyRes.json();
            if (data.success && data.url) {
              console.log("Server fallback upload successful!", data.url);
              return data.url;
            }
          }
          throw new Error('Server proxy upload failed or returned invalid response');
        } catch (fallbackError) {
          console.error("Both direct and proxy fallbacks failed for upload:", fallbackError);
          throw storageError;
        }
      }
    } catch (error) {
      console.error('Error in smartUpload:', error);
      return typeof fileOrBase64 === 'string' ? fileOrBase64 : '';
    }
  };

  const handleSaveProduct = async () => {
    if (!formData.name) {
      toast.error('O nome do produto é obrigatório');
      return;
    }
    setSubmitting(true);
    let isOperationFinished = false;

    // Timeout safety to prevent infinite loading state
    const timeoutId = setTimeout(() => {
      if (!isOperationFinished) {
        setSubmitting(false);
        toast.error('O salvamento está demorando mais que o esperado. Verifique sua conexão ou tente uma imagem menor.', { id: 'save-product-toast', duration: 5000 });
      }
    }, 90000); // Increased to 90s

    try {
      let imageUrl = imageUrlInput || editingProduct?.image_url || '';
      if (imageFile) {
        toast.loading('Enviando imagem principal...', { id: 'save-product-toast' });
        imageUrl = await smartUpload(imageFile, 'products');
      }

      let videoUrl = formData.video_url || '';
      if (productVideoFile) {
        toast.loading('Enviando vídeo do produto...', { id: 'save-product-toast' });
        videoUrl = await smartUploadVideo(productVideoFile, 'product_videos');
        setProductVideoFile(null);
      }

      toast.loading('Processando modelos...', { id: 'save-product-toast' });
      
        // Upload any base64 images in models
        const finalModels = await Promise.all(formData.models.map(async (m, idx) => {
          const technical_sheet_image = await smartUpload(m.technical_sheet_image, 'technical_sheets_img');
          const images = await Promise.all((m.images || []).map(async (img: string) => {
            return await smartUpload(img, 'model_images');
          }));
          
          return { ...m, technical_sheet_image, images };
        }));

      // Sanitize models to avoid undefined values which crash Firestore
      const sanitizedModels = finalModels.map(m => {
        const specs: any = {};
        if (m.technical_specs) {
          Object.keys(m.technical_specs).forEach(key => {
            const val = m.technical_specs[key];
            specs[key] = val !== undefined && val !== null ? String(val) : '';
          });
        }
        return {
          ...m,
          base_value: Number(m.base_value) || 0,
          pdf_url: m.pdf_url || '',
          parts_manual_url: m.parts_manual_url || '',
          video_url: m.video_url || '',
          images: m.images || [],
          technical_specs: specs
        };
      });

      const productData = {
        ...formData,
        models: sanitizedModels,
        image_url: imageUrl,
        video_url: videoUrl,
        image_zoom: formData.image_zoom || 1,
        show_banner: !!formData.show_banner,
        banner_message: formData.banner_message || '',
        updated_at: new Date().toISOString(),
      };

      const needsApproval = !isAdmin && !isManager;

      if (needsApproval) {
        toast.loading('Enviando para Fila de Aprovação (Encriptado)...', { id: 'save-product-toast' });
        const encryptedData = await CryptoService.encrypt(productData);
        
        await addDoc(collection(db, 'approval_queue'), {
          type: 'product_catalog',
          action: editingProduct ? 'update' : 'create',
          target_id: editingProduct?.id || '',
          entity_name: productData.name,
          data_encrypted: encryptedData,
          submitted_by_name: realProfile?.name || auth.currentUser?.email || 'Sistema',
          submitted_by_uid: auth.currentUser?.uid || '',
          status: 'pending',
          created_at: new Date().toISOString()
        });

        await AuditService.log(AuditAction.SYNC_PWA, `Enviou ${productData.name} para aprovação (Encriptado)`);
        toast.success('Solicitação enviada para aprovação do Administrador.', { id: 'save-product-toast' });
      } else {
        if (editingProduct) {
          await updateDoc(doc(db, 'products', editingProduct.id), productData);
          await AuditService.log(AuditAction.SYNC_PWA, `Atualizou produto: ${productData.name}`);
          toast.success('Produto atualizado com sucesso!', { id: 'save-product-toast' });
        } else {
          await addDoc(collection(db, 'products'), {
            ...productData,
            is_blocked: false,
            created_at: new Date().toISOString(),
          });
          await AuditService.log(AuditAction.SYNC_PWA, `Criou novo produto: ${productData.name}`);
          toast.success('Produto adicionado ao catálogo!', { id: 'save-product-toast' });
        }
      }

      isOperationFinished = true;
      clearTimeout(timeoutId);
      setIsDialogOpen(false);
      resetForm();
    } catch (error: any) {
      isOperationFinished = true;
      clearTimeout(timeoutId);
      console.error('Error saving product:', error);
      toast.error('Erro ao salvar produto: ' + (error.message || 'Erro desconhecido'), { id: 'save-product-toast' });
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ 
      name: '', 
      description: '', 
      category: '', 
      image_url: '',
      video_url: '', 
      pdf_url: '', 
      image_zoom: 1,
      show_banner: false,
      is_banner: false,
      banner_message: '',
      parts_manual_url: '',
      is_blocked: false,
      models: [] 
    });
    setImageFile(null);
    setImageUrlInput('');
    setEditingProduct(null);
  };

  const toggleBlock = async (product: Product) => {
    try {
      await updateDoc(doc(db, 'products', product.id), {
        is_blocked: !product.is_blocked
      });
      toast.info(product.is_blocked ? 'Produto desbloqueado' : 'Produto bloqueado');
    } catch (error: any) {
      toast.error('Erro ao alterar status: ' + error.message);
    }
  };

  const toggleBanner = async (product: Product) => {
    try {
      await updateDoc(doc(db, 'products', product.id), {
        show_banner: !product.show_banner
      });
      toast.success(product.show_banner ? 'Removido dos destaques' : 'Adicionado aos destaques do Dashboard');
    } catch (error: any) {
      toast.error('Erro ao alterar destaque: ' + error.message);
    }
  };

  const handleDelete = async () => {
    if (!productToDelete) return;
    const toastId = toast.loading('Movendo para Lixeira Segura...');
    try {
      // 1. Get full product data
      const prodSnap = await getDoc(doc(db, 'products', productToDelete.id));
      if (!prodSnap.exists()) throw new Error('Produto não encontrado');
      
      const prodData = prodSnap.data();

      // 2. Encrypt sensitive data (or whole object)
      const encryptedData = await CryptoService.encrypt(prodData);

      // 3. Move to trash_bin with metadata
      await addDoc(collection(db, 'trash_bin'), {
        original_id: productToDelete.id,
        collection: 'products',
        entity_name: productToDelete.name,
        entity_type: 'Produto/Catálogo',
        data_encrypted: encryptedData,
        deleted_at: new Date().toISOString(),
        deleted_by_name: profile?.name || user?.email || 'Sistema',
        deleted_by_uid: user?.uid || ''
      });

      // 4. Delete from main collection
      await deleteDoc(doc(db, 'products', productToDelete.id));
      
      await AuditService.log(AuditAction.DELETE_PRODUCT, `Moveu catálogo para lixeira: ${productToDelete.name}`);
      toast.success('Produto movido para a Lixeira Segura.', { id: toastId });
      setProductToDelete(null);
    } catch (error: any) {
      toast.error('Erro ao excluir: ' + error.message, { id: toastId });
    }
  };

  const handleIndicate = (product: Product) => {
    navigate('/indicacoes/nova', { state: { product_name: product.name } });
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData.items;
    let imageFound = false;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        imageFound = true;
        const file = items[i].getAsFile();
        if (file) {
          toast.loading('Processando imagem colada...', { id: 'paste-toast' });
          const compressed = await compressImage(file);
          setImageFile(compressed);
          toast.success('Imagem colada com sucesso!', { id: 'paste-toast' });
        }
      }
    }
    
    if (!imageFound) {
      const pastedText = e.clipboardData.getData('text');
      if (pastedText && (pastedText.startsWith('http') || pastedText.startsWith('data:image'))) {
        setImageUrlInput(fixGoogleDriveLink(pastedText));
        toast.success('Link de imagem colado!');
      }
    }
  };

  const handleModelGalleryPaste = async (e: React.ClipboardEvent, idx: number) => {
    const items = e.clipboardData.items;
    let imageFound = false;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        imageFound = true;
        const file = items[i].getAsFile();
        if (file) {
          try {
            toast.loading('Processando imagem colada...', { id: 'gallery-paste' });
            const url = await smartUpload(file, 'model_images');
            
            if (isModelEditOpen && editingModelData) {
              const currentImages = editingModelData.images || [];
              setEditingModelData({ ...editingModelData, images: [...currentImages, url] });
            } else {
              const newModels = formData.models.map((m, i) => {
                if (i === idx) {
                  const currentImages = m.images || [];
                  return { ...m, images: [...currentImages, url] };
                }
                return m;
              });
              setFormData({ ...formData, models: newModels });
            }
            toast.success('Imagem colada com sucesso!', { id: 'gallery-paste' });
          } catch (err) { 
            toast.error('Erro ao processar imagem colada'); 
          }
        }
      }
    }
    
    if (!imageFound) {
      const pastedText = e.clipboardData.getData('text');
      if (pastedText && pastedText.startsWith('http')) {
        const fixedUrl = fixGoogleDriveLink(pastedText);
        if (isModelEditOpen && editingModelData) {
          const currentImages = editingModelData.images || [];
          setEditingModelData({ ...editingModelData, images: [...currentImages, fixedUrl] });
        } else {
          const newModels = formData.models.map((m, i) => {
            if (i === idx) {
              const currentImages = m.images || [];
              return { ...m, images: [...currentImages, fixedUrl] };
            }
            return m;
          });
          setFormData({ ...formData, models: newModels });
        }
        toast.success('Link de imagem adicionado!');
      }
    }
  };

  const handleModelSheetPaste = async (e: React.ClipboardEvent, idx: number) => {
    const items = e.clipboardData.items;
    let imageFound = false;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        imageFound = true;
        const file = items[i].getAsFile();
        if (file) {
          try {
            toast.loading('Processando imagem colada...', { id: 'sheet-paste' });
            const url = await smartUpload(file, 'technical_sheets_img');
            
            if (isModelEditOpen && editingModelData) {
              setEditingModelData({ ...editingModelData, technical_sheet_image: url });
            } else {
              const newModels = formData.models.map((m, i) => 
                i === idx ? { ...m, technical_sheet_image: url } : m
              );
              setFormData({ ...formData, models: newModels });
            }
            toast.success('Imagem colada com sucesso!', { id: 'sheet-paste' });
          } catch (err) {
            toast.error('Erro ao processar imagem colada', { id: 'sheet-paste' });
          }
        }
      }
    }

    if (!imageFound) {
      const pastedText = e.clipboardData.getData('text');
      if (pastedText && pastedText.startsWith('http')) {
        const fixedUrl = fixGoogleDriveLink(pastedText);
        if (isModelEditOpen && editingModelData) {
          setEditingModelData({ ...editingModelData, technical_sheet_image: fixedUrl });
        } else {
          const newModels = formData.models.map((m, i) => 
            i === idx ? { ...m, technical_sheet_image: fixedUrl } : m
          );
          setFormData({ ...formData, models: newModels });
        }
        toast.success('Link de ficha técnica adicionado!');
      }
    }
  };

  const cleanTextForEngate = (text: string, isEngateProduct: boolean) => {
    if (!text) return text;
    let cleaned = text;
    if (isEngateProduct) {
      cleaned = cleaned.replace(/escavadeira\s+recomendada/gi, 'Pá Carregadeira');
      cleaned = cleaned.replace(/engate\s+rápido\s+recomendada/gi, 'Pá Carregadeira');
    }
    cleaned = cleaned.replace(/segurança,?\s*bloqueio\s+mecânico\s+secundário\s+com\s+trava\.?/gi, '');
    cleaned = cleaned.replace(/bloqueio\s+mecânico\s+secundário\s+com\s+trava\.?/gi, '');
    cleaned = cleaned.replace(/bloqueio\s+mecânico\s+secundário\.?/gi, '');
    cleaned = cleaned.replace(/segurança,?\s*bloqueio\s+mecânico\s+secundário\.?/gi, '');
    return cleaned.trim();
  };

  // Abre o arquivo direto, sem escolher ficha pelo nome do produto (usado no Manual de Peças)
  const openPlainFile = (url: string) => {
    if (!url) return;
    if (url.startsWith('db-file://')) {
      const openDbFile = async () => {
        const fileId = url.replace('db-file://', '');
        toast.loading('Abrindo documento...', { id: 'open-pdf' });
        try {
          const docSnap = await getDoc(doc(db, 'app_files', fileId));
          if (docSnap.exists()) {
            const fileData = docSnap.data();
            const base64Response = await fetch(fileData.data);
            const blob = await base64Response.blob();
            const blobUrl = URL.createObjectURL(blob);
            
            // Abre dentro do app, com botão de voltar (no celular, nova aba deixava a pessoa presa)
            abrirDocumento(blobUrl, fileData.name || 'Documento');
            
            toast.dismiss('open-pdf');
          } else {
            toast.error('Arquivo não encontrado no banco de dados.', { id: 'open-pdf' });
          }
        } catch (err) {
          console.error('Error opening DB file:', err);
          toast.dismiss('open-pdf');
          toast.error('Erro ao abrir arquivo.');
        }
      };
      openDbFile();
      return;
    }

    // Abre dentro do app, com botão de voltar. Link de sistema externo (Roder Vision) abre fora.
    abrirDocumento(url, 'Catálogo de peças');
  };

  const openPdf = (url: string, modelName?: string, productContext?: any, padrao?: { product: any; model: any; geral?: boolean }) => {
    // "Ver ficha" do card de UML/S/EX/VT, UML/EX/VT, BL2/EX/VT e UMM/EX/VT: a ficha individual aprovada.
    // O card principal dos trituradores (padrao.geral) continua com a ficha geral e o seletor de modelo.
    const individual = padrao && !padrao.geral ? chaveIndividualDoModelo(padrao.model) : null;
    if (individual) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      setFichaFae(individual);
      return;
    }
    const lowerUrl = (url || '').toLowerCase();
    const lowerModelName = (modelName || '').toLowerCase();
    const lowerViewingName = (viewingGallery?.name || '').toLowerCase();
    const lowerSelectedName = (selectedProductModels?.name || '').toLowerCase();
    
    // Context fields if present
    const lowerContextName = (productContext?.name || '').toLowerCase();
    const lowerContextCategory = (productContext?.category || '').toLowerCase();
    // Só o começo da descrição (que nomeia o próprio produto); o resto cita outros equipamentos (ex.: "use com engate rápido")
    const lowerContextDesc = (productContext?.description || '').toLowerCase().slice(0, 90);
    const lowerContextPdfUrl = (productContext?.pdf_url || '').toLowerCase();

    // Transportador radiocontrolado FAE RCU: o card do modelo abre a ficha do modelo (RCU 45, 55, 75 ou 120)
    // e o card principal abre o comparativo dos quatro. Implemento como "BL1/RCU55-125" não conta.
    const chaveRcu = chaveFichaRcu(modelName, url, productContext?.name, viewingGallery?.name, selectedProductModels?.name, productContext?.id);
    if (chaveRcu) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      setFichaRcu(chaveRcu);
      return;
    }

    // Destocador Roder DTH 240B: abre a ficha de 1 página (suporte e kit de destocador não entram)
    const isDestocadorDth = [lowerUrl, lowerModelName, lowerViewingName, lowerSelectedName, lowerContextName, lowerContextPdfUrl, (productContext?.id || '').toLowerCase()].some(t => ehDestocadorDth(t));
    if (isDestocadorDth) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      setIsFichaDestocadorOpen(true);
      return;
    }

    const containsLoaderTriturador = (str: string) => {
      const s = (str || '').toLowerCase();
      return (s.includes('triturador') && (s.includes('pá carregadeira') || s.includes('pa carregadeira') || s.includes('carregadeira') || s.includes('loader'))) ||
             s.includes('uml-ssl-vt') || s.includes('uml ssl vt') || s.includes('140 u pm') || s.includes('140-u-pm') || s.includes('uml_ssl_vt') || s.includes('140_u_pm');
    };
    // UML SSL VT 175 e DML SSLVT 150 têm ficha nova (PDF no padrão atual): abrem o PDF, não o visualizador antigo
    const modeloComFichaNova = /((uml|dml)[\s_-]*ssl|140[\s_-]*u[\s_-]*pm)/.test(`${lowerModelName} ${lowerUrl}`);
    // Fichas novas (17/12/2026) dos três modelos e a geral: abrem o visualizador novo, com abas
    const chaveFaePa = chaveFichaFaePa(`${lowerModelName} ${lowerUrl} ${padrao?.model?.name || ''}`);
    const isLoaderTriturador = !modeloComFichaNova && (containsLoaderTriturador(lowerUrl) ||
                               containsLoaderTriturador(lowerModelName) || 
                               containsLoaderTriturador(lowerViewingName) || 
                               containsLoaderTriturador(lowerSelectedName) ||
                               containsLoaderTriturador(lowerContextName) ||
                               containsLoaderTriturador(lowerContextCategory) ||
                               containsLoaderTriturador(lowerContextDesc) ||
                               containsLoaderTriturador(lowerContextPdfUrl) ||
                               (productContext?.id && (productContext.id.toLowerCase().includes('loader') || productContext.id.toLowerCase().includes('triturador_loader') || productContext.id.toLowerCase().includes('uml-ssl-vt') || productContext.id.toLowerCase().includes('140-u-pm'))));

    if (chaveFaePa || isLoaderTriturador) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      // Card principal (sem modelo): a ficha geral; cada modelo abre a sua. As quatro ficam nas abas.
      setFichaFaePa(chaveFaePa || 'geral');
      return;
    }

    if (false as boolean) {
      const targetModelName = modelName || selectedModel?.name || '';
      if (targetModelName) {
        const lower = targetModelName.toLowerCase();
        if (lower.includes('140') || lower.includes('pm 200') || lower.includes('200')) {
          setTrituradorLoaderFaeDefaultModel('fae-140-u-pm-200');
        } else if (lower.includes('dml')) {
          setTrituradorLoaderFaeDefaultModel('fae-dml-ssl-vt-150');
        } else {
          setTrituradorLoaderFaeDefaultModel('fae-uml-ssl-vt-175');
        }
      } else {
        setTrituradorLoaderFaeDefaultModel('fae-uml-ssl-vt-175');
      }
      setIsTrituradorLoaderFaeFichaOpen(true);
      return;
    }

    const containsHighTipKeyword = (str: string) => {
      const s = (str || '').toLowerCase();
      if (s.includes('prolongador') || s.includes('destocador')) return false;
      return s.includes('high tip') || 
             s.includes('high-tip') || 
             s.includes('high_tip') || 
             s.includes('hightip') || 
             s.includes('caçamba de alto') || 
             s.includes('cacamba de alto') || 
             s.includes('alto despejo') || 
             s.includes('vuelco alto') || 
             s.includes('despejo alto');
    };
    const isProlongador = lowerUrl.includes('prolongador') || 
                          lowerModelName.includes('prolongador') || 
                          lowerViewingName.includes('prolongador') || 
                          lowerSelectedName.includes('prolongador') || 
                          lowerContextName.includes('prolongador') || 
                          lowerContextCategory.includes('prolongador') || 
                          lowerContextDesc.includes('prolongador') || 
                          lowerContextPdfUrl.includes('prolongador') ||
                          lowerModelName.includes('pcr') ||
                          lowerSelectedName.includes('pcr') ||
                          lowerContextName.includes('pcr') ||
                          (productContext?.id && productContext.id.toLowerCase().includes('prolongador'));

    const isDestocador = lowerUrl.includes('destocador') || 
                         lowerModelName.includes('destocador') || 
                         lowerViewingName.includes('destocador') || 
                         lowerSelectedName.includes('destocador') || 
                         lowerContextName.includes('destocador') || 
                         lowerContextCategory.includes('destocador') || 
                         lowerContextDesc.includes('destocador') || 
                         lowerContextPdfUrl.includes('destocador');

    // Fichas novas da High Tip (PDF da Roder, 01/12/2026): abrem como PDF e valem mais que a tela antiga
    const fichaHighTipPdf = [lowerUrl, lowerContextPdfUrl, (padrao?.model?.pdf_url || '').toLowerCase()].some(u => u.includes('/catalogo/high-tip/') || u.includes('/catalogo/sucateira/'));
    const isHighTip = !fichaHighTipPdf && !isProlongador && !isDestocador && (
                      containsHighTipKeyword(lowerUrl) || 
                      containsHighTipKeyword(lowerModelName) || 
                      containsHighTipKeyword(lowerViewingName) || 
                      containsHighTipKeyword(lowerSelectedName) ||
                      containsHighTipKeyword(lowerContextName) ||
                      containsHighTipKeyword(lowerContextCategory) ||
                      containsHighTipKeyword(lowerContextDesc) ||
                      containsHighTipKeyword(lowerContextPdfUrl)
                    );
                      
    const containsEngateKeyword = (str: string) => {
      const s = (str || '').toLowerCase();
      return !ehEngateEscavadeira(s) && (s.includes('engate') || s.includes('hitch') || s.includes('coupler'));
    };
    const ehDhg = ehEngateEscavadeira(productContext?.id) || ehEngateEscavadeira(lowerContextName) || ehEngateEscavadeira(lowerContextPdfUrl) || ehEngateEscavadeira(lowerUrl) || ehEngateEscavadeira(lowerViewingName) || ehEngateEscavadeira(lowerSelectedName);
    const isEngate = !ehDhg && (containsEngateKeyword(lowerUrl) || 
                     containsEngateKeyword(lowerModelName) || 
                     containsEngateKeyword(lowerViewingName) || 
                     containsEngateKeyword(lowerSelectedName) ||
                     containsEngateKeyword(lowerContextName) ||
                     containsEngateKeyword(lowerContextCategory) ||
                     containsEngateKeyword(lowerContextDesc) ||
                     containsEngateKeyword(lowerContextPdfUrl) ||
                     !!(productContext?.id && (productContext.id.toLowerCase().includes('engate') || productContext.id.toLowerCase().includes('er-'))));

    const isEstufagem = isEstufagemProduct(lowerUrl) || 
                        isEstufagemProduct(lowerModelName) || 
                        isEstufagemProduct(lowerViewingName) || 
                        isEstufagemProduct(lowerSelectedName) ||
                        isEstufagemProduct(lowerContextName) ||
                        isEstufagemProduct(lowerContextCategory) ||
                        isEstufagemProduct(lowerContextDesc) ||
                        isEstufagemProduct(lowerContextPdfUrl) ||
                        !!(productContext?.id && (productContext.id.toLowerCase().includes('estufagem') || productContext.id.toLowerCase().includes('af-360')));

    const isCabecoteGmt = isCabecoteGmt035Product(lowerUrl) || 
                          isCabecoteGmt035Product(lowerModelName) || 
                          isCabecoteGmt035Product(lowerViewingName) || 
                          isCabecoteGmt035Product(lowerSelectedName) ||
                          isCabecoteGmt035Product(lowerContextName) ||
                          isCabecoteGmt035Product(lowerContextCategory) ||
                          isCabecoteGmt035Product(lowerContextDesc) ||
                          isCabecoteGmt035Product(lowerContextPdfUrl) ||
                          !!(productContext?.id && (productContext.id.toLowerCase().includes('gmt') || productContext.id.toLowerCase().includes('035')));

    const isCabecotePoda = !isCabecoteGmt && (
                          isCabecotePodaProduct(lowerUrl) || 
                          isCabecotePodaProduct(lowerModelName) || 
                          isCabecotePodaProduct(lowerViewingName) || 
                          isCabecotePodaProduct(lowerSelectedName) ||
                          isCabecotePodaProduct(lowerContextName) ||
                          isCabecotePodaProduct(lowerContextCategory) ||
                          isCabecotePodaProduct(lowerContextDesc) ||
                          isCabecotePodaProduct(lowerContextPdfUrl) ||
                          !!(productContext?.id && (productContext.id.toLowerCase().includes('gp150') || productContext.id.toLowerCase().includes('poda')))
                        );

    console.log('[DEBUG] openPdf routing check:', { 
      isEngate, 
      isHighTip, 
      isEstufagem,
      isCabecoteGmt,
      isCabecotePoda,
      lowerUrl, 
      lowerModelName, 
      lowerSelectedName, 
      lowerContextName, 
      contextId: productContext?.id 
    });

    const isSacadorProduct = (str?: string) => {
      if (!str) return false;
      const s = str.toLowerCase();
      return s.includes('sac-500') || s.includes('sac500') || s.includes('sacador');
    };

    const isSacador = isSacadorProduct(lowerUrl) || 
                      isSacadorProduct(lowerModelName) || 
                      isSacadorProduct(lowerViewingName) || 
                      isSacadorProduct(lowerSelectedName) ||
                      isSacadorProduct(lowerContextName) ||
                      isSacadorProduct(lowerContextCategory) ||
                      isSacadorProduct(lowerContextDesc) ||
                      isSacadorProduct(lowerContextPdfUrl) ||
                      !!(productContext?.id && (productContext.id.toLowerCase().includes('sac-500') || productContext.id.toLowerCase().includes('sacador')));

    if (isSacador) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      setIsSacadorSac500FichaOpen(true);
      return;
    }

    if (isCabecoteGmt) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      setIsCabecoteGmt035FichaOpen(true);
      return;
    }

    if (isCabecotePoda) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      setIsCabecotePodaFichaOpen(true);
      return;
    }

    if (isHighTip) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      setIsHighTipFichaOpen(true);
      return;
    }

    if (isEngate) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      setIsEngateRapidoFichaOpen(true);
      return;
    }

    // AFMC-280 (alimentador de forno) tem ficha PDF própria: não passa pela ficha geral das garras de estufagem
    const ehAlimentadorForno = /afmc/i.test(String(modelName || selectedModel?.name || ''));
    if (isEstufagem && !ehAlimentadorForno) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      // Determine default model to view
      const targetModelName = modelName || selectedModel?.name || '';
      if (targetModelName) {
        const lower = targetModelName.toLowerCase();
        if (lower.includes('360')) {
          setGarraEstufagemDefaultModel('af-360');
        } else if (lower.includes('400')) {
          setGarraEstufagemDefaultModel('af-400');
        } else if (lower.includes('af-600') || (lower.includes('600') && !lower.includes('giro') && !lower.includes('afg'))) {
          setGarraEstufagemDefaultModel('af-600');
        } else if (lower.includes('af-800') || (lower.includes('800') && !lower.includes('giro') && !lower.includes('afg'))) {
          setGarraEstufagemDefaultModel('af-800');
        } else if (lower.includes('afg-600') || (lower.includes('600') && (lower.includes('giro') || lower.includes('afg')))) {
          setGarraEstufagemDefaultModel('afg-600');
        } else if (lower.includes('afg-800') || (lower.includes('800') && (lower.includes('giro') || lower.includes('afg')))) {
          setGarraEstufagemDefaultModel('afg-800');
        } else {
          setGarraEstufagemDefaultModel('af-360');
        }
      } else {
        setGarraEstufagemDefaultModel('af-360');
      }
      setIsGarraEstufagemFichaOpen(true);
      return;
    }

    const ehFresa = isFresaProduct(url) || isFresaProduct(modelName) || isFresaProduct(viewingGallery?.name) || isFresaProduct(selectedProductModels?.name) || isFresaProduct(lowerContextName) || isFresaProduct(lowerContextCategory) || isFresaProduct(lowerContextDesc) || isFresaProduct(lowerContextPdfUrl);

    // "Ficha" do modelo sem ficha própria: a ficha padrão em PDF (o PDF do site fica num link dentro dela)
    // PDF próprio da Roder (ex.: GR600/GR800, GCR) vale mais que a ficha padrão automática
    // Só a ficha do MODELO conta (o link do produto costuma ser o catálogo da linha)
    // High Tip: o card principal abre a ficha completa (a do produto); o modelo abre a de uma página
    const linkHighTipPrincipal = padrao?.geral && fichaHighTipPdf && ehFichaPropria(padrao.product?.pdf_url) ? padrao.product.pdf_url : '';
    const linkProprio = linkHighTipPrincipal || (padrao
      ? (ehFichaPropria(padrao.model?.pdf_url) ? padrao.model.pdf_url : '')
      : (ehFichaPropria(url) ? url : ''));
    // Garra traçadora com ficha nova (GT 600X): abre a ficha pronta em vez da padrão automática
    // A ficha oficial das GT vale mais que qualquer link salvo no cadastro (a GT 400 tinha link do Drive, que pede login)
    const chaveGt = padrao ? chaveFichaGt(padrao.model?.name) : null;
    if (chaveGt) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      setFichaGt(chaveGt);
      return;
    }

    if (padrao && !ehFresa && !linkProprio) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      setFichaPadrao(padrao);
      return;
    }

    if (linkProprio) url = linkProprio;
    if (!url && !ehFresa) return;

    if (ehFresa) {
      if (selectedProductModels) {
        setSuspendedProductModels(selectedProductModels);
        setSelectedProductModels(null);
      }
      if (viewingGallery) {
        setSuspendedViewingGallery(viewingGallery);
        setViewingGallery(null);
      }
      const targetModelName = modelName || selectedModel?.name || '';
      if (targetModelName) {
        const lower = targetModelName.toLowerCase();
        if (lower.includes('150')) {
          setFresaSshDefaultModel('ssh-150');
        } else if (lower.includes('200')) {
          setFresaSshDefaultModel('ssh-200');
        } else if (lower.includes('225')) {
          setFresaSshDefaultModel('ssh-225');
        } else if (lower.includes('250')) {
          setFresaSshDefaultModel('ssh-250');
        } else {
          setFresaSshDefaultModel('ssh-150');
        }
      } else {
        setFresaSshDefaultModel('ssh-150');
      }
      setIsFresaSshFichaOpen(true);
      return;
    }
    
    if (url.startsWith('db-file://')) {
      const openDbFile = async () => {
        const fileId = url.replace('db-file://', '');
        toast.loading('Abrindo documento...', { id: 'open-pdf' });
        try {
          const docSnap = await getDoc(doc(db, 'app_files', fileId));
          if (docSnap.exists()) {
            const fileData = docSnap.data();
            const base64Response = await fetch(fileData.data);
            const blob = await base64Response.blob();
            const blobUrl = URL.createObjectURL(blob);
            
            // Abre dentro do app, com botão de voltar (no celular, nova aba deixava a pessoa presa)
            abrirDocumento(blobUrl, fileData.name || 'Documento');
            
            toast.dismiss('open-pdf');
          } else {
            toast.error('Arquivo não encontrado no banco de dados.', { id: 'open-pdf' });
          }
        } catch (err) {
          console.error('Error opening DB file:', err);
          toast.dismiss('open-pdf');
          toast.error('Erro ao abrir arquivo.');
        }
      };
      openDbFile();
      return;
    }

    // Standard URL - Use direct link to avoid popup blockers
    abrirDocumento(url, modelName ? `Ficha ${modelName}` : 'Ficha técnica');
  };

  const shareFile = async (url: string, fileName: string) => {
    if (!url) return;
    
    try {
      let shareData: ShareData = {
        title: fileName,
        text: `Confira o documento: ${fileName}`,
      };

      if (url.startsWith('db-file://')) {
        const fileId = url.replace('db-file://', '');
        toast.loading('Preparando arquivo para compartilhar...', { id: 'share-file' });
        const docSnap = await getDoc(doc(db, 'app_files', fileId));
        if (docSnap.exists()) {
          const fileData = docSnap.data();
          const response = await fetch(fileData.data);
          const blob = await response.blob();
          const file = new File([blob], `${fileName}.pdf`, { type: fileData.type || 'application/pdf' });
          
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            shareData.files = [file];
          } else {
            // Fallback for files if can't share directly
            const blobUrl = URL.createObjectURL(blob);
            window.open(blobUrl, '_blank');
            toast.info('Abra o arquivo e use a opção de compartilhar do seu navegador.', { id: 'share-file' });
            return;
          }
        }
      } else {
        shareData.url = url;
      }

      if (navigator.share) {
        await navigator.share(shareData);
        toast.dismiss('share-file');
      } else {
        // Fallback to WhatsApp link share
        const text = encodeURIComponent(`Confira o documento: ${fileName}\n${url}`);
        window.open(`https://wa.me/?text=${text}`, '_blank');
      }
    } catch (err) {
      console.error('Error sharing:', err);
      toast.error('Não foi possível compartilhar o arquivo.', { id: 'share-file' });
    }
  };

  const shareModelOnWhatsApp = async (productName: string, model: any) => {
    const productId = viewingGallery?.id || selectedProductModels?.id || model.productId;
    const finalProductName = productName || viewingGallery?.name || selectedProductModels?.name || 'Equipamento Roder';
    // Sem o link curto ainda: abre a janela do WhatsApp já no toque (senão o celular bloqueia),
    // mostra "Criando link..." no botão e espera o link ficar pronto. O link comprido só vai
    // se o servidor não responder em 8 segundos.
    let codigo = linksCurtosRef.current[`${productId}:${model.id}`] || linksCurtos[`${productId}:${model.id}`];
    let janela: Window | null = null;
    if (!codigo && productId) {
      janela = window.open('', '_blank');
      setCriandoLinkDe(model.id);
      codigo = await Promise.race([
        obterLinkCurto(productId, model.id),
        new Promise<null>(r => setTimeout(() => r(null), 8000)),
      ]) || undefined;
      setCriandoLinkDe(null);
    }
    const budgetUrl = codigo
      ? `https://roderindica.com/o/${codigo}`
      : `${window.location.origin}/pedido-orcamento?uid=${profile?.uid || user?.uid || ''}&pid=${productId || ''}&mid=${model.id || ''}`;

    // Mesmo texto e mesma foto do Consultor (src/lib/envioEquipamento.ts)
    const prodEnvio = { id: productId, name: finalProductName, image_url: (viewingGallery || selectedProductModels)?.image_url, models: [] as any[] };
    const text = textoEnvioModelo(prodEnvio, model, budgetUrl, finalProductName);

    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    // Foto + texto pelo menu de compartilhar do celular (a pessoa escolhe o WhatsApp). Se a foto ainda
    // não estiver pronta, espera até 6 segundos por ela. Se o aparelho não aceitar, vai só o texto.
    if (codigo) {
      const res = await compartilharModeloComFoto(prodEnvio, model, text);
      if (res !== 'indisponivel') { if (janela && !janela.closed) janela.close(); return; } // enviou ou fechou o menu sem escolher
    }
    if (janela && !janela.closed) janela.location.href = whatsappUrl;
    else window.open(whatsappUrl, '_blank');
  };

  const sharePartsManualOnWhatsApp = (productName: string, model: any) => {
    const manualUrl = model.parts_manual_url?.startsWith('db-file://') 
      ? '(Documento salvo no sistema)' 
      : (model.parts_manual_url || 'Não disponível');

    const text = `*RODER BRASIL - Manual de Peças*\n\n` +
      `*Equipamento:* ${productName}\n` +
      `*Modelo:* ${model.name}\n\n` +
      `*Link do Manual:* ${manualUrl}\n\n` +
      `_Enviado via RODER Indica_`;
    
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const fixGoogleDriveLink = (url: string) => {
    if (!url) return url;
    if (url.includes('drive.google.com')) {
      // Handle various Google Drive link formats
      const fileIdMatch = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
      if (fileIdMatch && fileIdMatch[1]) {
        // Use the 'view' endpoint which is the most compatible for mobile browsers
        return `https://drive.google.com/file/d/${fileIdMatch[1]}/view?usp=sharing`;
      }
    }
    return url;
  };

  // Troca a ficha do modelo por um PDF novo: o arquivo vai para o Storage com nome novo
  // (nunca por cima do antigo) e o link do modelo passa a apontar para ele ao salvar.
  const enviarFichaPdfDoModelo = async (file: File | undefined | null) => {
    if (!file || !editingModelData) return;
    const ehPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!ehPdf) { toast.error('Envie um arquivo PDF.'); return; }
    if (file.size > 50 * 1024 * 1024) { toast.error('O PDF é muito grande. O limite é 50MB.'); return; }
    try {
      setModelUploading(true);
      toast.loading('Enviando a ficha...', { id: 'ficha-pdf-modelo' });
      const storageRef = ref(storage, `technical_sheets/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`);
      await uploadBytes(storageRef, file, { contentType: 'application/pdf' });
      const url = await getDownloadURL(storageRef);
      setEditingModelData((atual: any) => ({ ...atual, pdf_url: url }));
      toast.success('Ficha nova enviada. Toque em Salvar para trocar o link.', { id: 'ficha-pdf-modelo' });
    } catch (err: any) {
      console.error('Erro ao enviar ficha PDF do modelo:', err);
      toast.error('Não consegui enviar o PDF. Tente de novo ou cole um link.', { id: 'ficha-pdf-modelo' });
    } finally {
      setModelUploading(false);
    }
  };

  const handleModelFileUpload = async (idx: number, file: File, field: 'pdf_url' | 'parts_manual_url') => {
    if (file.size > 50 * 1024 * 1024) {
      toast.error('O arquivo é muito grande. O limite é 50MB.');
      return;
    }

    let isFinished = false;
    const timeoutId = setTimeout(() => {
      if (!isFinished) {
        setModelUploading(false);
        toast.error('O upload está demorando muito. Tente um arquivo menor ou use um link do Google Drive.', { id: 'model-file-upload' });
      }
    }, 120000); // 120 seconds timeout for individual file upload

    try {
      setModelUploading(true);
      toast.loading('Enviando arquivo...', { id: 'model-file-upload' });
      
      const folder = field === 'pdf_url' ? 'technical_sheets' : 'parts_manuals';
      const storageRef = ref(storage, `${folder}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`);
      
      let url = '';
      try {
        // Try standard storage upload first
        await uploadBytes(storageRef, file, { contentType: file.type });
        url = await getDownloadURL(storageRef);
      } catch (storageError: any) {
        console.warn('Storage upload failed, trying Firestore fallback...', storageError);
        
        // Fallback for small files (< 1MB) using Firestore
        if (file.size < 1024 * 1024) {
          toast.loading('Usando método alternativo...', { id: 'model-file-upload' });
          const reader = new FileReader();
          const base64Promise = new Promise<string>((resolve, reject) => {
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          
          const base64Data = await base64Promise;
          const docRef = await addDoc(collection(db, 'app_files'), {
            name: file.name,
            type: file.type,
            data: base64Data,
            created_at: new Date().toISOString()
          });
          url = `db-file://${docRef.id}`;
        } else {
          throw storageError;
        }
      }
      
      const newModels = formData.models.map((m, i) => 
        i === idx ? { ...m, [field]: url } : m
      );
      setFormData({ ...formData, models: newModels });
      isFinished = true;
      clearTimeout(timeoutId);
      toast.success('Documento salvo com sucesso!', { id: 'model-file-upload' });
    } catch (error: any) {
      isFinished = true;
      clearTimeout(timeoutId);
      console.error('Error uploading model file:', error);
      let errorMessage = 'Erro ao carregar documento';
      if (error.code === 'storage/retry-limit-exceeded' || error.code === 'storage/unknown' || error.code === 'permission-denied') {
        errorMessage = 'Falha no servidor. Por favor, use um link do Google Drive como alternativa.';
      } else if (error.message) {
        errorMessage += ': ' + error.message;
      }
      toast.error(errorMessage, { id: 'model-file-upload' });
    } finally {
      setModelUploading(false);
    }
  };

  const importFromDrive = async (idx: number, url: string, field: 'pdf_url' | 'parts_manual_url') => {
    if (!url || !url.includes('drive.google.com')) {
      toast.error('O link fornecido não parece ser do Google Drive.');
      return;
    }

    const fileIdMatch = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
    if (!fileIdMatch || !fileIdMatch[1]) {
      toast.error('Não foi possível identificar o ID do arquivo no link.');
      return;
    }

    const fileId = fileIdMatch[1];
    
    try {
      setModelUploading(true);
      
      if (field === 'pdf_url') {
        toast.loading('Convertendo PDF para imagem leve...', { id: 'model-file-upload' });

        // Use our server-side proxy to avoid CORS issues
        const proxyUrl = `${getApiBaseUrl()}/api/proxy-thumbnail?fileId=${fileId}`;
        
        const response = await fetch(proxyUrl, { credentials: 'include' });
        if (!response.ok) {
          throw new Error('Não foi possível converter o arquivo. Verifique se o link está aberto para "Qualquer pessoa com o link".');
        }

        const blob = await response.blob();
        const fileName = `sheet_img_${fileId.substring(0, 8)}_${Date.now()}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg' });

        // Upload the image to Firebase Storage
        const storageRef = ref(storage, `technical_sheets_img/${Date.now()}_${fileName}`);
        await uploadBytes(storageRef, file, { contentType: 'image/jpeg' });
        const downloadUrl = await getDownloadURL(storageRef);
        
        const newModels = formData.models.map((m, i) => {
          if (i === idx) {
            return { ...m, [field]: url, technical_sheet_image: downloadUrl };
          }
          return m;
        });
        
        setFormData({ ...formData, models: newModels });
        toast.success('Arquivo convertido e salvo como imagem leve!', { id: 'model-file-upload' });
      } else {
        // For Manual de Peças, we want the FULL PDF imported to our cloud
        toast.loading('Importando Manual de Peças completo para a Nuvem RODER...', { id: 'model-file-upload' });

        const proxyUrl = `${getApiBaseUrl()}/api/proxy-drive?fileId=${fileId}`;
        const response = await fetch(proxyUrl, { credentials: 'include' });
        if (!response.ok) {
          throw new Error('Não foi possível baixar o manual completo. Verifique se o link está aberto para "Qualquer pessoa com o link".');
        }

        const blob = await response.blob();
        const fileName = `manual_${fileId.substring(0, 8)}_${Date.now()}.pdf`;
        const file = new File([blob], fileName, { type: 'application/pdf' });

        // Upload the PDF to Firebase Storage
        const storageRef = ref(storage, `parts_manuals/${Date.now()}_${fileName}`);
        await uploadBytes(storageRef, file, { contentType: 'application/pdf' });
        const downloadUrl = await getDownloadURL(storageRef);
        
        const newModels = formData.models.map((m, i) => 
          i === idx ? { ...m, [field]: downloadUrl } : m
        );
        
        setFormData({ ...formData, models: newModels });
        toast.success('Manual de Peças importado com sucesso para a Nuvem RODER!', { id: 'model-file-upload' });
      }
    } catch (error: any) {
      console.error('Error importing from Drive:', error);
      toast.error('Erro ao importar: ' + (error.message || 'Verifique as permissões do link.'), { id: 'model-file-upload' });
    } finally {
      setModelUploading(false);
    }
  };

  const handleModelImagesUpload = async (idx: number, files: FileList) => {
    try {
      const totalFiles = files.length;
      toast.loading(`Processando ${totalFiles} imagens...`, { id: 'upload-toast' });
      
      const uploadPromises = Array.from(files).map(async (file) => {
        return await smartUpload(file, 'model_images');
      });

      const urls = await Promise.all(uploadPromises);
      
      if (isModelEditOpen && editingModelData) {
        const currentImages = editingModelData.images || [];
        setEditingModelData({ ...editingModelData, images: [...currentImages, ...urls] });
      } else {
        const newModels = formData.models.map((m, i) => {
          if (i === idx) {
            const currentImages = m.images || [];
            return { ...m, images: [...currentImages, ...urls] };
          }
          return m;
        });
        setFormData({ ...formData, models: newModels });
      }
      
      toast.success(`${urls.length} imagens adicionadas!`, { id: 'upload-toast' });
    } catch (error: any) {
      console.error('Error processing model images:', error);
      toast.error('Erro ao processar imagens', { id: 'upload-toast' });
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  };

  const handleSaveModel = async () => {
    if (!editingModelData || editingModelIndex === null) return;

    if (isEditingFromProductDialog) {
      setSubmitting(true);
      try {
        // We are editing a model within the Product Edit Dialog (formData state)
        
        // Upload any base64 images that might have been added to editingModelData
        toast.loading('Processando imagens do modelo...', { id: 'save-model-mini' });
        const technical_sheet_image = await smartUpload(editingModelData.technical_sheet_image, 'technical_sheets_img');
        const images = await Promise.all((editingModelData.images || []).map(async (img: string) => {
          return await smartUpload(img, 'model_images');
        }));
        
        let video_url = editingModelData.video_url || '';
        if (modelVideoFile) {
          toast.loading('Processando vídeo do modelo...', { id: 'save-model-mini' });
          video_url = await smartUploadVideo(modelVideoFile, 'model_videos');
          setModelVideoFile(null);
        }

        const finalModelData = { 
          ...editingModelData, 
          technical_sheet_image, 
          images,
          video_url,
          image_zoom: editingModelData.image_zoom || 1
        };

        const newModels = [...formData.models];
        
        // Apply images to other selected models if any were selected
        if (applyImageToOtherModels.length > 0 && images.length > 0) {
          applyImageToOtherModels.forEach(modelId => {
            const idx = newModels.findIndex(m => m.id === modelId);
            if (idx !== -1) {
              if (!newModels[idx].images) newModels[idx].images = [];
              newModels[idx].images = [...new Set([...newModels[idx].images, ...images])];
            }
          });
        }

        newModels[editingModelIndex] = finalModelData;
        setFormData({ ...formData, models: newModels });
        setIsModelEditOpen(false);
        setApplyImageToOtherModels([]);
        toast.success('Alterações do modelo aplicadas!', { id: 'save-model-mini' });
      } catch (err: any) {
        console.error('Error applying model changes:', err);
        toast.error('Erro ao aplicar alterações: ' + (err.message || ''), { id: 'save-model-mini' });
      } finally {
        setSubmitting(false);
      }
    } else if (selectedProductModels || viewingGallery) {
      // We are editing a model directly from the Product View Dialog or Gallery View (Firestore update)
      const currentProduct = selectedProductModels || viewingGallery;
      if (!currentProduct) return;

      try {
        setSubmitting(true);
        toast.loading('Salvando alterações do modelo...', { id: 'save-model-toast' });
        
        // Upload any base64 images
        const technical_sheet_image = await smartUpload(editingModelData.technical_sheet_image, 'technical_sheets_img');
        const images = await Promise.all((editingModelData.images || []).map(async (img: string) => {
          return await smartUpload(img, 'model_images');
        }));

        // Upload video if selected
        let video_url = editingModelData.video_url || '';
        if (modelVideoFile) {
          video_url = await smartUploadVideo(modelVideoFile, 'model_videos');
          setModelVideoFile(null); // Clear after upload
        }
        
        const finalModelData = { 
          ...editingModelData, 
          technical_sheet_image, 
          images,
          video_url,
          image_zoom: editingModelData.image_zoom || 1
        };
        
        const newModels = [...(currentProduct.models || [])];
        
        // Apply images to other selected models
        if (applyImageToOtherModels.length > 0 && images.length > 0) {
          applyImageToOtherModels.forEach(modelId => {
            const idx = newModels.findIndex(m => m.id === modelId);
            if (idx !== -1) {
              if (!newModels[idx].images) newModels[idx].images = [];
              newModels[idx].images = [...new Set([...newModels[idx].images, ...images])];
            }
          });
        }

        newModels[editingModelIndex] = finalModelData;
        
        const productRef = doc(db, 'products', currentProduct.id);
        await updateDoc(productRef, { models: newModels });
        
        if (selectedProductModels) {
          setSelectedProductModels({ ...selectedProductModels, models: newModels });
        }
        if (viewingGallery) {
          setViewingGallery({ ...viewingGallery, models: newModels });
        }
        
        if (selectedModel?.id === editingModelData.id) {
          setSelectedModel(finalModelData);
        }
        
        setIsModelEditOpen(false);
        setApplyImageToOtherModels([]);
        toast.success('Modelo atualizado com sucesso!', { id: 'save-model-toast' });
      } catch (error: any) {
        console.error('Error updating model:', error);
        // Catch permission errors or other Firestore errors
        const errorMessage = error?.message || 'Erro desconhecido';
        toast.error(`Erro ao atualizar modelo: ${errorMessage}`, { id: 'save-model-toast' });
      } finally {
        setSubmitting(false);
      }
    }
  };

  useEffect(() => {
    // One-time fix for CFR 280 image requested by user
    if (user?.email === 'roderbrasil@gmail.com' && products.length > 0) {
      const fixCFRImage = async () => {
        const product = products.find(p => p.name === 'Carregador frontal');
        if (product && product.models) {
          const cfr280 = product.models.find(m => m.id === 'cfr-280');
          const targetImage = 'https://ais-dev-5iqoo2vhpig2v4eiflfmpf-239499535537.us-west2.run.app/api/attachments/B72A4E02-F4A7-4404-B3C5-0010E0C93E28/image_CFR-280.jpg';
          
          if (cfr280 && (!cfr280.images || cfr280.images.length === 0 || cfr280.images[0] !== targetImage)) {
            console.log('AdminFix: Updating CFR 280 image...');
            const updatedModels = product.models.map(m => 
              m.id === 'cfr-280' ? { ...m, images: [targetImage, ...(m.images || [])].slice(0, 5) } : m
            );
            try {
              await updateDoc(doc(db, 'products', product.id), { models: updatedModels });
              toast.info('Imagem do CFR 280 atualizada automaticamente.');
            } catch (err) {
              console.error('Error in admin fix:', err);
            }
          }
        }
      };
      fixCFRImage();
    }
  }, [user, products]);

  return (
    <Layout>
      {viewingGallery ? (
        <div className="flex flex-col min-h-screen bg-[#DDE1E6] -mx-4 -mb-4 md:-m-8">
          {/* Gallery Header - para logo abaixo do cabeçalho do app (antes ficava por baixo e cortava o título) */}
          <header style={{ top: 'var(--app-header-h, 0px)' }} className="sticky z-30 bg-white border-b border-border shadow-md p-3 md:p-4 flex items-center gap-3 md:gap-4">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setViewingGallery(null)}
              className="h-9 w-9 p-0 bg-slate-50 hover:bg-slate-100 rounded-full flex items-center justify-center shrink-0"
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <div className="flex flex-col min-w-0 flex-1">
              <h2 className="text-[12px] font-bold text-primary uppercase leading-tight tracking-widest truncate">Modelos</h2>
              <h1 className="text-lg md:text-2xl font-bold text-foreground uppercase tracking-tighter truncate">
                {viewingGallery.name}
              </h1>
            </div>
            
            {(isManager || isAdmin || user?.email === 'roderbrasil@gmail.com' || user?.email === 'roderindica@gmail.com') && (
              <Button 
                variant="outline" 
                size="sm" 
                className="h-9 gap-2"
                onClick={() => {
                  setFormData({
                    name: viewingGallery.name,
                    description: viewingGallery.description || '',
                    category: viewingGallery.category || '',
                    image_url: viewingGallery.image_url || '',
                    video_url: viewingGallery.video_url || '',
                    pdf_url: viewingGallery.pdf_url || '',
                    image_zoom: viewingGallery.image_zoom || 1,
                    show_banner: viewingGallery.show_banner || false,
                    banner_message: viewingGallery.banner_message || '',
                    parts_manual_url: viewingGallery.parts_manual_url || '',
                    is_banner: viewingGallery.is_banner || false,
                    is_blocked: viewingGallery.is_blocked || false,
                    models: viewingGallery.models || []
                  });
                  setEditingProduct(viewingGallery);
                  setIsDialogOpen(true);
                }}
              >
                <Edit className="h-4 w-4" />
                <span className="hidden sm:inline">Editar Produto</span>
              </Button>
            )}
          </header>

          {/* Models List - Compact Bento Style */}
          <div className="flex-1 px-6 py-4 md:px-3 md:py-6 max-w-[1440px] mx-auto w-full space-y-4 md:space-y-4">
            {viewingGallery.models?.map((model: any, idx: number) => {
              // Card B (aprovado pelo Jeferson): foto quadrada de tamanho fixo ao lado do nome,
              // máquina base em destaque e as características numa tabela limpa
              const todasSpecs: Record<string, any> = { ...(DEFAULT_FAE_SPECS[model.id] || {}), ...(model.technical_specs || {}) };
              const ehPa = isEngateProduct(viewingGallery?.name) || isEngateProduct(model.name) || (viewingGallery?.name || '').toLowerCase().includes('carregadeira') || (model.name || '').toLowerCase().includes('carregadeira');
              const maquinaBase = String(todasSpecs.maquina_base || '').trim();
              // A máquina base escrita no cadastro manda no rótulo: mini skidder é de trator, não de pá carregadeira
              const baseTrator = /trator/i.test(maquinaBase) && !/carregadeira/i.test(maquinaBase);
              const rotuloPotencia = baseTrator ? 'Potência do trator' : 'Pá Carregadeira';
              const specLabels: Record<string, string> = {
                          trator: rotuloPotencia,
                          peso: 'Peso Equipamento',
                          area_carga: 'Área Carga',
                          medida_a: 'Altura "A"',
                          medida_b: 'Largura Total "B"',
                          medida_c: 'Comprimento "C"',
                          medida_d: 'Medida "D"',
                          abertura_total: 'Abertura total da garra',
                          peso_do_equipamento: 'Peso Equipamento',
                          area_da_garra: 'Área da Garra',
                          capacidade_de_carga: 'Capacidade de Carga',
                          potencia_do_trator: rotuloPotencia,
                          diametro_corte: rotuloDiametroDoModelo(model, 'Ø Máx. Corte'),
                          diametro_max_corte: 'Ø Máx. Corte',
                          n_facas: 'Nº Facas',
                          acumulador: 'Acumulador',
                          carregadeira: 'Carregadeira',
                          escavadeira: 'Escavadeira',
                          pressao: 'Pressão',
                          vazao: 'Vazão',
                          vazão: 'Vazão',
                          peso_operacional: 'Peso Operacional(T)',
                          giro_360: 'Giro 360º ilimitado',
                          diametro_max_carga: 'Ø Máx. Carga',
                          comprimento_giro: 'Comprimento Giro',
                          diametro_max_trituracao: 'Ø Máx. Trituração',
                          tipo_dente: 'Tipo de Dente',
                          tipo_material: 'Tipo de Material',
                          trator_hp: 'Potência do Trator',
                          pto_rpm: 'Rotação da TDP',
                          largura_de_trabalho_mm: 'Largura de Trabalho',
                          largura_total_mm: 'Largura Total',
                          peso_kg: 'Peso',
                          diametro_do_rotor_mm: 'Diâmetro do Rotor',
                          diametro_max_de_trituracao_mm: 'Ø Máx. Trituração',
                          profundidade_max_de_trabalho_mm: 'Profundidade Máx.',
                          numero_de_dentes: 'Número de Dentes',
                          altura_total: 'Altura Total',
                          largura_total: 'Largura Total',
                          comprimento_util_garfo: 'Comprimento Útil do Garfo',
                          dimensoes: 'Dimensões Físicas',
                          capacidade_diametro: 'Capacidade Máx. Diâmetro',
                          volume: 'Volume',
                          escavadeira_cavaco: 'Escavadeira p/ cavaco',
                          escavadeira_areia: 'Escavadeira p/ areia',
                          rotator_compativel: 'Rotator compatível',
                          pressao_trabalho: 'Pressão de trabalho',
                          fluxo_oleo: 'Fluxo de óleo',
                          diametro_rachamento: 'Diâmetro máx. de rachamento',
                          altura_garra_aberta: 'Altura (garra aberta)',
                          peso_sem_rotator: 'Peso sem rotator',
                          peso_com_rotator: 'Peso com rotator',
                          diametro_max_tora: 'Diâmetro máx. de tora',
                          codigo_roder: 'Código Roder',
                          hidraulica: 'Hidráulica',
                          ...ROTULOS_DTH240B
                        };
              const order = [
                          'maquina_base', 'peso_do_equipamento', 'peso', 'peso_operacional',
                          'diametro_max_trituracao', 'diametro_max_de_trituracao_mm', 'diametro_max_corte', 'diametro_corte', 'comprimento_total', 'profundidade_trabalho',
                          'pressao', 'pressao_trabalho', 'vazao', 'vazão',
                          'instalacao_hidraulica', 'acionamento', 'tempo_de_ciclo', 'compatibilidade', 'seguranca', 'giro_360',
                          'n_facas', 'acumulador', 'area_carga', 'area_da_garra', 
                          'abertura_maxima', 'diametro_minimo', 'carregadeira',
                          'escavadeira', 'potencia_do_trator', 
                          'capacidade_de_carga', 'capacidade_carga',
                          'altura_total', 'largura_total', 'comprimento_util_garfo',
                          'dimensoes', 'capacidade_diametro', 'tipo_dente', 'tipo_material'
                        ];
              const linhas = Object.entries(todasSpecs)
                .filter(([key, value]) => {
                  if (key.toLowerCase() === 'maquina_base' || key.toLowerCase() === 'observacao') return false;
                  if (viewingGallery?.name === 'Mini Skidder') {
                    const excluded = ['diametro_corte', 'sabre', 'corrente', 'motor', 'peso_operacional'];
                    if (excluded.some(ex => key.toLowerCase().includes(ex))) return false;
                  }
                  return value && String(value).trim() !== '' && String(value).trim() !== '-';
                })
                .sort(([a], [b]) => {
                  const idxA = order.indexOf(a.toLowerCase());
                  const idxB = order.indexOf(b.toLowerCase());
                  if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                  return (idxA !== -1 ? -1 : (idxB !== -1 ? 1 : a.localeCompare(b)));
                })
                .slice(0, 12)
                .map(([key, value]: any) => {
                  let v = String(value);
                  const k = key.toLowerCase();
                  const lv = v.toLowerCase();
                  if ((k.includes('peso') || k.includes('capacidade')) && !k.includes('operacional') && !k.includes('diametro') && !lv.includes('kg') && !lv.includes('ton') && !lv.includes('cm')) v += ' kg';
                  if ((k.includes('medida') || k.includes('abertura') || (k.includes('diametro') && !k.includes('capacidade')) || k.includes('altura') || k.includes('largura') || k.includes('comprimento')) && !k.includes('dimensoes') && !lv.includes('mm') && !lv.includes('cm')) v += ' mm';
                  if ((k.includes('pressao') || k.includes('pressão')) && !lv.includes('bar')) v += ' bar';
                  if ((k.includes('vazao') || k.includes('vazão')) && !lv.includes('l/min') && !lv.includes('lmin')) v += ' L/min';
                  const ehTrituradorFaePa = /^fae-(uml-ssl|dml-ssl|140-u)/.test(String(model.id || ''));
                  const rotuloLinha = (k === 'motor' && ehTrituradorFaePa) ? 'Motor hidráulico do triturador' : (specLabels[k] || key.replace(/_/g, ' '));
                  return { key, label: rotuloLinha, value: v, destaque: k === 'giro_360' };
                });
              const pecasUrl = model.parts_manual_url || viewingGallery?.parts_manual_url || '';
              const temEntrega = ['fae-uml-ex-vt', 'fae-uml-s-ex-vt', 'fae-umm-ex-vt'].includes(model.id?.toLowerCase());
              const botaoSec = "flex-1 min-w-0 h-11 md:h-12 px-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold shadow-sm rounded-lg flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-1.5 !text-[11px] md:!text-sm leading-none";
              return (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                key={model.id || `gallery-model-${idx}`}
                className="bg-white rounded-2xl border border-border shadow-sm p-3 md:p-5"
              >
                <div className="flex gap-3 md:gap-5 items-center">
                  {/* Foto: quadro quadrado fixo, a máquina inteira aparece (sem cortar as laterais) */}
                  <div className="relative w-28 h-28 sm:w-32 sm:h-32 md:w-48 md:h-48 shrink-0 rounded-xl border border-slate-100 bg-white overflow-hidden">
                    {model.images && model.images.length > 0 ? (
                      <ImageCarousel
                        images={model.images}
                        zoom={model.image_zoom || 1}
                        objectFit="contain"
                        onClick={() => {
                          setLightboxImages(model.images);
                          setLightboxTitle(model.name);
                          setIsLightboxOpen(true);
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
                        <Package className="h-8 w-8 md:h-11 md:w-11" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1">
                      <h3 className="!text-xl md:!text-3xl font-black text-slate-900 tracking-tight uppercase leading-tight break-words min-w-0">
                        {model.name}
                      </h3>
                      {(isManager || isAdmin) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0 text-muted-foreground hover:text-primary"
                          onClick={() => {
                            const modelIndex = viewingGallery.models?.findIndex((m: any) => m.id === model.id);
                            if (modelIndex !== undefined && modelIndex !== -1) {
                              setEditingModelData({ ...model });
                              setEditingModelIndex(modelIndex);
                              setIsEditingFromProductDialog(false);
                              setIsModelEditOpen(true);
                            }
                          }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    {maquinaBase && (
                      <div className="mt-1.5">
                        <p className="!text-[10px] md:!text-xs font-bold uppercase tracking-widest text-slate-500 leading-none">{ehPa && !baseTrator ? 'Pá carregadeira' : (baseTrator ? 'Trator' : 'Máquina base')}</p>
                        <p className="!text-base md:!text-xl font-black text-primary leading-tight mt-0.5 break-words">{maquinaBase}</p>
                      </div>
                    )}
                    {todasSpecs.observacao && (
                      <p className="mt-2 !text-[11px] md:!text-sm leading-snug text-slate-600 border-l-2 border-amber-400 pl-2">
                        <span className="font-bold">Observação:</span> {String(todasSpecs.observacao)}
                      </p>
                    )}
                    {/* Vídeo fora da foto: em cima dela tampava o equipamento */}
                    {model.video_url && (
                      <button
                        type="button"
                        onClick={() => abrirDocumento(model.video_url, `${model.name} · vídeo`)}
                        className="mt-2 h-9 pl-2.5 pr-3 rounded-full bg-[#FF0000] text-white text-xs md:text-sm font-bold flex items-center gap-1.5 shadow-sm active:scale-95"
                      >
                        <Play className="h-3.5 w-3.5 fill-white" /> Ver vídeo
                      </button>
                    )}
                    {!isExternalSeller && typeof model.base_value === 'number' && model.base_value > 0 ? (
                      <p className="font-bold text-slate-700 !text-sm md:!text-lg mt-1">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(model.base_value)}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Características */}
                {linhas.length > 0 && (
                  <div className="mt-3 border-t border-slate-100 md:grid md:grid-cols-2 md:gap-x-8">
                    {linhas.map(l => (
                      <div key={l.key} className="flex items-baseline justify-between gap-3 py-2 border-b border-slate-100">
                        <span className={cn("!text-[13px] md:!text-sm shrink-0 max-w-[55%]", l.destaque ? "text-orange-700 font-bold" : "text-slate-500")}>{l.label}</span>
                        <span className={cn("!text-[13px] md:!text-sm font-bold text-right break-words min-w-0", l.destaque ? "text-orange-600" : "text-slate-900")}>{l.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Botões: Peças e Entrega só aparecem quando existem */}
                <div className="flex gap-1.5 md:gap-2.5 mt-3">
                  <Button
                    size="sm"
                    className={cn(botaoSec, "border-[#128C7E]/30 text-[#075E54]")}
                    onClick={() => shareModelOnWhatsApp(viewingGallery?.name || '', model)}
                    disabled={criandoLinkDe === model.id}
                  >
                    {criandoLinkDe === model.id ? <Loader2 className="!h-4 !w-4 animate-spin" /> : <MessageCircle className="!h-4 !w-4" />}
                    <span>{criandoLinkDe === model.id ? 'Criando link...' : 'WhatsApp'}</span>
                  </Button>
                  {/* Toda ficha abre: a própria quando existe, senão a ficha padrão em PDF */}
                  <Button
                    size="sm"
                    className={botaoSec}
                    onClick={() => openPdf(model.pdf_url || viewingGallery?.pdf_url || '', model.name, viewingGallery, { product: viewingGallery, model })}
                  >
                    <FileText className="!h-4 !w-4 text-red-500" />
                    <span>Ficha</span>
                  </Button>
                  {pecasUrl && (
                    <Button
                      size="sm"
                      className={botaoSec}
                      onClick={() => openPlainFile(pecasUrl)}
                      title="Catálogo de peças"
                    >
                      <Package className="!h-4 !w-4 text-orange-500" />
                      <span>Peças</span>
                    </Button>
                  )}
                  {temEntrega && (
                    <Button
                      size="sm"
                      className={cn(botaoSec, "border-amber-500/30 text-amber-700 bg-amber-500/5")}
                      onClick={() => {
                        setSelectedModel(model);
                        setIsTechnicalDeliveryOpen(true);
                      }}
                    >
                      <ClipboardCheck className="!h-4 !w-4 text-amber-500" />
                      <span>Entrega</span>
                    </Button>
                  )}
                  <Button
                    size="sm"
                    className="flex-[1.5] min-w-0 h-11 md:h-12 bg-[#25D366] hover:bg-[#128C7E] text-white font-black uppercase shadow-sm rounded-lg !text-sm md:!text-lg"
                    onClick={() => {
                      const fullName = `${viewingGallery.name} ${model.name}`;
                      navigate('/indicacoes/nova', { state: { product_name: fullName } });
                    }}
                  >
                    Indicar
                  </Button>
                </div>
              </motion.div>
              );
            })}

            {/* Seção Informativa de Engate Rápido */}
            {isEngateProduct(viewingGallery.name) && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-8 mt-6 shadow-sm space-y-6">
                <div className="flex flex-col md:flex-row items-center justify-between border-b border-slate-100 pb-5 gap-4">
                  <div className="flex items-center gap-3">
                    <img 
                      src={RODER_LOGO_BASE64} 
                      alt="Logo Roder" 
                      className="h-10 object-contain" 
                      referrerPolicy="no-referrer"
                    />
                    <div className="border-l border-slate-200 pl-3">
                      <h3 className="text-md font-extrabold text-slate-900 tracking-tight uppercase leading-none">
                        Engate Rápido Hidráulico
                      </h3>
                      <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider block mt-1">Tecnologia e Performance Sob Medida</span>
                    </div>
                  </div>
                  <div className="bg-orange-500/10 border border-orange-500/20 px-3 py-1 rounded-full text-[10px] md:text-xs font-bold text-orange-600 uppercase tracking-wide">
                    Produto 100% Personalizado
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
                  <div className="lg:col-span-7 space-y-4 text-slate-700 text-xs md:text-sm leading-relaxed">
                    <p className="text-justify">
                      O <strong>Engate Rápido Hidráulico Roder para pás carregadeiras</strong> é um equipamento de alta performance e robustez projetado e fabricado exclusivamente sob medida para cada marca e modelo de máquina. Como cada pá carregadeira possui dimensões únicas de pinos de acoplamento e largura interna de braço de elevação, o dimensionamento personalizado é fundamental para garantir a perfeita compatibilidade mecânica e segurança física absoluta.
                    </p>
                    <p className="text-justify">
                      Com o engate rápido Roder, o operador realiza o engate e desengate de implementos (como a caçamba original de terra, garfo pallet de carregamento, conchas High Tip, garras e outros) em menos de 30 segundos, sem a necessidade de sair de dentro da cabine, otimizando os tempos de ciclo e aumentando drasticamente a produtividade logística da sua operação.
                    </p>
                  </div>

                  <div className="lg:col-span-5 bg-slate-50 rounded-xl p-4 md:p-6 border border-slate-150 space-y-4">
                    <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-2">
                      <span className="w-2 h-2 bg-orange-500 rounded-full"></span> Vantagens de Operação
                    </h4>
                    <ul className="space-y-3 text-xs text-slate-600">
                      <li className="flex items-start gap-2.5">
                        <span className="text-emerald-500 font-extrabold">✓</span>
                        <span><strong>Segurança Física:</strong> Acoplamento rígido de alta resistência projetado sob medida para garantir estabilidade total da operação.</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="text-emerald-500 font-extrabold">✓</span>
                        <span><strong>Agilidade na Troca:</strong> Substituição rápida de acessórios sem esforço físico do operador.</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="text-emerald-500 font-extrabold">✓</span>
                        <span><strong>Instalação Roder:</strong> A Roder fornece junto ao orçamento a instalação completa da linha hidráulica extra na pá carregadeira do cliente.</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Highlight Panel: Hydraulic Variations */}
                <div className="bg-slate-900 text-white rounded-xl p-4 md:p-6 border border-slate-800 shadow-md">
                  <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-3">
                    <div className="bg-orange-500 p-1.5 rounded-lg shrink-0">
                      <span className="block w-4 h-4 border-2 border-white rounded-full" />
                    </div>
                    <div>
                      <h4 className="text-xs md:text-sm font-black text-white uppercase tracking-tight leading-none">
                        Destaque Importante: Instalações Hidráulicas Extras
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-1">Configure o fluxo hidráulico ideal para o seu conjunto de implementos</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 text-xs leading-relaxed">
                    <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-2">
                      <span className="text-[10px] font-bold text-orange-400 uppercase tracking-widest block">Variação de 3ª Função</span>
                      <h5 className="text-sm font-black text-white uppercase">3ª Função Padrão (2 Vias)</h5>
                      <p className="text-slate-300">
                        Indicada para o acoplamento do cilindro hidráulico do próprio engate rápido. É a configuração padrão recomendada para operações que utilizam implementos fixos (ou sem cilindro próprio de abre/fecha), tais como:
                      </p>
                      <ul className="list-disc list-inside text-[11px] text-slate-400 space-y-1 pl-1">
                        <li>Caçamba original de terra</li>
                        <li>Garfo pallet para carregamento</li>
                        <li>Garras e garras de estufagem fixas (AF)</li>
                      </ul>
                    </div>

                    <div className="bg-slate-950 p-4 rounded-lg border border-orange-500/20 space-y-2">
                      <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest block">Variação de 3ª e 4ª Funções</span>
                      <h5 className="text-sm font-black text-white uppercase">3ª e 4ª Funções Extras (4 Vias)</h5>
                      <p className="text-slate-300">
                        Necessária para equipamentos rotativos com giro hidráulico ou com múltiplos acionamentos mecânicos paralelos. Essa configuração permite realizar o giro do implemento e, simultaneamente, o movimento de abertura/fechamento das garras:
                      </p>
                      <ul className="list-disc list-inside text-[11px] text-slate-400 space-y-1 pl-1">
                        <li>Garras de estufagem com giro hidráulico (AFG)</li>
                        <li>Carregadores frontais rotativos</li>
                        <li>Implementos ativos com acionamentos extras</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Orientação para os Vendedores */}
                <div className="bg-orange-500/10 border border-orange-500/20 text-orange-800 dark:text-orange-200 p-5 rounded-xl text-xs leading-relaxed flex items-start gap-3 mt-4">
                  <span className="text-lg shrink-0">⚠️</span>
                  <div>
                    <strong>ORIENTAÇÃO PARA OS VENDEDORES:</strong> É de responsabilidade dos vendedores buscar com o cliente as informações completas da máquina (marca, modelo e ano exato), além de solicitar fotos e vídeos para enviar ao setor técnico da Roder. Se o cliente for adquirir um implemento Roder que possua giro (como o Carregador Frontal ou Garras AFG), o orçamento comercial deve contemplar a instalação de <strong>3ª e 4ª funções extras</strong> na máquina para permitir o perfeito acionamento do sistema.
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer indicator */}
          <div className="py-12 text-center text-muted-foreground text-sm border-t border-dashed border-border mt-10">
            <p>Fim da lista de modelos para {viewingGallery.name}.</p>
            <Button 
              variant="link" 
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="text-primary font-bold mt-2"
            >
              Voltar ao topo
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 md:space-y-8">
          {/* Sticky Header Container - Offset by Layout header height on mobile */}
          <div className="sticky top-[80px] md:top-0 z-20 bg-background/95 backdrop-blur-md pt-2 pb-4 -mx-4 px-4 border-b border-border shadow-sm md:static md:bg-transparent md:backdrop-blur-none md:p-0 md:m-0 md:border-none md:shadow-none">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 md:w-12 md:h-12 bg-white rounded-lg flex items-center justify-center p-1 shadow-sm border border-border">
                    <img 
                      src="https://roderbrasil.com.br/wp-content/uploads/2024/05/favicon.png" 
                      alt="Logo" 
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div>
                    <h1 className="text-xl md:text-2xl font-bold text-foreground leading-tight">Catálogo de Equipamentos</h1>
                    <p className="text-[10px] md:text-sm text-muted-foreground hidden xs:block">Linha completa Roder.</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex gap-2">
                    <Button 
                      variant="outline"
                      onClick={() => setIsEstudosComparativosOpen(true)}
                      className="border-amber-600 text-amber-700 bg-amber-50/50 hover:bg-amber-100/80 h-9 px-3 text-xs md:h-10 md:px-4 md:text-sm font-bold flex items-center gap-1.5 shadow-xs transition-all"
                      title="Central de Estudos Técnicos & Comparativos Comerciais"
                    >
                      <FileText className="h-4 w-4 text-amber-600" /> <span className="hidden sm:inline">Estudos & Comparativos</span><span className="sm:hidden">Estudos</span>
                    </Button>
                    {(isAdmin || isManager) && (
                      <>
                        <Button 
                          variant="outline"
                          onClick={() => {
                            const newestProduct = products[0]?.name || '';
                            setAnnouncementEquipment(newestProduct);
                            setIsAnnouncementOpen(true);
                          }} 
                          className="border-green-600 text-green-600 hover:bg-green-50 h-9 px-3 text-xs md:h-10 md:px-4 md:text-sm font-semibold flex items-center gap-1.5"
                        >
                          <Megaphone className="h-4 w-4" /> <span className="hidden xs:inline">Anunciar Novidades</span>
                        </Button>
                        <Button 
                          onClick={() => { resetForm(); setIsDialogOpen(true); }} 
                          className="bg-primary hover:bg-primary/90 text-primary-foreground h-9 px-3 text-xs md:h-10 md:px-4 md:text-sm"
                        >
                          <Plus className="h-4 w-4 mr-1 md:mr-2" /> <span className="hidden xs:inline">Novo Produto</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {filtroMaquina && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#111] text-white px-3 py-2">
                  <span className="text-sm font-bold">Equipamentos para <span className="text-[#facc15]">{NOME_MAQUINA[filtroMaquina]}</span></span>
                  <button type="button" onClick={() => setFiltroMaquina(null)} className="h-8 px-3 rounded-lg bg-white/10 text-xs font-bold">Ver todos</button>
                </div>
              )}
              <div className="flex flex-col md:flex-row gap-2 items-center">
                <div className="relative w-full md:max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input 
                    placeholder="Buscar equipamento ou modelo..." 
                    className="pl-10 pr-10 h-9 md:h-11 bg-background border-border"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1 rounded-full hover:bg-muted"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Seletor de Modo de Visualização (Apenas Computador) */}
                <div className="hidden md:flex items-center bg-muted/60 rounded-xl p-1 border border-border/80 md:ml-2 flex-shrink-0">
                  <Button
                    variant={viewMode === 'card' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => changeViewMode('card')}
                    className={cn(
                      "h-8 text-xs px-3 gap-1.5 font-bold rounded-lg transition-all",
                      viewMode === 'card' ? "shadow-xs bg-background text-foreground border border-border/50" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5 text-primary" />
                    <span>Card</span>
                  </Button>
                  <Button
                    variant={viewMode === 'list' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => changeViewMode('list')}
                    className={cn(
                      "h-8 text-xs px-3 gap-1.5 font-bold rounded-lg transition-all",
                      viewMode === 'list' ? "shadow-xs bg-background text-foreground border border-border/50" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <List className="h-3.5 w-3.5 text-primary" />
                    <span>Lista</span>
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  {(isAdmin || isManager) && (
                    <Button 
                      variant="outline"
                      onClick={() => { 
                        resetForm(); 
                        setFormData(prev => ({ ...prev, name: 'Nova Família' }));
                        setIsDialogOpen(true); 
                      }} 
                      className="flex-1 md:flex-none border-primary text-primary hover:bg-primary/5 h-9 px-3 text-[10px] md:h-10 md:px-4 md:text-xs"
                    >
                      <Layers className="h-4 w-4 mr-1 md:mr-2" /> <span>Nova Família</span>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <DndContext 
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext 
              items={products.map(p => p.id)}
              strategy={rectSortingStrategy}
            >
              <div className={cn(
                viewMode === 'list' 
                  ? "flex flex-col gap-4 w-full" 
                  : cn(
                      "grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4",
                      isHelperOpen ? "lg:grid-cols-2 xl:grid-cols-3" : "lg:grid-cols-3 xl:grid-cols-4"
                    )
              )}>
                {products
                  .filter(p => !p.is_blocked || isManager || isAdmin || isMarketing)
                  .filter(p => 
                    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                    p.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    p.category.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .filter(p => !filtroMaquina || maquinasDoProduto(p).has(filtroMaquina))
                  .map((product) => (
                    <SortableProductCard 
                      key={product.id}
                      product={product}
                      isManager={isManager}
                      isAdmin={isAdmin}
                      isMarketing={isMarketing}
                      searchTerm={searchTerm}
                      isExternalSeller={isExternalSeller}
                      openPdf={openPdf}
                      user={user}
                      animationType={animationType}
                      viewMode={viewMode}
                      onEdit={handleEdit}
                      onToggleBlock={toggleBlock}
                      onToggleBanner={toggleBanner}
                      onDelete={(id: string, name: string) => setProductToDelete({id, name})}
                      onSelectModels={(product: Product) => {
                        setViewingGallery(product);
                      }}
                      onOpenLightbox={(images: string[], title: string) => {
                        setLightboxImages(images);
                        setLightboxTitle(title);
                        setIsLightboxOpen(true);
                      }}
                      onOpenDigitalSelection={(product: Product) => {
                        setIsHighTipSelectorOpen(true);
                      }}
                      onIndicate={handleIndicate}
                    />
                  ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      )}

        <Dialog open={!!selectedProductModels} onOpenChange={(open) => !open && setSelectedProductModels(null)}>
          <DialogContent className="bg-card border-border text-card-foreground sm:max-w-[98vw] lg:max-w-[1300px] w-full max-h-[95vh] overflow-hidden flex flex-col p-0 shadow-2xl">
            <DialogHeader className="p-6 border-b border-border bg-muted/30 relative">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Package className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold">{selectedProductModels?.name}</DialogTitle>
                  <DialogDescription className="text-muted-foreground">Selecione um modelo para ver detalhes técnicos.</DialogDescription>
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                className="absolute right-4 top-4 h-10 w-10 rounded-full hover:bg-muted"
                onClick={() => setSelectedProductModels(null)}
              >
                <Plus className="h-6 w-6 rotate-45" />
              </Button>
            </DialogHeader>
            
            <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
              {/* Models List */}
              <div className={cn(
                "w-full md:w-[320px] border-r border-border overflow-y-auto bg-muted/5 shrink-0",
                selectedModel && "hidden md:block"
              )}>
                <div className="p-3 space-y-2">
                  <div className="bg-primary/5 border border-primary/15 rounded-lg p-3 mb-3 no-print">
                    <p className="text-xs font-bold text-primary flex items-start gap-2 leading-snug">
                      <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                      <span>Por favor, selecione qual modelo você deseja para visualizar a ficha técnica e detalhes.</span>
                    </p>
                  </div>
                  {selectedProductModels?.models?.map((model, idx) => (
                    <div
                      key={model.id || `sel-model-${idx}`}
                      className={cn(
                        "w-full flex items-center p-1 rounded-lg transition-all group",
                        selectedModel?.id === model.id 
                          ? "bg-primary/10 border border-primary/20" 
                          : "hover:bg-muted"
                      )}
                    >
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 mr-1 shrink-0 text-red-500 hover:text-red-600 hover:bg-red-500/10"
                        title="Ficha"
                        onClick={() => openPdf(model.pdf_url || selectedProductModels?.pdf_url || '', model.name, selectedProductModels, padraoDaFicha(selectedProductModels, model))}
                      >
                        <FileText className="h-4 w-4" />
                      </Button>

                      <button
                        onClick={() => setSelectedModel(model)}
                        className="flex-1 flex items-center justify-between p-2 text-left"
                      >
                        <div className="flex flex-col">
                          <span className={cn(
                            "font-bold",
                            selectedModel?.id === model.id ? "text-primary" : "text-foreground"
                          )}>{model.name}</span>
                          {!isExternalSeller && typeof model.base_value === 'number' && model.base_value > 0 ? (
                            <span className="text-[10px] text-muted-foreground">
                              Valor Base: {formatCurrency(model.base_value)}
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1">
                          {(isManager || isAdmin) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-primary"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingModelData(JSON.parse(JSON.stringify(model)));
                                setEditingModelIndex(selectedProductModels?.models?.findIndex(m => m.id === model.id) ?? null);
                                setIsEditingFromProductDialog(false);
                                setIsModelEditOpen(true);
                              }}
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <ChevronRight className={cn(
                            "h-4 w-4 transition-transform",
                            selectedModel?.id === model.id ? "translate-x-1 text-primary" : "opacity-0 group-hover:opacity-100"
                          )} />
                        </div>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Model Details */}
              <div className={cn(
                "flex-1 overflow-y-auto p-6 bg-background",
                !selectedModel && "hidden md:block"
              )}>
                {selectedModel ? (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300 pb-10">
                    <Button 
                      variant="secondary" 
                      size="lg" 
                      className="md:hidden w-full mb-6 text-primary font-bold shadow-sm border border-primary/20"
                      onClick={() => setSelectedModel(null)}
                    >
                      <ArrowLeft className="h-5 w-5 mr-2" /> Voltar para a lista de modelos
                    </Button>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <h3 className="text-3xl font-black text-foreground tracking-tight">Modelo {selectedModel.name}</h3>
                      {!isExternalSeller && typeof selectedModel.base_value === 'number' && selectedModel.base_value > 0 ? (
                        <div className="flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full border border-primary/20">
                          <DollarSign className="h-5 w-5" />
                          <span className="font-bold text-lg">{formatCurrency(selectedModel.base_value)}</span>
                        </div>
                      ) : null}
                    </div>

                    {selectedModel.technical_specs && (
                      <div className="flex flex-col sm:flex-row gap-6">
                        {/* Image Carousel */}
                        <div className="w-full sm:w-64 h-64 bg-muted rounded-xl overflow-hidden border border-border shrink-0 relative group">
                          {selectedModel.images && selectedModel.images.length > 0 ? (
                            <ImageCarousel 
                              images={selectedModel.images} 
                              zoom={selectedModel.image_zoom || 1} 
                              onClick={() => {
                                setLightboxImages(selectedModel.images);
                                setLightboxTitle(selectedModel.name);
                                setIsLightboxOpen(true);
                              }}
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground p-4 text-center">
                              <Package className="h-10 w-10 mb-2 opacity-20" />
                              <span className="text-xs">Sem imagens específicas para este modelo</span>
                            </div>
                          )}
                        </div>

                        {/* Technical Specs Grid */}
                        <div className="flex-1 grid grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                          {selectedModel.technical_specs.area_carga && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Área de Carga</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.area_carga} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">m²</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.diametro_minimo && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Diâmetro Mínimo</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.diametro_minimo} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">mm</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.abertura_maxima && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Abertura Máxima</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.abertura_maxima} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">mm</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.abertura_total && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Abertura total da garra</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.abertura_total} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">mm</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.trator && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Pá Carregadeira</p>
                              <p className="text-[9px] md:text-lg font-black text-primary">{selectedModel.technical_specs.trator}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.volume_concha && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Volume da Concha</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.volume_concha}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.peso && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Peso Equipamento</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.peso} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">kg</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.pressao_trabalho && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Pressão Trabalho</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.pressao_trabalho} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">bar</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.maquina_base && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Máquina Base</p>
                              <p className="text-[9px] md:text-lg font-black text-primary">{selectedModel.technical_specs.maquina_base}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.area_carga && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Área Carga</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.area_carga}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.medida_a && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Altura "A"</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.medida_a} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">mm</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.medida_b && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Largura Total "B"</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.medida_b} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">mm</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.medida_c && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Comprimento "C"</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.medida_c} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">mm</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.medida_d && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Medida "D"</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.medida_d} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">mm</span></p>
                            </div>
                          )}
                          
                          {/* Mini Skidder Specs */}
                          {selectedModel.technical_specs.area_da_garra && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Área da Garra</p>
                              <p className="text-xl font-black text-primary">{selectedModel.technical_specs.area_da_garra}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.potencia_do_trator && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Potência do Trator</p>
                              <p className="text-xl font-black text-primary">{selectedModel.technical_specs.potencia_do_trator}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.capacidade_de_carga && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Capacidade de Carga</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.capacidade_de_carga} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">kg</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.peso_do_equipamento && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Peso</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.peso_do_equipamento} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">kg</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.altura_total && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Altura Total</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.altura_total} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">mm</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.largura_total && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Largura Total</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.largura_total} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">mm</span></p>
                            </div>
                          )}
                          {selectedModel.technical_specs.comprimento_util_garfo && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[6px] md:text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Comprimento Útil do Garfo</p>
                              <p className="text-[9px] md:text-xl font-black text-primary">{selectedModel.technical_specs.comprimento_util_garfo} <span className="text-[7.5px] md:text-xs font-medium text-muted-foreground">mm</span></p>
                            </div>
                          )}

                          {/* Cabeçote Multifuncional Specs */}
                          {selectedModel.technical_specs.diametro_corte && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">{rotuloDiametroDoModelo(selectedModel, 'Ø Máx. Corte')}</p>
                              <p className="text-xl font-black text-primary">{comUnidade(selectedModel.technical_specs.diametro_corte, 'mm')}</p>
                            </div>
                          )}
                          {['comprimento_total', 'profundidade_trabalho'].map(k => (selectedModel.technical_specs as any)[k] ? (
                            <div key={k} className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">{ROTULOS_DTH240B[k]}</p>
                              <p className="text-xl font-black text-primary">{comUnidade((selectedModel.technical_specs as any)[k], 'mm')}</p>
                            </div>
                          ) : null)}
                          {selectedModel.technical_specs.sabre && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Sabre</p>
                              <p className="text-xl font-black text-primary">{selectedModel.technical_specs.sabre}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.corrente && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Corrente</p>
                              <p className="text-xl font-black text-primary">{selectedModel.technical_specs.corrente}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.vazao && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Vazão</p>
                              <p className="text-xl font-black text-primary">{comUnidade(selectedModel.technical_specs.vazao, 'L/min')}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.pressao && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Pressão</p>
                              <p className="text-xl font-black text-primary">{comUnidade(selectedModel.technical_specs.pressao, 'bar')}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.peso_operacional && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Peso Operacional</p>
                              <p className="text-lg font-black text-primary">{selectedModel.technical_specs.peso_operacional}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.motor && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Motor</p>
                              <p className="text-xl font-black text-primary">{selectedModel.technical_specs.motor}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.dentes_disco && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Dentes do Disco</p>
                              <p className="text-xl font-black text-primary">{selectedModel.technical_specs.dentes_disco}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.acumulador && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Acumulador</p>
                              <p className="text-xl font-black text-primary">{selectedModel.technical_specs.acumulador}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.giro_360 && (
                            <div className="p-3 rounded-xl border border-border bg-orange-500/10 shadow-sm hover:border-orange-500/50 transition-all scale-105">
                              <p className="text-[10px] text-orange-600 uppercase font-black tracking-wider mb-1">Giro 360 graus ilimitado</p>
                              <p className="text-xl font-black text-orange-600">{selectedModel.technical_specs.giro_360}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.diametro_max_trituracao && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Diâmetro Máx. Trituração</p>
                              <p className="text-sm font-black text-primary">{selectedModel.technical_specs.diametro_max_trituracao}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.tipo_dente && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors col-span-2">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Tipo de dente</p>
                              <p className="text-xs font-black text-primary">{selectedModel.technical_specs.tipo_dente}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.tipo_material && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors col-span-2">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Tipo de Material</p>
                              <p className="text-xs font-black text-primary leading-relaxed break-words whitespace-normal">{selectedModel.technical_specs.tipo_material}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.dimensoes && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors col-span-2">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Dimensões Físicas</p>
                              <p className="text-xs font-black text-primary leading-tight break-words whitespace-normal">{selectedModel.technical_specs.dimensoes}</p>
                            </div>
                          )}
                          {selectedModel.technical_specs.capacidade_diametro && (
                            <div className="p-3 rounded-xl border border-border bg-muted/20 shadow-sm hover:border-primary/30 transition-colors col-span-2">
                              <p className="text-[10px] text-muted-foreground uppercase font-black tracking-wider mb-1">Capacidade Máx. de Diâmetro</p>
                              <p className="text-xs font-black text-primary leading-tight break-words whitespace-normal">{selectedModel.technical_specs.capacidade_diametro}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Informações completas do Engate Rápido */}
                    {selectedProductModels?.name?.toLowerCase().includes('engate') && !ehEngateEscavadeira(selectedProductModels?.name) && (
                      <div className="mt-6 border border-orange-500/20 bg-orange-500/5 rounded-xl p-5 space-y-4 shadow-sm border-l-4 border-l-orange-500">
                        <div className="flex items-center gap-2 text-orange-600 font-extrabold uppercase text-xs tracking-wider">
                          <Info className="h-5 w-5 text-orange-500" />
                          <span>Instalações Hidráulicas & Requisitos Operacionais</span>
                        </div>
                        
                        <p className="text-xs text-muted-foreground leading-relaxed text-justify">
                          O <strong>Engate Rápido Hidráulico Roder para Pás Carregadeiras</strong> é fabricado sob encomenda e dimensionado sob medida para cada marca e modelo específico de máquina. Como cada carregadeira possui dimensões exclusivas de pinos de acoplamento e largura de braço, a personalização de engenharia garante perfeito acoplamento, durabilidade e segurança física total. Ele permite alternar de forma extremamente rápida e dinâmica entre a caçamba original de terra, garfo pallet, concha High Tip, garras, etc., diretamente da cabine via botão eletrônico.
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                          <div className="bg-card border border-border rounded-lg p-3.5 space-y-2">
                            <div className="flex items-center gap-1.5">
                              <span className="h-2 w-2 rounded-full bg-orange-500 animate-pulse" />
                              <span className="font-bold text-xs text-foreground uppercase">3ª Função Extra (2 Vias / 1 Par de Engates)</span>
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-relaxed">
                              Opção de instalação padrão de terceira função extra (2 vias) na pá carregadeira, inclusa no orçamento comercial padrão da Roder. É utilizada para realizar o acionamento (abrir/fechar) dos pinos de travamento do engate rápido. Ideal para implementos que não giram, como a Garra Frontal ou garras de estufagem simples AF.
                            </p>
                          </div>

                          <div className="bg-card border border-border rounded-lg p-3.5 space-y-2">
                            <div className="flex items-center gap-1.5">
                              <span className="h-2 w-2 rounded-full bg-purple-500" />
                              <span className="font-bold text-xs text-foreground uppercase">3ª e 4ª Funções Extras (4 Vias / 2 Pares de Engates)</span>
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-relaxed">
                              Necessária quando o cliente utilizará implementos rotativos (como o Carregador Frontal ou garras de estufagem com giro AFG). Nesse caso, a 3ª função faz o acionamento de abertura/fechamento das pinças do equipamento e a 4ª função aciona o giro horário/anti-horário do rotador hidráulico pendurado.
                            </p>
                          </div>
                        </div>

                        <div className="bg-orange-500/10 border border-orange-500/20 text-orange-800 dark:text-orange-200 p-3.5 rounded-lg text-xs leading-relaxed">
                          <strong>⚠️ ORIENTAÇÃO PARA OS VENDEDORES:</strong> É de responsabilidade dos vendedores buscar com o cliente as informações completas da máquina (marca, modelo e ano exato), além de solicitar fotos e vídeos para enviar ao setor técnico da Roder. Se o cliente for adquirir um implemento Roder que possua giro (como o Carregador Frontal ou Garras AFG), o orçamento comercial deve contemplar a instalação de <strong>3ª e 4ª funções extras</strong> na máquina para permitir o perfeito acionamento do sistema.
                        </div>
                      </div>
                    )}

                    {/* Embedded Video Player */}
                    {selectedModel.video_url && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-primary">
                          <Video className="h-4 w-4" />
                          <h4 className="text-sm font-bold uppercase tracking-wider">Vídeo Demonstrativo</h4>
                        </div>
                        <div className="aspect-video rounded-xl overflow-hidden border border-border bg-black shadow-lg">
                          {selectedModel.video_url.includes('youtube.com') || selectedModel.video_url.includes('youtu.be') ? (
                            <iframe 
                              src={selectedModel.video_url.replace('watch?v=', 'embed/').split('&')[0].replace('youtu.be/', 'youtube.com/embed/')}
                              className="w-full h-full"
                              allowFullScreen
                              title="Vídeo do Modelo"
                            />
                          ) : (
                            <video 
                              src={selectedModel.video_url} 
                              controls 
                              className="w-full h-full"
                            />
                          )}
                        </div>
                      </div>
                    )}

                    {selectedModel.technical_sheet_image && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-primary">
                          <Eye className="h-4 w-4" />
                          <h4 className="text-sm font-bold uppercase tracking-wider">Visualização da Ficha Técnica</h4>
                        </div>
                        <div className="rounded-xl border border-border overflow-hidden bg-muted/10">
                          <img 
                            src={selectedModel.technical_sheet_image} 
                            alt="Ficha Técnica" 
                            className="w-full h-auto"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      </div>
                    )}

                    <div className="pt-6 border-t border-border space-y-4">
                      <div className="flex items-center gap-2 text-primary mb-2">
                        <FileDown className="h-4 w-4" />
                        <h4 className="text-sm font-bold uppercase tracking-wider">Documentação e Compartilhamento</h4>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div className="flex gap-1 w-full">
                          <Button 
                            variant="outline" 
                            className="flex-1 justify-start gap-2 border-border h-11"
                            onClick={() => openPdf(selectedModel.pdf_url || selectedProductModels?.pdf_url || '', selectedModel.name, selectedProductModels, padraoDaFicha(selectedProductModels, selectedModel))}
                          >
                            <FileText className="h-4 w-4 text-red-500" /> Ficha Técnica (PDF)
                          </Button>
                          {/* Compartilhar o arquivo: só a equipe Roder (parceiro só vê a ficha) */}
                          {podeEnviarFicha && (selectedModel.pdf_url || selectedProductModels?.pdf_url) && (
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-11 w-11 shrink-0 border-border"
                              onClick={() => shareFile(selectedModel.pdf_url || selectedProductModels?.pdf_url || '', `Ficha Técnica - ${selectedModel.name}`)}
                            >
                              <Share2 className="h-4 w-4 text-primary" />
                            </Button>
                          )}
                        </div>

                        <div className="flex gap-1 w-full">
                          <Button 
                            variant="outline" 
                            className="flex-1 justify-start gap-2 border-border h-11"
                            onClick={() => openPlainFile(selectedModel.parts_manual_url || '')}
                            disabled={!selectedModel.parts_manual_url}
                          >
                            <Package className="h-4 w-4 text-orange-500" /> Catálogo de Peças
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-11 w-11 shrink-0 border-border"
                            onClick={() => shareFile(selectedModel.parts_manual_url || '', `Manual de Peças - ${selectedModel.name}`)}
                            disabled={!selectedModel.parts_manual_url}
                          >
                            <Share2 className="h-4 w-4 text-primary" />
                          </Button>
                        </div>
                        <Button 
                          variant="outline" 
                          className="w-full justify-start gap-2 border-border h-11 bg-green-500/5 hover:bg-green-500/10 border-green-500/20"
                          onClick={() => shareModelOnWhatsApp(selectedProductModels?.name || '', selectedModel)}
                          disabled={criandoLinkDe === selectedModel.id}
                        >
                          {criandoLinkDe === selectedModel.id
                            ? <><Loader2 className="h-4 w-4 animate-spin text-green-600" /> Criando link...</>
                            : <><MessageCircle className="h-4 w-4 text-green-500" /> WhatsApp</>}
                        </Button>
                        {['fae-uml-ex-vt', 'fae-uml-s-ex-vt', 'fae-umm-ex-vt'].includes(selectedModel.id) && (
                          <Button 
                            variant="outline" 
                            className="w-full justify-start gap-2 border-border h-11 bg-amber-500/5 hover:bg-amber-500/10 border-amber-500/20 text-slate-800 font-semibold"
                            onClick={() => setIsTechnicalDeliveryOpen(true)}
                          >
                            <FileText className="h-4 w-4 text-amber-500" /> Ficha de Entrega Técnica
                          </Button>
                        )}
                        {selectedModel.parts_manual_url && (
                          <Button 
                            variant="outline" 
                            className="w-full justify-start gap-2 border-border h-11 bg-orange-500/5 hover:bg-orange-500/10 border-orange-500/20"
                            onClick={() => sharePartsManualOnWhatsApp(selectedProductModels?.name || '', selectedModel)}
                          >
                            <Share2 className="h-4 w-4 text-orange-500" /> Enviar Manual via WhatsApp
                          </Button>
                        )}
                        {selectedModel.video_url && (
                          <Button variant="outline" className="w-full justify-start gap-2 border-border h-11 bg-red-500/5 hover:bg-red-500/10 border-red-500/20" asChild>
                            <a href={selectedModel.video_url} target="_blank" rel="noreferrer">
                              <Video className="h-4 w-4 text-red-500" /> Ver Vídeo do Modelo
                            </a>
                          </Button>
                        )}
                      </div>

                      {isExternalSeller && (
                        <Button 
                          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-11 mt-4"
                          onClick={() => {
                            navigate('/indicacoes/nova', { state: { product_name: `${selectedProductModels?.name} ${selectedModel.name}` } });
                            setSelectedProductModels(null);
                          }}
                        >
                          Indicar Este Modelo
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  selectedProductModels?.name === 'Caçamba High Tip' ? (
                    <div className="space-y-4 pb-8">
                      <HighTipSelector 
                        onSelectModel={(capacity) => {
                          const found = selectedProductModels.models?.find(m => 
                            m.name.includes(capacity) || 
                            (m.technical_specs && (m.technical_specs as any).capacidade?.includes(capacity))
                          );
                          if (found) {
                            setSelectedModel(found);
                          }
                        }}
                        embedded={true}
                        modelsList={selectedProductModels.models || []}
                      />
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50">
                      <div className="p-4 rounded-full bg-muted">
                        <Package className="h-12 w-12 text-muted-foreground" />
                      </div>
                      <p className="text-muted-foreground">Selecione um modelo à esquerda<br/>para ver as especificações.</p>
                    </div>
                  )
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Deletion Confirmation Dialog */}
        <Dialog open={!!productToDelete} onOpenChange={(open) => !open && setProductToDelete(null)}>
          <DialogContent className="sm:max-w-[425px] bg-card border-border">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-foreground">Confirmar Exclusão</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                Tem certeza que deseja excluir o produto <span className="font-bold text-foreground">"{productToDelete?.name}"</span>? 
                Esta ação removerá permanentemente o equipamento do catálogo e não pode ser desfeita.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setProductToDelete(null)} className="border-border text-foreground">
                Cancelar
              </Button>
              <Button variant="destructive" onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white font-bold">
                Excluir Permanentemente
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Announcement Dialog */}
        <Dialog open={isAnnouncementOpen} onOpenChange={setIsAnnouncementOpen}>
          <DialogContent className="bg-card border-border text-card-foreground max-w-[95vw] sm:max-w-lg shadow-xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold flex items-center gap-2 text-foreground">
                <Megaphone className="h-5 w-5 text-green-600" />
                Anunciar Novos Equipamentos por E-mail
              </DialogTitle>
              <DialogDescription className="text-muted-foreground text-xs">
                Envie um comunicado oficial para todos os vendedores (internos e externos) cadastrados na plataforma informando sobre novas máquinas no catálogo.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="announcement_equipment" className="text-sm font-semibold flex items-center justify-between">
                  <span>Equipamentos Cadastrados (novo produto)</span>
                  <span className="text-[10px] text-muted-foreground font-normal">Ex: DTH 240B, Feller Tesoura</span>
                </Label>
                <Input 
                  id="announcement_equipment"
                  placeholder="Ex: DTH 240B"
                  value={announcementEquipment}
                  onChange={(e) => setAnnouncementEquipment(e.target.value)}
                  className="bg-background border-border text-foreground h-11"
                  disabled={announcementSending}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="announcement_message" className="text-sm font-semibold">Explicativo / Parágrafo do Comunicado</Label>
                <Textarea 
                  id="announcement_message"
                  placeholder="Mensagem explicando a importância ou detalhes operacionais do produto..."
                  value={announcementMessage}
                  onChange={(e) => setAnnouncementMessage(e.target.value)}
                  className="bg-background border-border text-foreground min-h-[100px] text-xs leading-relaxed font-sans"
                  disabled={announcementSending}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="announcement_link" className="text-sm font-semibold">Link de Acesso Direto</Label>
                <Input 
                  id="announcement_link"
                  placeholder="https://..."
                  value={announcementLink}
                  onChange={(e) => setAnnouncementLink(e.target.value)}
                  className="bg-background border-border text-foreground h-11 text-xs"
                  disabled={announcementSending}
                />
              </div>

              {announcementSending && (
                <div className="space-y-2 pt-2 animate-pulse">
                  <div className="flex justify-between text-xs font-semibold text-green-600">
                    <span>Enviando e-mails para os parceiros...</span>
                    <span>{announcementProgress.current} de {announcementProgress.total}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden border border-slate-200">
                    <div 
                      className="bg-green-600 h-full transition-all duration-300"
                      style={{ width: `${(announcementProgress.current / announcementProgress.total) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button 
                variant="outline" 
                onClick={() => setIsAnnouncementOpen(false)} 
                disabled={announcementSending}
                className="border-border text-foreground"
              >
                Cancelar
              </Button>
              <Button 
                onClick={handleSendAnnouncement} 
                disabled={announcementSending}
                className="bg-green-600 hover:bg-green-700 text-white font-semibold flex items-center gap-2 h-11 px-4"
              >
                {announcementSending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Enviando... ({announcementProgress.current}/{announcementProgress.total})</span>
                  </>
                ) : (
                  <>
                    <Megaphone className="h-4 w-4" />
                    <span>Disparar Anúncio</span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Add/Edit Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="form-edicao bg-card border-border text-card-foreground max-w-[95vw] sm:max-w-xl shadow-xl max-h-[95vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">{editingProduct ? 'Editar Produto' : 'Novo Produto'}</DialogTitle>
              <DialogDescription className="text-muted-foreground">Preencha as informações técnicas do equipamento.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 py-3">
              <div className="grid grid-cols-2 gap-3 cartao-edicao">
                <div className="space-y-2">
                  <Label htmlFor="name">Nome do Produto</Label>
                  <Input 
                    id="name" 
                    value={formData.name} 
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    className="bg-background border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category">Categoria</Label>
                  <Input 
                    id="category" 
                    placeholder="Ex: Garras Florestais"
                    value={formData.category} 
                    onChange={(e) => setFormData({...formData, category: e.target.value})}
                    className="bg-background border-border"
                  />
                </div>
              </div>
              <div className="space-y-2 cartao-edicao">
                <Label htmlFor="description">Descrição</Label>
                <Textarea 
                  id="description" 
                  value={formData.description} 
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="bg-background border-border min-h-[100px]"
                />
              </div>
              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-2 cartao-edicao">
                  <Label htmlFor="video" className="titulo-cartao">🎬 Vídeo do produto</Label>
                  <EnvioDeVideo
                    valor={formData.video_url || ''}
                    aoMudar={(url) => setFormData(f => ({ ...f, video_url: url }))}
                    pasta="product_videos"
                    titulo={formData.name}
                    aoEnviando={setVideoEnviando}
                  />
                </div>
                <div className="space-y-2 cartao-edicao">
                  <Label htmlFor="pdf" className="titulo-cartao">
                    📄 Ficha técnica geral
                    <span className={formData.pdf_url ? 'selo-ok' : 'selo-falta'}>{formData.pdf_url ? '✓ Cadastrada' : 'Não cadastrada'}</span>
                  </Label>
                  <div className="flex gap-2">
                    <Input 
                      id="pdf" 
                      placeholder="Cole o link do PDF da ficha"
                      value={formData.pdf_url} 
                      onChange={(e) => setFormData({...formData, pdf_url: e.target.value})}
                      className="bg-background border-border flex-1"
                    />
                    {formData.pdf_url && !formData.pdf_url.startsWith('db-file://') && (
                      <a href={formData.pdf_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center px-3 rounded-md border-2 border-[#8E97A3] bg-white text-xs font-bold">Ver</a>
                    )}
                  </div>
                  <p className="dica-cartao">Usada quando o modelo não tem ficha própria. Cada modelo tem a sua ficha e o seu catálogo de peças na tela do modelo.</p>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-bold flex items-center gap-2">
                      <Package className="h-4 w-4 text-primary" />
                      Destaque no Dashboard
                    </Label>
                    <p className="text-[10px] text-muted-foreground">O produto aparecerá como uma barra de propaganda no Dashboard.</p>
                  </div>
                  <Checkbox 
                    checked={formData.show_banner} 
                    onCheckedChange={(checked) => setFormData({...formData, show_banner: !!checked})}
                  />
                </div>
                {formData.show_banner && (
                  <div className="space-y-2">
                    <Label htmlFor="banner_message" className="text-xs">Mensagem do Banner (Opcional)</Label>
                    <Input 
                      id="banner_message" 
                      placeholder="Ex: Oferta Especial de Lançamento! Confira as condições."
                      value={formData.banner_message || ''} 
                      onChange={(e) => setFormData({...formData, banner_message: e.target.value})}
                      className="bg-background border-border text-xs h-8"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2 cartao-edicao" onPaste={handlePaste}>
                <Label htmlFor="image" className="titulo-cartao">🖼 Foto principal do produto</Label>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-4">
                    {(imageFile || (editingProduct?.image_url && !imageUrlInput)) && (
                      <div className="flex items-center gap-4 w-full">
                        <div className="relative group shrink-0">
                          <SmartImage 
                            src={imageFile ? URL.createObjectURL(imageFile) : editingProduct?.image_url} 
                            alt="Preview" 
                            zoom={formData.image_zoom || 1}
                            className="w-20 h-20 rounded-lg object-cover border border-border" 
                          />
                          {imageFile && (
                            <button 
                              onClick={() => setImageFile(null)}
                              className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <div className="flex-1 space-y-2">
                          <div className="flex justify-between items-center">
                            <Label className="text-[10px] uppercase">Ajuste de Zoom: {Math.round((formData.image_zoom || 1) * 100)}%</Label>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-6 text-[10px]" 
                              onClick={() => setFormData({...formData, image_zoom: 1})}
                            >
                              Resetar
                            </Button>
                          </div>
                          <input 
                            type="range" 
                            min="0.5" 
                            max="3" 
                            step="0.05" 
                            value={formData.image_zoom || 1} 
                            onChange={(e) => setFormData({...formData, image_zoom: parseFloat(e.target.value)})}
                            className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                          />
                        </div>
                      </div>
                    )}
                    <div className="flex-1 space-y-2">
                      <Input 
                        placeholder="Cole o link da imagem aqui..." 
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(fixGoogleDriveLink(e.target.value))}
                        className="bg-background border-border"
                      />
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Input 
                            id="image" 
                            type="file" 
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              if (file) {
                                toast.loading('Comprimindo imagem...', { id: 'file-toast' });
                                compressImage(file).then(compressed => {
                                  setImageFile(compressed);
                                  toast.success('Imagem carregada!', { id: 'file-toast' });
                                });
                              }
                            }}
                            className="bg-background border-border pr-10"
                          />
                          <Upload className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                        </div>
                        <p className="text-[10px] text-muted-foreground italic hidden sm:block">
                          Dica: Você também pode colar uma imagem (Ctrl+V)
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Models Management */}
              <div className="space-y-4 cartao-edicao">
                <div className="flex items-center justify-between">
                  <Label className="text-lg font-bold">▦ Modelos do Produto</Label>
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm" 
                    onClick={() => {
                      const newModel = { 
                        id: Math.random().toString(36).substr(2, 9), 
                        name: '', 
                        base_value: 0,
                        pdf_url: '',
                        parts_manual_url: '',
                        video_url: '',
                        images: [],
                        image_zoom: 1,
                        technical_specs: { area_carga: '', diametro_minimo: '', abertura_maxima: '', peso: '', pressao_trabalho: '', maquina_base: '' }
                      };
                      setFormData({
                        ...formData, 
                        models: [...formData.models, newModel]
                      });
                      setEditingModelData(newModel);
                      setEditingModelIndex(formData.models.length);
                      setIsEditingFromProductDialog(true);
                      setIsModelEditOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4 mr-2" /> Adicionar Modelo
                  </Button>
                </div>
                
                <ScrollArea className="h-[300px] pr-4">
                  <div className="space-y-2">
                    {formData.models.map((model, idx) => (
                      <div key={model.id || `mgmt-model-${idx}`} className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/10 group">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center">
                            <Package className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-bold text-sm">{model.name || 'Modelo sem nome'}</p>
                            <p className="text-[10px] text-muted-foreground uppercase">{model.technical_specs?.maquina_base || 'Sem máquina base'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button 
                            type="button"
                            variant="outline" 
                            size="sm" 
                            className="h-8 px-3 text-xs"
                            onClick={() => {
                              setEditingModelData(JSON.parse(JSON.stringify(model)));
                              setEditingModelIndex(idx);
                              setIsEditingFromProductDialog(true);
                              setIsModelEditOpen(true);
                            }}
                          >
                            <Edit className="h-3 w-3 mr-2" /> Editar Dados
                          </Button>
                          <Button 
                            type="button"
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => {
                              const newModels = [...formData.models];
                              newModels.splice(idx, 1);
                              setFormData({ ...formData, models: newModels });
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    {formData.models.length === 0 && (
                      <div className="text-center py-10 border-2 border-dashed border-border rounded-xl">
                        <Package className="h-10 w-10 mx-auto mb-2 opacity-20" />
                        <p className="text-sm text-muted-foreground">Nenhum modelo adicionado ainda.</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
            <DialogFooter className="gap-2 rodape-edicao">
              <Button variant="outline" onClick={() => setIsDialogOpen(false)} className="border-border" disabled={submitting || modelUploading}>Cancelar</Button>
              <Button onClick={handleSaveProduct} disabled={submitting || modelUploading || videoEnviando} className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {videoEnviando ? 'Aguarde o vídeo terminar de subir' : modelUploading ? 'Aguarde o upload...' : 'Salvar Produto'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Individual Model Edit Dialog */}
        <Dialog open={isModelEditOpen} onOpenChange={setIsModelEditOpen}>
          <DialogContent className="form-edicao bg-card border-border text-card-foreground sm:max-w-[600px] w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Edit className="h-5 w-5 text-primary" />
                Editar Dados do Modelo
              </DialogTitle>
              <DialogDescription>
                Altere as especificações técnicas e documentos deste modelo específico.
              </DialogDescription>
            </DialogHeader>

            {editingModelData && (
              <div className="space-y-3 py-3">
                <div className="grid grid-cols-2 gap-3 cartao-edicao">
                  <div className="space-y-2">
                    <Label>Nome do Modelo</Label>
                    <Input 
                      value={editingModelData.name} 
                      onChange={(e) => setEditingModelData({ ...editingModelData, name: e.target.value })}
                      placeholder="Ex: R250"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Valor Base (R$)</Label>
                    <Input 
                      type="number"
                      value={editingModelData.base_value} 
                      onChange={(e) => setEditingModelData({ ...editingModelData, base_value: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                </div>

                <details className="cartao-edicao"><summary className="titulo-cartao cursor-pointer">⚙ Especificações técnicas <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#EA580C] text-white text-[11px] font-bold px-3 py-1.5">Abrir <span className="seta-abrir">▼</span></span></summary><div className="space-y-3 mt-3">
                  {ehModeloDth240b(editingModelData) && (() => {
                    const sp = editingModelData.technical_specs || {};
                    const mudar = (campo: string, valor: string) => setEditingModelData({ ...editingModelData, technical_specs: { ...sp, [campo]: valor } });
                    const perfil = (campo: 'maquina_base' | 'pressao' | 'vazao', lado: 'escavadeira' | 'retro', valor: string) => {
                      const atual = perfisDoTexto(sp[campo]);
                      atual[lado] = valor;
                      mudar(campo, comporPerfis(atual.escavadeira, atual.retro, campo === 'maquina_base' ? 'retro/escav. pequena' : 'retro'));
                    };
                    const campoPerfil = (campo: 'maquina_base' | 'pressao' | 'vazao', rotulo: string, exEsc: string, exRetro: string) => (
                      <>
                        <div className="space-y-1">
                          <Label className="text-[10px] uppercase">{rotulo} (escavadeira)</Label>
                          <Input className="h-9 text-xs" key={`${campo}-esc-${editingModelIndex}`} placeholder={exEsc} defaultValue={perfisDoTexto(sp[campo]).escavadeira} onChange={(e) => perfil(campo, 'escavadeira', e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] uppercase">{rotulo} (retro / escav. pequena)</Label>
                          <Input className="h-9 text-xs" key={`${campo}-retro-${editingModelIndex}`} placeholder={exRetro} defaultValue={perfisDoTexto(sp[campo]).retro} onChange={(e) => perfil(campo, 'retro', e.target.value)} />
                        </div>
                      </>
                    );
                    return (
                      <div className="grid grid-cols-2 gap-3" data-editor-dth240b>
                        {campoPerfil('maquina_base', 'Máquina base', '14 a 22 t', '6 a 10 t')}
                        <div className="space-y-1">
                          <Label className="text-[10px] uppercase">Ø da broca (mm)</Label>
                          <Input className="h-9 text-xs" value={sp.diametro_corte || ''} onChange={(e) => mudar('diametro_corte', e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] uppercase">Peso (kg)</Label>
                          <Input className="h-9 text-xs" value={sp.peso || ''} onChange={(e) => mudar('peso', e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] uppercase">Comprimento total, sem suporte (mm)</Label>
                          <Input className="h-9 text-xs" value={sp.comprimento_total || ''} onChange={(e) => mudar('comprimento_total', e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] uppercase">Profundidade de trabalho, sem suporte (mm)</Label>
                          <Input className="h-9 text-xs" value={sp.profundidade_trabalho || ''} onChange={(e) => mudar('profundidade_trabalho', e.target.value)} />
                        </div>
                        {campoPerfil('vazao', 'Vazão', '140 a 220 L/min', '100 a 150 L/min')}
                        {campoPerfil('pressao', 'Pressão', '280 a 350 bar', '190 a 220 bar')}
                      </div>
                    );
                  })()}
                  <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${ehModeloDth240b(editingModelData) ? 'hidden' : ''}`}>
                    {/* Garra Florestal Fields */}
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Área Carga (m²)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.area_carga} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, area_carga: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Ø Mínimo (mm)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.diametro_minimo} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, diametro_minimo: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Potência / porte da máquina base</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.trator} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, trator: e.target.value } 
                        })}
                        placeholder="Ex: 4 a 6 Ton."
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Volume da Concha</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.volume_concha} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, volume_concha: e.target.value } 
                        })}
                        placeholder="Ex: 1,4 m³"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Abertura total da garra (mm)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.abertura_total} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, abertura_total: e.target.value } 
                        })}
                        placeholder="Ex: 1465"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Abertura Máx (mm)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.abertura_maxima} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, abertura_maxima: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Ø Máx Carga (mm)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.diametro_max_carga} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, diametro_max_carga: e.target.value } 
                        })}
                        placeholder="Ex: 550"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Comprimento Giro (mm)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.comprimento_giro} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, comprimento_giro: e.target.value } 
                        })}
                        placeholder="Ex: 2200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Peso (kg)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.peso} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, peso: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Pressão Trab (bar)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.pressao_trabalho} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, pressao_trabalho: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Máquina Base</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.maquina_base} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, maquina_base: e.target.value } 
                        })}
                      />
                    </div>

                    {/* Mini Skidder Fields */}
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Área da Garra (m²)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.area_da_garra} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, area_da_garra: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Potência do Trator (HP)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.potencia_do_trator} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, potencia_do_trator: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Capacidade de Carga (kg)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.capacidade_de_carga} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, capacidade_de_carga: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Peso do Equipamento (kg)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.peso_do_equipamento} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, peso_do_equipamento: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Ø Máx Corte (mm)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.diametro_corte} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, diametro_corte: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Sabre</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.sabre} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, sabre: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Corrente</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.corrente} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, corrente: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Vazão (L/min)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.vazao} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, vazao: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Pressão (bar)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.pressao} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, pressao: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Peso Operacional</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.peso_operacional} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, peso_operacional: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Motor</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.motor} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, motor: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Ø Máx. Trituração</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.diametro_max_trituracao} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, diametro_max_trituracao: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Tipo de Dente</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.tipo_dente} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, tipo_dente: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Altura "A" (mm)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.medida_a || ''} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, medida_a: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Largura Total "B" (mm)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.medida_b || ''} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, medida_b: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Comprimento "C" (mm)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.medida_c || ''} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, medida_c: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Medida "D" (mm)</Label>
                      <Input 
                        className="h-9 text-xs"
                        value={editingModelData.technical_specs?.medida_d || ''} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, medida_d: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Dimensões Físicas</Label>
                      <Input 
                        className="h-9 text-xs"
                        placeholder="Ex: 1.904 mm x 1.600 mm x 1.555 mm"
                        value={editingModelData.technical_specs?.dimensoes || ''} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, dimensoes: e.target.value } 
                        })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase">Capacidade Máx. Diâmetro</Label>
                      <Input 
                        className="h-9 text-xs"
                        placeholder="Ex: Até 45 cm (Seringueira) | 10 a 30 cm (Eucalipto)"
                        value={editingModelData.technical_specs?.capacidade_diametro || ''} 
                        onChange={(e) => setEditingModelData({ 
                          ...editingModelData, 
                          technical_specs: { ...editingModelData.technical_specs, capacidade_diametro: e.target.value } 
                        })}
                      />
                    </div>
                  </div>
                </div></details>

                <div className="space-y-3">
                  <div className="space-y-2 cartao-edicao">
                    <Label className="titulo-cartao">
                      📄 Ficha técnica (o cliente vê)
                      <span className={editingModelData.pdf_url ? 'selo-ok' : 'selo-falta'}>{editingModelData.pdf_url ? '✓ Cadastrada' : 'Não cadastrada'}</span>
                    </Label>
                    <p className="dica-cartao">É o botão "Ficha" do catálogo e do link que o cliente abre. Envie o PDF ou cole o link.</p>
                    <Input 
                      className="h-9 text-xs"
                      value={editingModelData.pdf_url} 
                      onChange={(e) => setEditingModelData({ ...editingModelData, pdf_url: fixGoogleDriveLink(e.target.value) })}
                      placeholder="Link do site, do Drive ou envie um PDF"
                    />
                    <div className="flex flex-col sm:flex-row gap-2">
                      <label className={cn(
                        'inline-flex items-center justify-center gap-2 min-h-11 h-auto px-3 py-2 rounded-md border border-border bg-background text-xs font-bold cursor-pointer hover:bg-muted',
                        modelUploading && 'opacity-60 pointer-events-none'
                      )}>
                        <Upload className="h-4 w-4" /> {editingModelData.pdf_url ? 'Trocar por PDF novo' : 'Enviar PDF'}
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          className="sr-only"
                          disabled={modelUploading}
                          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; enviarFichaPdfDoModelo(f); }}
                        />
                      </label>
                      {editingModelData.pdf_url && (
                        <a
                          href={editingModelData.pdf_url.startsWith('db-file://') ? undefined : editingModelData.pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 min-h-11 h-auto px-3 py-2 rounded-md border border-border bg-background text-xs font-bold hover:bg-muted"
                        >
                          <FileText className="h-4 w-4 text-red-500" /> Ver ficha
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 cartao-edicao">
                    <Label className="titulo-cartao">
                      🔧 Catálogo de peças (só equipe)
                      <span className={editingModelData.parts_manual_url ? 'selo-ok' : 'selo-falta'}>{editingModelData.parts_manual_url ? '✓ Cadastrado' : 'Não cadastrado'}</span>
                    </Label>
                    <p className="dica-cartao">Aparece só no botão de peças. Nunca no botão Ficha. PDF, link do Drive ou do Roder Vision.</p>
                    {editingModelData.parts_manual_url && editingModelData.parts_manual_url === editingModelData.pdf_url && (
                      <p className="text-[11px] font-bold text-[#991B1B] bg-[#FEE2E2] rounded-md px-2 py-1">Atenção: este link é igual ao da ficha. Se não for o catálogo de peças, apague este campo.</p>
                    )}
                    <Input 
                      className="h-9 text-xs"
                      value={editingModelData.parts_manual_url} 
                      onChange={(e) => setEditingModelData({ ...editingModelData, parts_manual_url: fixGoogleDriveLink(e.target.value) })}
                      placeholder="Link do Google Drive"
                    />
                  </div>

                  <div className="space-y-2 cartao-edicao">
                    <Label className="titulo-cartao">🧮 Informações e cálculo de produtividade</Label>
                    <Textarea 
                      className="text-xs min-h-[70px] bg-background"
                      value={editingModelData.productivity_text || ''} 
                      onChange={(e) => setEditingModelData({ ...editingModelData, productivity_text: e.target.value })}
                      placeholder="Ex: A produtividade nominal é de X m³/h. Para madeira de 3m, peso por ciclo = Área da Garra * 3 * 800 kg."
                    />
                  </div>

                  <div className="space-y-2 cartao-edicao">
                    <Label className="titulo-cartao">🖼 Ficha técnica como imagem (opcional)</Label>
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <Input 
                          className="h-9 text-xs flex-1"
                          value={editingModelData.technical_sheet_image} 
                          onChange={(e) => setEditingModelData({ ...editingModelData, technical_sheet_image: e.target.value })}
                          onPaste={(e) => handleModelSheetPaste(e, editingModelIndex!)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const target = e.target as HTMLInputElement;
                              if (target.value.startsWith('http')) {
                                setEditingModelData({ ...editingModelData, technical_sheet_image: target.value });
                                toast.success('Link de ficha técnica adicionado!');
                              }
                            }
                          }}
                          placeholder="Cole a imagem ou use o link"
                        />
                        <div className="relative">
                          <Input 
                            type="file"
                            accept="image/*"
                            className="absolute inset-0 opacity-0 cursor-pointer w-10"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                try {
                                  toast.loading('Processando imagem...', { id: 'sheet-img' });
                                  const url = await smartUpload(file, 'technical_sheets_img');
                                  setEditingModelData({ ...editingModelData, technical_sheet_image: url });
                                  toast.success('Imagem carregada!', { id: 'sheet-img' });
                                } catch (err) { 
                                  toast.error('Erro ao processar imagem'); 
                                }
                              }
                            }}
                          />
                          <Button type="button" variant="outline" size="icon" className="h-9 w-9">
                            <Upload className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 cartao-edicao">
                    <Label className="titulo-cartao">🎬 Vídeo do modelo</Label>
                    <EnvioDeVideo
                      valor={editingModelData.video_url || ''}
                      aoMudar={(url) => setEditingModelData((d: any) => d ? ({ ...d, video_url: url }) : d)}
                      pasta="model_videos"
                      titulo={editingModelData.name}
                      aoEnviando={setVideoEnviando}
                    />
                  </div>

                  <div className="space-y-2 cartao-edicao">
                    <Label className="titulo-cartao">📷 Fotos do modelo (galeria)<span className={(editingModelData.images?.length || 0) > 0 ? 'selo-ok' : 'selo-falta'}>{(editingModelData.images?.length || 0) > 0 ? `${editingModelData.images.length} foto(s)` : 'Sem fotos'}</span></Label>
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <Input 
                          className="h-9 text-xs flex-1"
                          placeholder="Cole a imagem ou cole o link aqui"
                          onPaste={(e) => handleModelGalleryPaste(e, editingModelIndex!)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const target = e.target as HTMLInputElement;
                              if (target.value.startsWith('http')) {
                                const currentImages = editingModelData.images || [];
                                setEditingModelData({ ...editingModelData, images: [...currentImages, target.value] });
                                target.value = '';
                                toast.success('Link de imagem adicionado!');
                              }
                            }
                          }}
                        />
                        <div className="relative">
                          <Input 
                            type="file"
                            multiple
                            accept="image/*"
                            className="absolute inset-0 opacity-0 cursor-pointer w-10"
                            onChange={(e) => {
                              if (e.target.files) handleModelImagesUpload(editingModelIndex!, e.target.files);
                            }}
                          />
                          <Button type="button" variant="outline" size="icon" className="h-9 w-9">
                            <Upload className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>

                    {editingModelData.images && editingModelData.images.length > 0 && (
                      <div className="space-y-2 mt-2">
                        <div className="flex justify-between items-center">
                          <Label className="text-[10px] uppercase">Ajuste de Zoom: {Math.round((editingModelData.image_zoom || 1) * 100)}%</Label>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-6 text-[10px]" 
                            onClick={() => setEditingModelData({...editingModelData, image_zoom: 1})}
                          >
                            Resetar
                          </Button>
                        </div>
                        <input 
                          type="range" 
                          min="0.5" 
                          max="3" 
                          step="0.05" 
                          value={editingModelData.image_zoom || 1} 
                          onChange={(e) => setEditingModelData({...editingModelData, image_zoom: parseFloat(e.target.value)})}
                          className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                        />
                        <div className="flex flex-wrap gap-2 p-2 bg-muted/20 rounded-lg">
                          {editingModelData.images.map((img: string, i: number) => (
                            <div key={`${img}-${i}`} className="relative w-10 h-10 rounded overflow-hidden group">
                              <SmartImage src={img} alt="" zoom={editingModelData.image_zoom || 1} className="w-full h-full object-cover" />
                              <button 
                                className="absolute inset-0 bg-red-500/80 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center"
                                onClick={() => {
                                  const newImages = [...editingModelData.images];
                                  newImages.splice(i, 1);
                                  setEditingModelData({ ...editingModelData, images: newImages });
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Apply to other models UI */}
                    {((isEditingFromProductDialog && formData.models.length > 1) || (!isEditingFromProductDialog && (selectedProductModels?.models || viewingGallery?.models) && (selectedProductModels?.models?.length || viewingGallery?.models?.length || 0) > 1)) && (
                      <div className="mt-4 p-3 bg-primary/5 rounded-lg border border-primary/10 animate-in fade-in slide-in-from-top-2">
                        <p className="text-[10px] font-bold mb-2 text-primary uppercase flex items-center gap-1">
                          <Info className="h-3 w-3" /> Aplicar fotos deste modelo a outros modelos?
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {(isEditingFromProductDialog ? formData.models : (selectedProductModels?.models || viewingGallery?.models || []))
                            .filter(m => m.id !== editingModelData.id)
                            .map((m, idx) => (
                              <div key={m.id || `apply-${idx}`} className="flex items-center gap-2">
                                <Checkbox 
                                  id={`apply-${m.id}`}
                                  checked={applyImageToOtherModels.includes(m.id)}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      setApplyImageToOtherModels([...applyImageToOtherModels, m.id]);
                                    } else {
                                      setApplyImageToOtherModels(applyImageToOtherModels.filter(id => id !== m.id));
                                    }
                                  }}
                                />
                                <Label htmlFor={`apply-${m.id}`} className="text-[10px] cursor-pointer truncate">{m.name}</Label>
                              </div>
                            ))
                          }
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <DialogFooter className="rodape-edicao">
              <Button variant="outline" onClick={() => { 
                setIsModelEditOpen(false); 
                setModelVideoFile(null); 
                setApplyImageToOtherModels([]);
              }}>Cancelar</Button>
              <Button type="button" onClick={handleSaveModel} disabled={submitting || modelUploading || videoEnviando} className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {videoEnviando ? 'Aguarde o vídeo terminar de subir' : 'Salvar Alterações do Modelo'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ImageLightbox 
          isOpen={isLightboxOpen}
          onClose={() => setIsLightboxOpen(false)}
          images={lightboxImages}
          title={lightboxTitle}
        />

        {isHighTipFichaOpen && (
          <HighTipFicha 
            onClose={() => {
              setIsHighTipFichaOpen(false);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }} 
          />
        )}

        {isFresaSshFichaOpen && (
          <FresaSshFicha 
            onClose={() => {
              setIsFresaSshFichaOpen(false);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }} 
            defaultModelId={fresaSshDefaultModel} 
          />
        )}

        {isTrituradorLoaderFaeFichaOpen && (
          <TrituradorLoaderFaeFicha 
            onClose={() => {
              setIsTrituradorLoaderFaeFichaOpen(false);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }} 
            defaultModelId={trituradorLoaderFaeDefaultModel} 
          />
        )}

        {isEngateRapidoFichaOpen && (
          <EngateRapidoFicha 
            onClose={() => {
              setIsEngateRapidoFichaOpen(false);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }} 
          />
        )}

        {isGarraEstufagemFichaOpen && (
          <GarraEstufagemFicha 
            onClose={() => {
              setIsGarraEstufagemFichaOpen(false);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }} 
            defaultModelId={garraEstufagemDefaultModel}
          />
        )}

        {isCabecotePodaFichaOpen && (
          <CabecotePodaFicha 
            onClose={() => {
              setIsCabecotePodaFichaOpen(false);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }} 
          />
        )}

        {fichaFaePa && (
          <FichaFaePa
            chave={fichaFaePa}
            onClose={() => {
              setFichaFaePa(null);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }}
          />
        )}

        {fichaGt && (
          <FichaGt
            chave={fichaGt}
            onClose={() => {
              setFichaGt(null);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }}
          />
        )}

        {fichaRcu && (
          <FichaRcu
            chave={fichaRcu}
            onClose={() => {
              setFichaRcu(null);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }}
          />
        )}

        {isFichaDestocadorOpen && (
          <FichaDestocador
            onClose={() => {
              setIsFichaDestocadorOpen(false);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }}
          />
        )}

        {isCabecoteGmt035FichaOpen && (
          <FichaGmt035 
            onClose={() => {
              setIsCabecoteGmt035FichaOpen(false);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }} 
          />
        )}

        {fichaFae && (
          <FichaTrituradorFae
            chave={fichaFae}
            onClose={() => {
              setFichaFae(null);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }}
          />
        )}

        {fichaPadrao && (
          <FichaPadrao
            product={fichaPadrao.product}
            model={fichaPadrao.model}
            onClose={() => {
              setFichaPadrao(null);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }}
          />
        )}

        {isSacadorSac500FichaOpen && (
          <FichaSacador
            onClose={() => {
              setIsSacadorSac500FichaOpen(false);
              if (suspendedProductModels) {
                setSelectedProductModels(suspendedProductModels);
                setSuspendedProductModels(null);
              }
              if (suspendedViewingGallery) {
                setViewingGallery(suspendedViewingGallery);
                setSuspendedViewingGallery(null);
              }
            }} 
          />
        )}

        {isEstudosComparativosOpen && (
          <EstudosComparativosModal
            isOpen={isEstudosComparativosOpen}
            onClose={() => setIsEstudosComparativosOpen(false)}
            onOpenGmtFicha={() => setIsCabecoteGmt035FichaOpen(true)}
          />
        )}

        {isTechnicalDeliveryOpen && selectedModel && (
          <MulcherTechnicalDelivery
            modelId={selectedModel.id}
            modelName={`${selectedProductModels?.name} ${selectedModel.name}`}
            isOpen={isTechnicalDeliveryOpen}
            onClose={() => setIsTechnicalDeliveryOpen(false)}
          />
        )}

        <Dialog open={isHighTipSelectorOpen} onOpenChange={setIsHighTipSelectorOpen}>
          <DialogContent className="bg-card border-border text-card-foreground sm:max-w-[95vw] md:max-w-4xl lg:max-w-5xl xl:max-w-6xl w-full max-h-[95vh] overflow-y-auto p-0 shadow-2xl rounded-2xl flex flex-col">
            <DialogHeader className="p-6 border-b border-border bg-muted/30 relative shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10 text-primary animate-pulse">
                  <Calculator className="h-6 w-6" />
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold">Guia de Seleção Digital de Caçamba High Tip</DialogTitle>
                  <DialogDescription className="text-muted-foreground text-xs md:text-sm mt-0.5">
                    Selecione a sua pá carregadeira e o material para obter o modelo ideal de Caçamba High Tip Roder.
                  </DialogDescription>
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                className="absolute right-4 top-4 h-10 w-10 rounded-full hover:bg-muted"
                onClick={() => setIsHighTipSelectorOpen(false)}
              >
                <Plus className="h-6 w-6 rotate-45" />
              </Button>
            </DialogHeader>
            <div className="p-4 md:p-6 flex-1 overflow-y-auto">
              <HighTipSelector 
                embedded={true}
                modelsList={products.find(p => p.name === 'Caçamba High Tip')?.models || []}
                onSelectModel={(capacity) => {
                  const foundProduct = products.find(p => p.name === 'Caçamba High Tip');
                  if (foundProduct) {
                    setSelectedProductModels(foundProduct);
                    const foundModel = foundProduct.models?.find(m => 
                      m.name.includes(capacity) || 
                      (m.technical_specs && (m.technical_specs as any).capacidade?.includes(capacity))
                    );
                    if (foundModel) {
                      setSelectedModel(foundModel);
                    }
                  }
                }}
                onViewFicha={(capacity) => {
                  setIsHighTipSelectorOpen(false);
                  const foundProduct = products.find(p => p.name === 'Caçamba High Tip');
                  if (foundProduct) {
                    setSelectedProductModels(foundProduct);
                    const foundModel = foundProduct.models?.find(m => 
                      m.name.includes(capacity) || 
                      (m.technical_specs && (m.technical_specs as any).capacidade?.includes(capacity))
                    );
                    if (foundModel) {
                      setSelectedModel(foundModel);
                    }
                  }
                }}
              />
            </div>
          </DialogContent>
        </Dialog>
    </Layout>
  );
}

