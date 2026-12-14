/* Uemenson Imports — campanha da URL (UTM) repassada aos links de fora: WhatsApp, Instagram e Google Maps.
   Quem chega por um link com utm_* (anúncio, bio, QR code) sai pra esses destinos com os mesmos parâmetros. Sem UTM na URL, nenhum link muda.
   Carrega antes de site.js, nas duas páginas (index.html e 404.html): os botões do WhatsApp que o site.js troca na hora (hero e vitrine) passam por window.ueComUtm. */
(() => {
  'use strict';

  const CHAVES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id'];
  const DESTINOS = 'a[href^="https://wa.me/"], a[href^="https://www.instagram.com/"], a[href^="https://www.google.com/maps"]';

  // Acrescenta os pares [chave, valor] no fim da query, antes da âncora, sem reescrever o que o destino já tem (o ?text= do WhatsApp fica igual, byte a byte).
  // Chave que o destino já traz fica a dele. Valor codificado: um utm_source com &, = ou # não cria nem troca outro parâmetro (como o text do WhatsApp).
  function juntarUtm(href, pares) {
    const doDestino = new URL(href, document.baseURI).searchParams;
    const novos = pares.filter(([chave]) => !doDestino.has(chave));
    if (!novos.length) return href;
    const ancora = href.indexOf('#');
    const fim = ancora < 0 ? href.length : ancora;
    const antes = href.slice(0, fim);
    const query = novos.map(([chave, valor]) => chave + '=' + encodeURIComponent(valor)).join('&');
    return antes + (antes.includes('?') ? '&' : '?') + query + href.slice(fim);
  }

  // Autoverificação: query do destino intacta, valor codificado, chave do destino mantida, âncora no fim e, sem UTM, o mesmo link.
  const zap = 'https://wa.me/5575981927544?text=Ol%C3%A1%2C%20vim%20do%20site';
  console.assert(juntarUtm(zap, [['utm_source', 'teste'], ['utm_campaign', 'x']]) === zap + '&utm_source=teste&utm_campaign=x', 'UTM depois do ?text= do WhatsApp');
  console.assert(juntarUtm('https://www.instagram.com/uemensonimportsitatim/', [['utm_source', 'a b&text=oi#x']]) === 'https://www.instagram.com/uemensonimportsitatim/?utm_source=a%20b%26text%3Doi%23x', 'valor da UTM codificado');
  console.assert(juntarUtm('https://exemplo.test/?utm_source=dele#topo', [['utm_source', 'meu'], ['utm_id', '7']]) === 'https://exemplo.test/?utm_source=dele&utm_id=7#topo', 'chave do destino e âncora');
  console.assert(juntarUtm(zap, []) === zap, 'sem UTM, o mesmo link');

  // UTM vazia (utm_source=) não conta.
  const daPagina = new URLSearchParams(window.location.search);
  const utm = CHAVES.filter((chave) => daPagina.get(chave)).map((chave) => [chave, daPagina.get(chave)]);

  window.ueComUtm = (href) => (utm.length ? juntarUtm(href, utm) : href);
  if (utm.length) document.querySelectorAll(DESTINOS).forEach((link) => { link.href = juntarUtm(link.getAttribute('href'), utm); });
})();
