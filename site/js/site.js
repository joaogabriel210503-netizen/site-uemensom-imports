/* Uemenson Imports — comportamento do site: hero (Palco), vitrine, vídeos da loja nova e mapa.
   Porta em JavaScript puro do script do canvas aprovado (Main.dc.html, versão 1797217497-4c7a), com os mesmos tempos, curvas e regras.
   O que muda do canvas, pendências que só o site resolve:
   - ←/→ trocam o slide do hero na página toda (no canvas, só com foco dentro do hero).
   - Celular pela regra do Design System, até 820px ou tela em pé (as mesmas condições dos @media de site.css).
   - Links do WhatsApp já prontos (gerados com python3 + urllib.parse), em vez de montados na hora.
   - Mapa do Google carregado só quando a seção Como chegar chega perto da tela.
   - Os botões do WhatsApp que mudam com o slide e com o produto levam a campanha da URL (utm_*), pelo utm.js, carregado antes.
   Depois do canvas, a pedido do cliente (2026-12-14): as lâmpadas das seções nas cores da marca seguem o ponteiro (mouse ou dedo). */
(() => {
  'use strict';

  const DUR_TROCA = 970;
  const DUR_AUTO = 2600;
  const DUR_PAUSA = 6000;
  // As mesmas condições dos @media do hero e da vitrine em site.css: mudar lá e aqui juntos.
  const PALCO_MOVEL = window.matchMedia('(max-width: 820px), (orientation: portrait)');
  const VITRINE_MOVEL = window.matchMedia('(max-width: 820px), (max-aspect-ratio: 1/1)');

  // cubic-bezier como função de 0 a 1 (Newton e, se não convergir, bissecção).
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const curvaX = (t) => ((ax * t + bx) * t + cx) * t;
    const curvaY = (t) => ((ay * t + by) * t + cy) * t;
    const inclinacaoX = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) {
        const erro = curvaX(t) - x;
        if (Math.abs(erro) < 1e-6) return curvaY(t);
        const d = inclinacaoX(t);
        if (Math.abs(d) < 1e-6) break;
        t -= erro / d;
      }
      let baixo = 0, alto = 1;
      t = x;
      for (let i = 0; i < 40; i++) {
        const v = curvaX(t);
        if (Math.abs(v - x) < 1e-6) break;
        if (v < x) baixo = t; else alto = t;
        t = (baixo + alto) / 2;
      }
      return curvaY(t);
    };
  }

  // Curvas do Design System (tokens de easing), exatas: o GSAP aceita uma função como ease.
  const E = {
    chegada: bezier(0.22, 0.8, 0.3, 1),
    suave: bezier(0.22, 1, 0.36, 1),
    letraSai: bezier(0.5, 0, 0.75, 0),
    letraEntra: bezier(0.16, 1, 0.3, 1),
    flutuar: bezier(0.42, 0, 0.58, 1)
  };

  // Cobertura da cortina medida na referência (t → c), com smoothstep entre os pontos.
  const T = [0, 0.031, 0.134, 0.206, 0.278, 0.34, 0.412, 0.485, 0.546, 0.583, 0.62, 0.69, 0.79, 0.85, 0.93, 1];
  const C = [0, 0.006, 0.012, 0.023, 0.047, 0.07, 0.105, 0.158, 0.246, 0.55, 0.825, 0.9, 0.94, 0.956, 0.975, 1];
  function cobertura(t) {
    let i = 1;
    while (i < T.length - 1 && T[i] < t) i++;
    const k = (t - T[i - 1]) / (T[i] - T[i - 1]);
    return C[i - 1] + (C[i] - C[i - 1]) * k * k * (3 - 2 * k);
  }

  // Slides do hero: o 0 é a abertura com a logo (não é categoria, não tem aba e o CTA leva a mensagem geral); do 1 ao 5, as categorias, na ordem das abas.
  // Mensagens do copy: "Olá, vim do site e tenho interesse em" + celulares, perfumes, moda masculina, moda feminina ou calçados.
  const WHATSAPP_GERAL = 'https://wa.me/5575981927544?text=Ol%C3%A1%2C%20vim%20do%20site%20e%20tenho%20interesse%20nos%20produtos%20da%20Uemenson%20Imports';
  const SLIDES = [
    { cat: 'marca', href: WHATSAPP_GERAL },
    { cat: 'celulares', href: 'https://wa.me/5575981927544?text=Ol%C3%A1%2C%20vim%20do%20site%20e%20tenho%20interesse%20em%20celulares' },
    { cat: 'perfumes', href: 'https://wa.me/5575981927544?text=Ol%C3%A1%2C%20vim%20do%20site%20e%20tenho%20interesse%20em%20perfumes' },
    { cat: 'masculino', href: 'https://wa.me/5575981927544?text=Ol%C3%A1%2C%20vim%20do%20site%20e%20tenho%20interesse%20em%20moda%20masculina' },
    { cat: 'feminino', href: 'https://wa.me/5575981927544?text=Ol%C3%A1%2C%20vim%20do%20site%20e%20tenho%20interesse%20em%20moda%20feminina' },
    { cat: 'calcados', href: 'https://wa.me/5575981927544?text=Ol%C3%A1%2C%20vim%20do%20site%20e%20tenho%20interesse%20em%20cal%C3%A7ados' }
  ];

  // Fotos vivas do slide da marca (a foto do Uemenson e a logo): a zona do "perto" (retângulos em fração da caixa da imagem e folga em fração da largura dela), o período do respiro (s por lado) e o transform, de l (inclinação, −1 a 1), h (perto, 0 a 1) e r (respiro, 0 a 1).
  const FOTOS_VIVAS = [
    { seletor: '.ue-mascote', zonas: [[0, 0, 1, 1]], folga: 1 / 4, periodo: 3.2, // dur-flutuar-min
      transform: (l, h, r) => 'translateX(' + 3 * l + '%) rotate(' + 2 * l + 'deg) scale(' + (1 + 0.04 * h + 0.015 * r * (1 - h)) + ')' },
    // A logo é umas 7 vezes mais larga que a foto: anda o mesmo em px (0,4% dela ≈ 3% da foto), gira 0,6° (na largura dela a ponta direita já anda uns 11 px), cresce 3% e respira 0,8%, devagar e fora do compasso da foto.
    // O "perto" é a tinta (monograma e letreiro), não a caixa, que cobre quase o hero inteiro; a folga dá os mesmos ~48 px da foto. Gira em volta do ponto do E onde o Uemenson pisa (28.25% à esquerda da origem, que o CSS põe na altura dele), pra ele não descolar do letreiro.
    { seletor: '.ue-marca', zonas: [[0.41, 0.13, 0.61, 0.56], [0.05, 0.59, 0.95, 0.88]], folga: 1 / 30, periodo: 5, // dur-flutuar-max
      transform: (l, h, r) => 'translateX(' + 0.4 * l + '%) translateX(-28.25%) rotate(' + 0.6 * l + 'deg) translateX(28.25%) scale(' + (1 + 0.03 * h + 0.008 * r * (1 - h)) + ')' }
  ];

  // Regra de cor do README do DS: -clara e -funda com a mesma matiz e saturação HSL, luminosidade +14 e −12. Tinta: branco se passar de 4.5:1; senão a própria cor a 12% (quase preto da mesma matiz, como as tintas escuras do DS).
  function derivar(hex) {
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const [r, g, b] = rgb;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d) h = ((max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
    const paraHex = (canais) => '#' + canais.map((v) => Math.round(Math.min(Math.max(v, 0), 1) * 255).toString(16).padStart(2, '0')).join('');
    const comLuz = (luz) => {
      const L = Math.min(Math.max(luz, 0), 1);
      const c = (1 - Math.abs(2 * L - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = L - c / 2;
      const [p, q, w] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
      return paraHex([p + m, q + m, w + m]);
    };
    const luminancia = (canais) => canais
      .map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
      .reduce((soma, v, i) => soma + v * [0.2126, 0.7152, 0.0722][i], 0);
    const base = luminancia(rgb);
    const contraBranco = 1.05 / (base + 0.05);
    const escura = rgb.map((v) => v * 0.12);
    const usaBranco = contraBranco >= 4.5;
    return {
      cor: hex, clara: comLuz(l + 0.14), funda: comLuz(l - 0.12),
      tinta: usaBranco ? '#ffffff' : paraHex(escura),
      contraste: usaBranco ? contraBranco : (base + 0.05) / (luminancia(escura) + 0.05)
    };
  }

  // Vitrine: os 15 produtos do copy. As 5 principais usam as cores dos tokens; as outras 10 têm a base tirada da foto (estimativa visual) e o resto pela regra do README.
  const token = (c) => ({ cor: 'var(--' + c + ')', clara: 'var(--' + c + '-clara)', funda: 'var(--' + c + '-funda)', tinta: 'var(--' + c + '-tinta)' });
  const DESC = {
    celulares: 'iPhone e toda a linha Apple, direto na sua conversa com a loja. O destaque é o iPhone 18 Pro Max, e o bordô é a cor que mais vende.',
    perfumes: "O perfume dourado da Victoria's Secret é a cara da loja. Linhas como Prada Black, Versace Eros, Jean Paul Gaultier, Carolina Herrera 212 VIP e Lancôme La Vie Est Belle também passam pela loja, com opções pra vários estilos.",
    masculino: 'Roupas e acessórios, como carteiras e cintos, pra fechar o visual do jeito que você quer.',
    feminino: 'Roupas e acessórios pra montar o seu visual.',
    calcados: 'Pra completar o visual sem rodar atrás de outra loja.'
  };
  const CATEGORIA = { celulares: 'Celulares', perfumes: 'Perfumes importados', masculino: 'Masculino', feminino: 'Feminino', calcados: 'Calçados' };
  // href: "Olá, vim do site e tenho interesse em" + o nome do produto (o campo pedido do canvas).
  const produto = (cat, nome, rotulo, opcao, curto, arquivo, alt, href, base) => ({
    cat, categoria: CATEGORIA[cat], produto: nome, rotulo, opcao, curto, foto: 'img/produtos/' + arquivo + '.webp', alt, href, desc: DESC[cat],
    cores: base ? derivar(base) : token(cat)
  });
  const PEDIR = 'https://wa.me/5575981927544?text=Ol%C3%A1%2C%20vim%20do%20site%20e%20tenho%20interesse%20em%20';
  const PRODUTOS = [
    produto('celulares', 'iPhone 18 Pro Max', 'Bordô', 'Bordô', 'iPhone', 'celular-1-bordo', 'iPhone 18 Pro Max bordô', PEDIR + 'iPhone%2018%20Pro%20Max%20bord%C3%B4'),
    produto('celulares', 'iPhone 18 Pro Max', 'Glacial', 'Glacial', 'iPhone', 'celular-2-glacial', 'iPhone 18 Pro Max glacial', PEDIR + 'iPhone%2018%20Pro%20Max%20glacial', '#9db4cb'),
    produto('celulares', 'iPhone 18 Pro Max', 'Preto', 'Preto', 'iPhone', 'celular-3-preto', 'iPhone 18 Pro Max preto', PEDIR + 'iPhone%2018%20Pro%20Max%20preto', '#262628'),
    produto('perfumes', 'Lattafa Fakhr Lattafa', '', 'Fakhr Lattafa', 'Fakhr', 'perfume-1-dourado-lattafa', 'Perfume Fakhr Lattafa, com frasco e caixa dourados', PEDIR + 'Lattafa%20Fakhr%20Lattafa'),
    produto('perfumes', 'Al Wataniah Sabah Al Ward', '', 'Sabah Al Ward', 'Sabah', 'perfume-2-sabah-al-ward', 'Perfume Sabah Al Ward, com frasco e caixa bordô', PEDIR + 'Al%20Wataniah%20Sabah%20Al%20Ward', '#561c33'),
    produto('perfumes', "Victoria's Secret Velvet Petals", '', 'Velvet Petals', 'Velvet', 'perfume-3-victoria-secret-velvet-petals', "Loção e body splash Victoria's Secret Velvet Petals, em tom rosé", PEDIR + 'Victoria%27s%20Secret%20Velvet%20Petals', '#d6a29a'),
    produto('masculino', 'Conjunto camisa e shorts', 'Marrom', 'Marrom', 'Conjunto', 'masculino-1-marrom', 'Conjunto de camisa e shorts marrom', PEDIR + 'conjunto%20camisa%20e%20shorts%20marrom'),
    produto('masculino', 'Conjunto camisa e shorts', 'Bege', 'Bege', 'Conjunto', 'masculino-2-bege', 'Conjunto de camisa e shorts bege', PEDIR + 'conjunto%20camisa%20e%20shorts%20bege', '#d6cab5'),
    produto('masculino', 'Conjunto camisa e shorts', 'Branco', 'Branco', 'Conjunto', 'masculino-3-branco', 'Conjunto de camiseta e shorts branco', PEDIR + 'conjunto%20camisa%20e%20shorts%20branco', '#e6dfd0'),
    produto('feminino', 'Vestido de renda azul-marinho', '', 'Vestido', 'Vestido', 'feminino-1-vestido-azul-marinho', 'Vestido de renda azul-marinho', PEDIR + 'vestido%20de%20renda%20azul-marinho'),
    produto('feminino', 'Calça jeans com strass', '', 'Calça', 'Calça', 'feminino-2-calca-jeans', 'Calça jeans com strass', PEDIR + 'cal%C3%A7a%20jeans%20com%20strass', '#6f8db0'),
    produto('feminino', 'Saia jeans com brilho', '', 'Saia', 'Saia', 'feminino-3-saia-jeans-brilho', 'Saia jeans com brilho', PEDIR + 'saia%20jeans%20com%20brilho', '#8396b0'),
    produto('calcados', 'Tênis de corrida', 'Rosa-vermelho', 'Rosa-vermelho', 'Tênis', 'calcado-2-rosa-vermelho', 'Tênis de corrida rosa-vermelho', PEDIR + 't%C3%AAnis%20de%20corrida%20rosa-vermelho'),
    produto('calcados', 'Tênis de corrida', 'Cinza-vermelho', 'Cinza-vermelho', 'Tênis', 'calcado-1-cinza-vermelho', 'Tênis de corrida cinza com listras vermelhas', PEDIR + 't%C3%AAnis%20de%20corrida%20cinza-vermelho', '#bfc1c0'),
    produto('calcados', 'Tênis de corrida', 'Amarelo', 'Amarelo', 'Tênis', 'calcado-3-amarelo', 'Tênis de corrida amarelo', PEDIR + 't%C3%AAnis%20de%20corrida%20amarelo', '#e3ef2a')
  ];

  // Inclinação de uma foto viva, de −1 a 1: distância do ponteiro ao centro da imagem sobre a distância da imagem até a borda do hero daquele lado.
  function inclinacao(x, centro, esquerda, direita) {
    return Math.max(-1, Math.min(1, (x - centro) / Math.max(x < centro ? centro - esquerda : direita - centro, 1)));
  }

  // Onde o ponteiro está numa seção, num eixo: de −1 (no começo) a 1 (no fim), 0 no meio; fora dela, preso nas pontas.
  function rumo(p, inicio, tamanho) {
    return Math.max(-1, Math.min(1, (2 * (p - inicio)) / tamanho - 1));
  }

  // "Perto" de uma foto viva: o ponto (x, y) num dos retângulos [x0, y0, x1, y1], em fração da caixa r, ou a até `folga` px dele.
  function naZona(x, y, r, zonas, folga) {
    return zonas.some(([x0, y0, x1, y1]) => x > r.left + x0 * r.width - folga && x < r.left + x1 * r.width + folga && y > r.top + y0 * r.height - folga && y < r.top + y1 * r.height + folga);
  }

  // Autoverificação (a do canvas): tabela da cortina, curvas, a regra de cor (derivada dos tokens tem de bater com o DS), o slide da marca, os links do WhatsApp e a matemática das fotos vivas.
  const perto = (a, b) => [1, 3, 5].every((i) => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= 1);
  const mensagem = (href) => decodeURIComponent(href.split('?text=')[1]);
  console.assert(cobertura(0) === 0 && cobertura(1) === 1 && Math.abs(cobertura(0.583) - 0.55) < 1e-9, 'tabela de cobertura');
  console.assert(Math.abs(E.flutuar(0.5) - 0.5) < 1e-4 && E.chegada(1) === 1, 'curvas');
  console.assert(perto(derivar('#6b2836').clara, '#9f3b50') && perto(derivar('#cdad73').funda, '#bd9346'), 'regra de cor');
  PRODUTOS.forEach((p) => console.assert(!p.cores.contraste || p.cores.contraste >= 4.5, 'contraste da tinta: ' + p.produto + ' ' + p.opcao));
  console.assert(SLIDES.length === 6 && SLIDES[0].cat === 'marca' && mensagem(SLIDES[0].href) === 'Olá, vim do site e tenho interesse nos produtos da Uemenson Imports', 'slide da marca');
  SLIDES.slice(1).concat(PRODUTOS).forEach((s) => console.assert(mensagem(s.href).startsWith('Olá, vim do site e tenho interesse em '), 'mensagem do WhatsApp: ' + s.href));
  console.assert(inclinacao(0, 300, 0, 1300) === -1 && inclinacao(800, 300, 0, 1300) === 0.5 && inclinacao(300, 300, 0, 1300) === 0, 'inclinação da foto do Uemenson');
  const caixaTeste = { left: 0, top: 0, width: 100, height: 50 };
  console.assert(naZona(50, 10, caixaTeste, FOTOS_VIVAS[1].zonas, 0) && !naZona(20, 10, caixaTeste, FOTOS_VIVAS[1].zonas, 2) && naZona(-1, 0, caixaTeste, FOTOS_VIVAS[0].zonas, 25), 'zona do perto das fotos vivas');
  console.assert(rumo(0, 0, 100) === -1 && rumo(50, 0, 100) === 0 && rumo(75, 0, 100) === 0.5 && rumo(400, 0, 100) === 1 && rumo(-30, 0, 100) === -1, 'rumo do ponteiro nas luzes');

  const gsap = window.gsap;
  // Campanha da URL (utm_*) nos links trocados aqui; sem o utm.js, o link segue sem UTM.
  const comUtm = window.ueComUtm || ((href) => href);

  // ---------- Hero ----------

  const palco = document.querySelector('.ue-palco');
  const slides = Array.from(palco.querySelectorAll('.ue-slide'));
  const abas = Array.from(palco.querySelectorAll('.ue-aba'));
  const indicador = palco.querySelector('.ue-indicador');
  const ctaPalco = palco.querySelector('.ue-palco__cta');
  const botaoPausa = palco.querySelector('.ue-palco__pausa');
  console.assert(slides.length === SLIDES.length && abas.length === SLIDES.length - 1, 'slides e abas do hero');

  let atual = 0;
  let marcada = -1; // aba marcada; -1 = nenhuma (slide da marca)
  let pausado = false, andando = false, abrindo = false, reduzido = false, heroNaTela = true;
  let u = 1, movel = false, relogio = 0, enchimento = null, toque = null, regua = null;
  let fotosVivas = [];

  const camadasDo = (i) => Array.from(slides[i].querySelectorAll('.ue-camada'));
  // Só conta como na tela quando passa do limite (o isIntersecting sozinho fica verdadeiro até o último pixel sair).
  const visivel = (entrada, limite) => entrada.isIntersecting && entrada.intersectionRatio >= limite;

  // O que o slide atual muda fora dele: cor do palco (menu, CTA e setas atravessam pela transição do CSS), link do CTA e aba atual.
  function mostrarSlide(i) {
    palco.dataset.cat = SLIDES[i].cat;
    ctaPalco.href = comUtm(SLIDES[i].href);
    abas.forEach((aba, a) => aba.setAttribute('aria-current', String(a + 1 === i)));
  }

  function medirPalco() {
    const w = palco.clientWidth, h = palco.clientHeight;
    if (!w || !h) return;
    movel = PALCO_MOVEL.matches;
    u = movel ? Math.min(w / 640, (h - 200) / 620) : Math.min(w / 1440, h / 900);
    const n = movel ? 1 : Math.min(Math.max(Math.min(w / 1440, h / 900), 0.5), 1.3);
    palco.style.setProperty('--u', u + 'px');
    palco.style.setProperty('--n', n + 'px');
    slides.forEach((slide) => ajustarPalavra(slide.querySelector('.ue-palavra')));
    moverIndicador(marcada, true);
  }

  // Palavra do Palco: mede a tinta no canvas; acima de 1330 a 445px, vai a -0.035em e ao maior tamanho que dá 1400 de largura; centrada na linha de capitulares em y 403.5.
  function ajustarPalavra(el) {
    if (!el) return; // o slide da marca não tem palavra
    regua = regua || document.createElement('canvas').getContext('2d');
    regua.font = '700 100px Poppins';
    const medida = regua.measureText(el.textContent);
    const tinta = (medida.actualBoundingBoxLeft + medida.actualBoundingBoxRight) / 100;
    const longa = tinta * 445 > 1330;
    const ls = longa ? -0.035 : 0.005;
    const porPx = tinta + ls * (el.textContent.length - 1);
    const alvo = movel ? Math.min(1440, palco.clientWidth / u) * 0.92 : (longa ? 1400 : Infinity);
    const f = Math.min(445, alvo / porPx);
    el.style.setProperty('--f', f.toFixed(2));
    el.style.setProperty('--topo', (403.5 + 0.698 * f / 2 - 0.85 * f).toFixed(2));
    el.style.setProperty('--ls', ls + 'em');
  }

  function moverIndicador(i, instantaneo) {
    const aba = abas[i];
    if (instantaneo) indicador.style.transition = 'none';
    // Sem aba (i = -1, slide da marca): o indicador encolhe até sumir onde está.
    indicador.style.width = aba ? aba.offsetWidth + 'px' : '0px';
    if (aba) indicador.style.transform = 'translateX(' + aba.offsetLeft + 'px)';
    if (instantaneo) { void indicador.offsetWidth; indicador.style.transition = ''; }
    if (movel && aba) {
      const nav = aba.parentElement;
      nav.scrollTo({ left: aba.offsetLeft - (nav.clientWidth - aba.offsetWidth) / 2, behavior: reduzido ? 'auto' : 'smooth' });
    }
  }

  // Ordem e atrasos da abertura na referência: selo, abas, links, seta anterior (com a pausa), CTA, próxima.
  function elementosUi() {
    return [['.ue-menu .ue-selo', 0.25], ['.ue-abas', 0.33], ['.ue-links', 0.41], ['.ue-palco__seta--ant', 0.49], ['.ue-palco__pausa', 0.49], ['.ue-palco__cta', 0.57], ['.ue-palco__seta--prox', 0.65]]
      .map(([seletor, atraso]) => ({ el: palco.querySelector(seletor), atraso }))
      .filter((item) => item.el);
  }

  // Abertura: camadas do slide chegam da direita com paralaxe; a interface sobe 14px.
  function abrir(ui, camadas) {
    const largura = 1440 * u;
    gsap.fromTo(camadas, { x: (i, el) => Number(el.dataset.f) * largura }, { x: 0, duration: 0.9, ease: E.chegada, clearProps: 'transform', onComplete: () => { abrindo = false; } });
    ui.forEach((item) => gsap.to(item.el, { autoAlpha: 1, y: 0, duration: 1, delay: item.atraso, ease: E.chegada, clearProps: 'transform,opacity,visibility,transition' }));
    agendar(DUR_AUTO);
  }

  // Peças do meio (as dos cantos ficam paradas) flutuam ±7 no quadro e ±3° em volta do giro base, com duração sorteada entre 3,2 e 5 s e fase sorteada.
  function flutuar() {
    const amplitude = 7 * u;
    slides.forEach((slide) => {
      slide.querySelectorAll('.ue-camada:not(.ue-camada--cantos) .ue-peca img').forEach((img) => {
        gsap.fromTo(img, { y: -amplitude, rotation: -3 }, { y: amplitude, rotation: 3, duration: gsap.utils.random(3.2, 5), ease: E.flutuar, yoyo: true, repeat: -1 })
          .totalTime(gsap.utils.random(0, 4));
      });
    });
  }

  // Fotos vivas (a foto do Uemenson e a logo): inclinam de leve na direção do ponteiro (0,8 s), crescem quando ele chega perto (0,5 s), os dois em power2.out, e longe dele respiram (ease-flutuar, vaivém); quanto cada uma, em FOTOS_VIVAS.
  // Um transform só, na própria imagem, com a origem no CSS: a camada dela segue com a paralaxe da troca e da abertura, e os dois se somam. Devolve a limpeza pro matchMedia.
  function animarFotos() {
    fotosVivas = FOTOS_VIVAS.map((viva) => {
      const foto = palco.querySelector(viva.seletor);
      if (!foto) return null;
      const m = { viva, foto, dentro: false, lado: 0, perto: 0, respiro: 0 };
      m.irLado = gsap.quickTo(m, 'lado', { duration: 0.8, ease: 'power2.out' });
      m.irPerto = gsap.quickTo(m, 'perto', { duration: 0.5, ease: 'power2.out' });
      // O respiro nunca para, então o onUpdate dele pinta a imagem a cada quadro, já com a inclinação e o "perto" do momento; perto, o respiro some enquanto ela cresce.
      gsap.to(m, { respiro: 1, duration: viva.periodo, ease: E.flutuar, yoyo: true, repeat: -1, onUpdate: () => {
        foto.style.transform = viva.transform(m.lado, m.perto, m.respiro);
      } });
      return m;
    }).filter(Boolean);
    return () => {
      fotosVivas.forEach((m) => { m.foto.style.transform = ''; });
      fotosVivas = [];
    };
  }

  // Mouse ou caneta viram alvo da inclinação e do "perto" de cada foto viva; o toque não tem cursor e fica só o respiro.
  function apontar(evento) {
    if (evento.pointerType === 'touch' || !fotosVivas.length) return;
    const p = palco.getBoundingClientRect();
    fotosVivas.forEach((m) => {
      const r = m.foto.getBoundingClientRect();
      m.irLado(inclinacao(evento.clientX, r.left + r.width / 2, p.left, p.right));
      const dentro = naZona(evento.clientX, evento.clientY, r, m.viva.zonas, r.width * m.viva.folga);
      if (dentro !== m.dentro) { m.dentro = dentro; m.irPerto(dentro ? 1 : 0); }
    });
  }

  function largar() {
    fotosVivas.forEach((m) => {
      m.irLado(0);
      if (m.dentro) { m.dentro = false; m.irPerto(0); }
    });
  }

  // Troca automática: o indicador enche no tempo até a próxima; pausado ou com movimento reduzido, fica cheio e nada troca sozinho.
  function agendar(ms) {
    clearTimeout(relogio);
    const barra = indicador.firstElementChild;
    if (enchimento) { enchimento.kill(); enchimento = null; }
    if (pausado || reduzido || !gsap) {
      if (gsap) gsap.set(barra, { scaleX: 1 });
      return;
    }
    enchimento = gsap.fromTo(barra, { scaleX: 0 }, { scaleX: 1, duration: ms / 1000, ease: 'none' });
    relogio = setTimeout(() => {
      if (document.hidden || !heroNaTela || andando || abrindo) { agendar(DUR_AUTO); return; }
      irPara(atual + 1, 1, true);
    }, ms);
  }

  // Cortina do Palco: o slide atual é recortado da borda de saída seguindo a tabela de cobertura e anda 14% do quadro; o novo assenta com paralaxe por camada a partir da metade.
  function irPara(destino, dir, automatico) {
    if (andando || abrindo) return;
    const total = SLIDES.length;
    destino = (destino + total) % total;
    if (destino === atual) return;
    dir = dir || (destino > atual ? 1 : -1);
    agendar(automatico ? DUR_AUTO : DUR_PAUSA);
    const A = slides[atual], B = slides[destino];
    marcada = destino - 1;
    mostrarSlide(destino);
    moverIndicador(marcada, false);
    if (reduzido || !gsap) {
      A.style.visibility = 'hidden'; A.style.zIndex = '0';
      B.style.visibility = 'visible'; B.style.zIndex = '2';
      atual = destino;
      return;
    }
    andando = true;
    const largura = 1440 * u;
    const camadasA = camadasDo(atual), camadasB = camadasDo(destino);
    const moverA = camadasA.map((el) => gsap.quickSetter(el, 'x', 'px'));
    const moverB = camadasB.map((el) => gsap.quickSetter(el, 'x', 'px'));
    const fatores = camadasB.map((el) => Number(el.dataset.f));
    const progresso = { t: 0 };
    const pintar = () => {
      const c = cobertura(Math.min(progresso.t, 1));
      A.style.clipPath = dir > 0 ? 'inset(0 ' + c * 100 + '% 0 0)' : 'inset(0 0 0 ' + c * 100 + '%)';
      moverA.forEach((mover) => mover(-dir * c * 0.14 * largura));
      const k = Math.min(Math.max((progresso.t - 0.5) / 0.42, 0), 1);
      const assentou = 1 - (1 - k) * (1 - k);
      moverB.forEach((mover, i) => mover(dir * (1 - assentou) * fatores[i] * largura));
    };
    B.style.visibility = 'visible';
    B.style.zIndex = '1';
    A.style.zIndex = '2';
    pintar();
    gsap.to(progresso, {
      t: 1, duration: DUR_TROCA / 1000, ease: 'none', onUpdate: pintar,
      onComplete: () => {
        A.style.visibility = 'hidden';
        A.style.zIndex = '0';
        A.style.clipPath = '';
        gsap.set(camadasA.concat(camadasB), { clearProps: 'transform' });
        B.style.zIndex = '2';
        atual = destino;
        andando = false;
      }
    });
  }

  function alternarPausa() {
    pausado = !pausado;
    botaoPausa.setAttribute('aria-pressed', String(pausado));
    agendar(DUR_AUTO);
  }

  // ---------- Vitrine ----------

  const vit = document.querySelector('.ue-vit');
  const vitrine = vit.querySelector('.ue-vitrine');
  const quadroVitrine = vitrine.querySelector('.ue-quadro');
  const info = vitrine.querySelector('.ue-vitrine__info');
  const infoCategoria = info.querySelector('.categoria');
  const infoProduto = info.querySelector('.produto');
  const infoRotulo = info.querySelector('.rotulo');
  const nome = vitrine.querySelector('.ue-vitrine__nome');
  const fotoVitrine = vitrine.querySelector('.ue-vitrine__produto');
  const desc = vitrine.querySelector('.ue-vitrine__desc');
  const trilho = vitrine.querySelector('.ue-trilho');
  const faixa = vitrine.querySelector('.ue-trilho__faixa');
  const capsula = vitrine.querySelector('.ue-capsula');
  const capsulaNome = capsula.querySelector('.ue-capsula__nome');
  const miniaturas = Array.from(faixa.querySelectorAll('.ue-miniatura'));
  const [vitAnterior, vitProxima] = vitrine.querySelectorAll('.ue-seletor > .ue-seta');
  const ctaVitrine = vitrine.querySelector('.ue-vitrine__cta');
  console.assert(miniaturas.length === PRODUTOS.length, 'miniaturas da vitrine');

  let escolhido = 0; // produto da miniatura marcada e do botão
  let vezVitrine = 0;

  function aplicarCores(i) {
    const cores = PRODUTOS[i].cores;
    vit.style.setProperty('--cor', cores.cor);
    vit.style.setProperty('--cor-clara', cores.clara);
    vit.style.setProperty('--cor-funda', cores.funda);
    vit.style.setProperty('--cor-tinta', cores.tinta);
  }

  function uVitrine() {
    return VITRINE_MOVEL.matches ? vitrine.clientWidth / 430 : quadroVitrine.offsetWidth / 1440;
  }

  // Nome gigante: encolhe até 800 de largura no quadro (no celular, até 90% da largura).
  function ajustarNome() {
    const limite = VITRINE_MOVEL.matches ? vitrine.clientWidth * 0.9 : 800 * uVitrine();
    nome.style.setProperty('--gk', '1');
    if (nome.offsetWidth) nome.style.setProperty('--gk', Math.min(1, limite / nome.offsetWidth).toFixed(4));
  }

  // Cápsula vai até a miniatura escolhida; com mais de 7 na fileira (5 no celular), a faixa desliza pra manter a escolhida à vista.
  function posicionarCapsula() {
    const mini = miniaturas[escolhido];
    capsula.style.transform = 'translateX(' + mini.offsetLeft + 'px)';
    const folga = parseFloat(getComputedStyle(trilho).paddingLeft) || 0;
    const visivelNoTrilho = trilho.clientWidth - 2 * folga;
    const centro = mini.offsetLeft + mini.offsetWidth / 2;
    const deslocamento = Math.max(0, Math.min(centro - visivelNoTrilho / 2, faixa.offsetWidth - visivelNoTrilho));
    faixa.style.transform = 'translateX(' + -deslocamento + 'px)';
  }

  // O que muda na hora da escolha: miniatura marcada, cápsula com o nome da opção e o botão do WhatsApp.
  function marcarEscolhido(i) {
    miniaturas.forEach((mini, m) => mini.setAttribute('aria-pressed', String(m === i)));
    capsulaNome.textContent = PRODUTOS[i].opcao;
    ctaVitrine.href = comUtm(PRODUTOS[i].href);
    posicionarCapsula();
  }

  // O que muda depois da saída: coluna, nome gigante (uma letra por <i>), foto e descrição; e o produto entra.
  function exibir(i) {
    const p = PRODUTOS[i];
    infoCategoria.textContent = p.categoria;
    infoProduto.textContent = p.produto;
    infoRotulo.textContent = p.rotulo;
    infoRotulo.hidden = !p.rotulo;
    nome.firstElementChild.replaceChildren(...Array.from(p.curto, (letra) => {
      const el = document.createElement('i');
      el.textContent = letra;
      return el;
    }));
    fotoVitrine.src = p.foto;
    fotoVitrine.alt = p.alt;
    desc.textContent = p.desc;
    entrarProduto();
  }

  // Troca de produto (Sneaker): cores atravessam no CSS; letras caem e foto, coluna e descrição saem; depois o novo entra.
  function escolher(i) {
    const total = PRODUTOS.length;
    i = (i + total) % total;
    if (i === escolhido) return;
    escolhido = i;
    const vez = ++vezVitrine;
    aplicarCores(i);
    marcarEscolhido(i);
    if (reduzido || !gsap) { exibir(i); return; }
    const uv = uVitrine();
    const letras = Array.from(nome.querySelectorAll('i'));
    const blocos = [fotoVitrine, info, desc];
    gsap.killTweensOf(letras.concat(blocos));
    gsap.to(letras, { yPercent: 105, duration: 0.32, stagger: 0.016, ease: E.letraSai });
    gsap.to(blocos, { opacity: 0, y: 14 * uv, duration: 0.38, ease: E.letraSai });
    const espera = Math.max(380, 320 + 16 * Math.max(letras.length - 1, 0)) / 1000;
    gsap.delayedCall(espera, () => { if (vez === vezVitrine) exibir(i); });
  }

  function entrarProduto() {
    ajustarNome();
    if (reduzido || !gsap) return;
    const uv = uVitrine();
    const letras = Array.from(nome.querySelectorAll('i'));
    const blocos = [fotoVitrine, info, desc];
    gsap.fromTo(letras, { yPercent: 105 }, { yPercent: 0, duration: 0.82, stagger: 0.034, ease: E.letraEntra });
    gsap.fromTo(blocos, { opacity: 0, y: 24 * uv, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.82, stagger: 0.06, ease: E.suave, clearProps: 'transform,opacity' });
  }

  // ---------- Nova loja ----------

  const videos = Array.from(document.querySelectorAll('.ue-video__midia'));
  const botoesVideo = Array.from(document.querySelectorAll('.ue-video__pausa'));
  const videoPausado = videos.map(() => false);
  const videoNaTela = videos.map(() => false);

  // Vídeo toca sem som só enquanto aparece na tela e não foi pausado.
  function tocarVideo(i) {
    const video = videos[i];
    if (!videoNaTela[i] || videoPausado[i]) { video.pause(); return; }
    video.muted = true;
    const tocando = video.play();
    // Navegador que bloqueia autoplay: o vídeo fica parado e o botão passa a mostrar "tocar". Pausa no meio do play (AbortError) é esperada.
    if (tocando && tocando.catch) {
      tocando.catch((erro) => {
        if (!erro || erro.name !== 'NotAllowedError') return;
        videoPausado[i] = true;
        botoesVideo[i].setAttribute('aria-pressed', 'true');
      });
    }
  }

  function pausarVideos() {
    videos.forEach((video, i) => {
      videoPausado[i] = true;
      botoesVideo[i].setAttribute('aria-pressed', 'true');
      video.pause();
    });
  }

  // ---------- Medidas, observadores e eventos ----------

  function remedir() {
    medirPalco();
    ajustarNome();
    posicionarCapsula();
  }

  let quadroMedida = 0;
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(quadroMedida);
      quadroMedida = requestAnimationFrame(remedir);
    });
    ro.observe(palco);
    ro.observe(vitrine);
  }
  // Poppins chega depois do primeiro desenho: mede de novo quando qualquer fonte termina de carregar.
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', remedir);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entrada]) => { heroNaTela = visivel(entrada, 0.3); }, { threshold: 0.3 }).observe(palco);
    const ioVideo = new IntersectionObserver((entradas) => entradas.forEach((entrada) => {
      const i = videos.indexOf(entrada.target);
      if (i < 0) return;
      videoNaTela[i] = visivel(entrada, 0.35);
      tocarVideo(i);
    }), { threshold: 0.35 });
    videos.forEach((video) => ioVideo.observe(video));
  }

  abas.forEach((aba, i) => aba.addEventListener('click', () => irPara(i + 1))); // a aba i leva ao slide i + 1 (o 0 é o da marca)
  palco.querySelector('.ue-palco__seta--ant').addEventListener('click', () => irPara(atual - 1, -1));
  palco.querySelector('.ue-palco__seta--prox').addEventListener('click', () => irPara(atual + 1, 1));
  botaoPausa.addEventListener('click', alternarPausa);
  palco.addEventListener('pointerdown', (evento) => { toque = { x: evento.clientX, y: evento.clientY }; });
  // No celular, mexer na faixa das abas conta como interação e a troca automática espera a pausa: sem isso, o slide seguinte puxava a faixa de volta pra centrar a aba dele e Calçados sumia antes do toque.
  ['pointerdown', 'wheel'].forEach((tipo) => abas[0].parentElement.addEventListener(tipo, () => { if (movel) agendar(DUR_PAUSA); }, { passive: true }));
  palco.addEventListener('pointerup', (evento) => {
    if (!toque) return;
    const dx = evento.clientX - toque.x, dy = evento.clientY - toque.y;
    toque = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) irPara(atual + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });
  palco.addEventListener('pointermove', apontar);
  palco.addEventListener('pointerleave', largar);
  // ←/→ trocam a categoria do hero na página toda, sem precisar de foco nele.
  // Fica de fora: com Alt, Ctrl, Cmd ou Shift (Alt+← é o Voltar do navegador) e com o hero fora da tela, onde a troca nem seria vista.
  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'ArrowRight' && evento.key !== 'ArrowLeft') return;
    if (evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey || !heroNaTela) return;
    const passo = evento.key === 'ArrowRight' ? 1 : -1;
    irPara(atual + passo, passo);
  });

  miniaturas.forEach((mini, i) => mini.addEventListener('click', () => escolher(i)));
  vitAnterior.addEventListener('click', () => escolher(escolhido - 1));
  vitProxima.addEventListener('click', () => escolher(escolhido + 1));

  botoesVideo.forEach((botao, i) => botao.addEventListener('click', () => {
    videoPausado[i] = !videoPausado[i];
    botao.setAttribute('aria-pressed', String(videoPausado[i]));
    tocarVideo(i);
  }));

  // Mapa do Google: só quando a seção Como chegar chega a 200px da tela; até lá, o espaço reservado do canvas.
  const mapa = document.querySelector('.ue-chegar__mapa');
  const carregarMapa = () => {
    const quadro = document.createElement('iframe');
    quadro.src = mapa.dataset.mapa;
    quadro.title = 'Mapa de Itatim-BA no Google Maps';
    quadro.allowFullscreen = true;
    mapa.classList.remove('ue-vaga');
    mapa.replaceChildren(quadro);
  };
  if ('IntersectionObserver' in window) {
    const ioMapa = new IntersectionObserver((entradas) => {
      if (!entradas.some((entrada) => entrada.isIntersecting)) return;
      ioMapa.disconnect();
      carregarMapa();
    }, { rootMargin: '0px 0px 200px 0px' });
    ioMapa.observe(mapa);
  } else {
    carregarMapa();
  }

  // ---------- Lâmpadas das seções nas cores da marca ----------

  // Cada .ue-luz vai até LUZ_X px na horizontal e LUZ_Y na vertical na direção do ponteiro, pelo rumo dele na seção, vezes a profundidade dela no CSS (--prof; --prof-x só na horizontal), deslizando; sem ponteiro, volta pro lugar. O respiro é do CSS e não para. Devolve a limpeza pro matchMedia.
  // No toque, o navegador corta os pointer events quando assume a rolagem (pointercancel): o touchmove segue o dedo durante ela. Tudo passivo, pra não segurar a rolagem.
  const LUZ_X = 18, LUZ_Y = 10;
  function animarLuzes() {
    const limpezas = Array.from(document.querySelectorAll('.ue-bloco--marca')).map((secao) => {
      const luzes = Array.from(secao.querySelectorAll('.ue-luz')).map((el) => {
        const estilo = getComputedStyle(el);
        const prof = parseFloat(estilo.getPropertyValue('--prof')) || 1;
        return {
          el,
          dx: LUZ_X * prof * (parseFloat(estilo.getPropertyValue('--prof-x')) || 1),
          dy: LUZ_Y * prof,
          irX: gsap.quickTo(el, 'x', { duration: 1.2, ease: 'power3.out' }),
          irY: gsap.quickTo(el, 'y', { duration: 1.2, ease: 'power3.out' })
        };
      });
      const mirar = (x, y) => {
        const r = secao.getBoundingClientRect();
        const nx = rumo(x, r.left, r.width), ny = rumo(y, r.top, r.height);
        luzes.forEach((luz) => { luz.irX(luz.dx * nx); luz.irY(luz.dy * ny); });
      };
      const soltar = () => luzes.forEach((luz) => { luz.irX(0); luz.irY(0); });
      const ouvintes = [
        ['pointerdown', (evento) => mirar(evento.clientX, evento.clientY)],
        ['pointermove', (evento) => mirar(evento.clientX, evento.clientY)],
        ['touchmove', (evento) => mirar(evento.touches[0].clientX, evento.touches[0].clientY)],
        ['pointerleave', soltar], ['touchend', soltar], ['touchcancel', soltar]
      ];
      ouvintes.forEach(([tipo, ouvir]) => secao.addEventListener(tipo, ouvir, { passive: true }));
      return () => {
        ouvintes.forEach(([tipo, ouvir]) => secao.removeEventListener(tipo, ouvir));
        luzes.forEach((luz) => { luz.el.style.transform = ''; });
      };
    });
    return () => limpezas.forEach((limpar) => limpar());
  }

  // ---------- Começo ----------

  aplicarCores(0);
  remedir();
  // Fonte pronta (ou 3 s, o que vier antes): mede de novo palavra, abas e nome. Se a fonte falhar, segue com a reserva do sistema.
  const fonte = document.fonts && document.fonts.load ? document.fonts.load('700 100px Poppins').catch(() => null) : Promise.resolve();
  const fontes = Promise.race([fonte, new Promise((pronto) => setTimeout(pronto, 3000))]).then(remedir);

  if (!gsap) { // GSAP não carregou: tudo troca na hora e não há troca automática
    reduzido = true;
    palco.classList.add('is-pronto');
    return;
  }
  gsap.matchMedia().add({ reduzir: '(prefers-reduced-motion: reduce)', animar: '(prefers-reduced-motion: no-preference)' }, (ctx) => {
    reduzido = ctx.conditions.reduzir;
    if (reduzido) {
      abrindo = false;
      pausarVideos(); // com movimento reduzido, vídeo nunca toca sozinho
      agendar(DUR_AUTO);
      palco.classList.add('is-pronto');
      return undefined;
    }
    const ui = elementosUi();
    const camadas = camadasDo(atual);
    const largura = 1440 * u;
    abrindo = true;
    // transition: none enquanto sobe; a do hover (no CSS) brigaria com o GSAP no mesmo transform.
    gsap.set(ui.map((item) => item.el), { autoAlpha: 0, y: 14, transition: 'none' });
    gsap.set(camadas, { x: (i, el) => Number(el.dataset.f) * largura });
    palco.classList.add('is-pronto');
    flutuar();
    const pararFotos = animarFotos();
    const pararLuzes = animarLuzes();
    let valendo = true;
    fontes.then(() => { if (valendo) ctx.add(() => abrir(ui, camadas)); });
    return () => { valendo = false; abrindo = false; pararFotos(); pararLuzes(); };
  });
})();
