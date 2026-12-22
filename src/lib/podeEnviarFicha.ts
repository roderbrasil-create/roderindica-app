import { useAuthOpcional } from '../contexts/AuthContext';

// Equipe que entrou sem login pelo link /consultor-equipe (e-mail conferido no servidor)
export function equipeSemLogin(): boolean {
  try {
    const p = JSON.parse(localStorage.getItem('roder_public_user_profile') || 'null');
    return !!(p && p.equipe === true && p.userType === 'vendedor');
  } catch {
    return false;
  }
}

// Regra do Jeferson (22/12/2026): quem está logado (equipe e parceiro indicador, inclusive no modo olho) baixa e
// compartilha a ficha. Só o consultor público sem login segue limitado à equipe que entrou pelo link da equipe.
export function usePodeEnviarFicha(): boolean {
  const auth = useAuthOpcional() as any;
  if (auth?.user) return true;
  return equipeSemLogin();
}

// Leitor de documentos: logado, vale a regra acima. Sem login, só o consultor público
// (/consultor...) fica sem baixar; o cliente que abre a ficha pela tela de orçamento continua baixando.
export function usePodeBaixarDocumento(): boolean {
  const auth = useAuthOpcional() as any;
  if (auth?.user) return true;
  const rota = typeof window !== 'undefined' ? window.location.pathname : '';
  if (rota.startsWith('/consultor')) return equipeSemLogin();
  return true;
}
