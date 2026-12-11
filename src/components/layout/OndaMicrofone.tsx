import React, { useEffect, useRef } from 'react';
import { microfone } from '../../lib/microfone';

// Onda de volume do microfone: as barras andam para a esquerda e a mais nova mostra o volume de agora.
// Serve para a pessoa ver que o microfone está ouvindo (linha parada = sem som). Só LÊ o volume do mesmo
// stream da gravação: não pede microfone de novo e não mexe na gravação. Se o aparelho não deixar medir,
// fica a linha parada e a gravação segue normal.
export default function OndaMicrofone({ cor = '#B42318', className = '' }: { cor?: string; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let vivo = true;
    let raf = 0;
    let ctx: AudioContext | null = null;
    let fonte: MediaStreamAudioSourceNode | null = null;
    const barras: number[] = [];
    const MAX = 36;

    const desenhar = (nivel: number) => {
      const c = canvasRef.current;
      if (!c) return;
      const g = c.getContext('2d');
      if (!g) return;
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth, h = c.clientHeight;
      if (c.width !== w * dpr || c.height !== h * dpr) { c.width = w * dpr; c.height = h * dpr; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      barras.push(nivel);
      while (barras.length > MAX) barras.shift();
      const passo = w / MAX;
      g.fillStyle = cor;
      for (let i = 0; i < MAX; i++) {
        const v = barras[barras.length - MAX + i] ?? 0;
        const altura = Math.max(3, Math.min(h, 3 + v * (h - 3)));
        const x = i * passo + passo * 0.2;
        const larg = Math.max(2, passo * 0.6);
        const y = (h - altura) / 2;
        g.beginPath();
        (g as any).roundRect ? (g as any).roundRect(x, y, larg, altura, larg / 2) : g.rect(x, y, larg, altura);
        g.fill();
      }
    };

    (async () => {
      try {
        const stream = await microfone.obterStream();
        const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!AC || !vivo) return;
        ctx = new AC();
        if (ctx!.state === 'suspended') await ctx!.resume();
        fonte = ctx!.createMediaStreamSource(stream);
        const an = ctx!.createAnalyser();
        an.fftSize = 512;
        fonte.connect(an);
        const dados = new Uint8Array(an.fftSize);
        let ultimo = 0;
        const volta = (t: number) => {
          if (!vivo) return;
          raf = requestAnimationFrame(volta);
          if (t - ultimo < 55) return; // ~18 quadros por segundo bastam e poupam bateria
          ultimo = t;
          an.getByteTimeDomainData(dados);
          let soma = 0;
          for (let i = 0; i < dados.length; i++) { const d = (dados[i] - 128) / 128; soma += d * d; }
          const rms = Math.sqrt(soma / dados.length);
          desenhar(Math.min(1, rms * 5)); // fala normal enche a barra; silêncio fica rente à linha
        };
        raf = requestAnimationFrame(volta);
      } catch { /* sem medição: a linha fica parada, a gravação não depende disto */ }
    })();
    desenhar(0);

    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      try { fonte?.disconnect(); } catch { /* já solta */ }
      try { ctx?.close(); } catch { /* já fechado */ }
    };
  }, [cor]);

  return <canvas ref={canvasRef} className={className} aria-label="Volume do microfone" role="img" />;
}
