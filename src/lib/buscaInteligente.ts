// Busca inteligente do Roder Indica (acessórios, kits hidráulicos, produtos, catálogo).
// Ignora maiúscula, acento e pontuação, aceita várias palavras em qualquer ordem e perdoa erro de digitação:
// uma letra a mais, a menos ou trocada ("linck", "lynk" e "lik" acham "Link"; "ponteria" acha "ponteira").
// Palavra com número (modelo, código como "320" ou "DHG-08") continua exata, porque errar um número é outro equipamento.

const dobrar = (t: string) =>
  (t || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\/\\_\-.,;:()]+/g, ' ')
    .replace(/ck/g, 'k')
    .replace(/y/g, 'i')
    .replace(/ph/g, 'f')
    .replace(/([a-z])\1+/g, '$1');

const distancia = (a: string, b: string, max: number): number => {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + custo);
      // letras trocadas de lugar ("lnik") contam como um erro só
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev[j - 2] + 1);
      cur.push(v);
      if (v < menor) menor = v;
    }
    if (menor > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
};

const termoCombina = (termo: string, texto: string, palavras: string[]): boolean => {
  if (texto.includes(termo)) return true;
  if (/\d/.test(termo) || termo.length < 3) return false;
  const tol = termo.length <= 4 ? 1 : 2;
  const semEspaco = texto.replace(/\s/g, '');
  if (semEspaco.includes(termo)) return true;
  return palavras.some(w =>
    distancia(termo, w, tol) <= tol ||
    // quem ainda está digitando: compara com o começo da palavra
    (w.length > termo.length && distancia(termo, w.slice(0, termo.length), tol) <= tol && termo.length >= 4)
  );
};

export const buscaCombina = (campos: (string | undefined | null)[], busca: string): boolean => {
  const termos = dobrar(busca).split(/\s+/).filter(Boolean);
  if (termos.length === 0) return true;
  const texto = dobrar(campos.filter(Boolean).join(' '));
  const palavras = texto.split(/\s+/).filter(Boolean);
  return termos.every(t => termoCombina(t, texto, palavras));
};
