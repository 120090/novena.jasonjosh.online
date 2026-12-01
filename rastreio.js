/* ==========================================================================
   rastreio.js: rastreador próprio de origem das vendas (substitui a Utmify)

   O que faz:
   1. Guarda os UTMs e o fbclid de quem chega pelo anúncio (localStorage, 30 dias).
   2. Repassa esses parâmetros em todo link interno do site (quiz → página de venda).
   3. Na hora do clique para a Hotmart, monta o link do checkout com:
        sck = fb_<id do anúncio>   (é o que a planilha usa para saber de qual anúncio veio a venda)
        src = código do quiz       (mantém o rastreio do quiz, ver quiz/RASTREIO.md)
        utm_* repassados
   Não grava dado pessoal nenhum.

   Nos anúncios, use estes Parâmetros de URL (Meta → Anúncio → Rastreamento):
   utm_source=fb&utm_campaign={{campaign.id}}&utm_medium={{adset.id}}&utm_content={{ad.id}}&utm_term={{placement}}
   ========================================================================== */
(function () {
  var CHAVE = 'cc_origem';
  var VALIDADE = 30 * 24 * 60 * 60 * 1000;
  var CAMPOS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'];

  function ler() {
    try {
      var o = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (o && Date.now() - o.t < VALIDADE) return o;
    } catch (e) {}
    return null;
  }
  function gravar(o) {
    try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch (e) {}
  }

  // 1. captura: um clique novo de anúncio substitui a origem anterior
  var url = new URLSearchParams(location.search);
  var origem = ler();
  if (url.get('utm_source') || url.get('fbclid')) {
    origem = { t: Date.now(), p: {} };
    CAMPOS.forEach(function (k) { if (url.get(k)) origem.p[k] = url.get(k); });
    gravar(origem);
  }
  var p = (origem && origem.p) || {};

  function sck() {
    if (p.utm_content && /^\d+$/.test(p.utm_content)) return (p.utm_source || 'fb') + '_' + p.utm_content;
    if (p.utm_source) return (p.utm_source + '_' + (p.utm_content || p.utm_campaign || 'x')).slice(0, 60);
    return '';
  }

  function decorar(a) {
    if (!a || !a.href) return;
    var u;
    try { u = new URL(a.href, location.href); } catch (e) { return; }
    var hotmart = /(^|\.)hotmart\.com$/.test(u.hostname);
    var interno = u.hostname === location.hostname;
    if (!hotmart && !interno) return;

    CAMPOS.forEach(function (k) { if (p[k] && !u.searchParams.get(k)) u.searchParams.set(k, p[k]); });

    if (hotmart) {
      var s = sck();
      if (s) u.searchParams.set('sck', s);
      var src = url.get('src');
      if (src && !u.searchParams.get('src')) u.searchParams.set('src', src);
    }
    a.href = u.toString();
  }

  function decorarTudo() {
    var links = document.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) decorar(links[i]);
  }

  // 2. links já na página
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorarTudo);
  else decorarTudo();

  // 3. links que mudam depois (troca de kit, botão do resultado do quiz): decora no clique
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a) decorar(a);
  }, true);

  // para outros scripts do site usarem, se precisarem
  window.ccOrigem = { params: p, sck: sck };
})();
