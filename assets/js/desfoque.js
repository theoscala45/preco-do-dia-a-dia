// Texto que entra palavra por palavra, aparecendo e descendo um pouco (era o BlurText, do React Bits: o desfoque saiu em
// 26/12/2026, versão leve escolhida pelo Theo; animar desfoque é um dos efeitos mais caros).
// Hoje vale para os títulos grandes (data-titulo). Roda toda vez que o título aparece na tela e volta ao início quando ele sai.
import { aoAparecer } from './aparecer.js?v=20261229c';

export function desfocarFrases(gsap, calmo, seletor = '[data-titulo]:not([data-junto])', { y = -30, blur = 12, duracao = 0.45, passo = 0.04, atraso = 0, margem = '0px 0px -10% 0px' } = {}) {
  const toque = matchMedia('(pointer: coarse)').matches;
  const de = { autoAlpha: 0, y: toque ? y * 0.6 : y };
  const mapa = new WeakMap();
  const alvos = [...document.querySelectorAll(seletor)].filter(p => p.textContent.trim());
  alvos.forEach(p => {
    const palavras = p.textContent.trim().split(/\s+/);
    p.textContent = '';
    const spans = palavras.map((w, i) => {
      const s = document.createElement('span'); s.className = 'dw'; s.textContent = w; p.append(s);
      if (i < palavras.length - 1) p.append(' ');
      return s;
    });
    mapa.set(p, spans);
    p.style.visibility = 'visible';   // o título inteiro já pode aparecer: quem some são as palavras
    if (!calmo) gsap.set(spans, de);
  });
  if (calmo) return;
  const entra = lote => lote.forEach(p => gsap.fromTo(mapa.get(p), de, {
    autoAlpha: 1, y: 0, duration: duracao, ease: 'power3.out', stagger: passo, delay: atraso, overwrite: true,
    clearProps: 'transform,opacity,visibility',
  }));
  const sai = lote => lote.forEach(p => gsap.set(mapa.get(p), { ...de, overwrite: true }));
  aoAparecer(alvos, entra, sai, { margem });
}

// Um título que entra inteiro, com todas as palavras juntas: aparece, sobe um pouco e assenta (data-junto; sem desfoque desde 26/12/2026).
// A animação roda num invólucro por dentro do título, não no título: na página inicial o próprio título já é movido pelo scroll
// (a abertura sobe e apaga) e as duas animações brigavam, deixando o título invisível depois de um segundo.
export function desfocarJunto(gsap, calmo, seletor = '[data-junto]') {
  const de = { autoAlpha: 0, y: 34, scale: 0.97, transformOrigin: '0% 60%' };
  const mapa = new WeakMap();
  const alvos = [...document.querySelectorAll(seletor)];
  alvos.forEach(el => {
    const miolo = document.createElement('span');
    miolo.className = 'junto'; miolo.style.display = 'block';
    while (el.firstChild) miolo.appendChild(el.firstChild);
    el.appendChild(miolo);
    mapa.set(el, miolo);
    el.style.visibility = 'visible';
    if (!calmo) gsap.set(miolo, de);
  });
  if (calmo) return;
  const entra = lote => lote.forEach(el => gsap.fromTo(mapa.get(el), de, {
    autoAlpha: 1, y: 0, scale: 1, duration: 0.95, ease: 'power3.out', delay: 0.08, overwrite: true,
    clearProps: 'transform,opacity,visibility,transformOrigin',
  }));
  const sai = lote => lote.forEach(el => gsap.set(mapa.get(el), { ...de, overwrite: true }));
  aoAparecer(alvos, entra, sai, { margem: '0px 0px -10% 0px' });
}
