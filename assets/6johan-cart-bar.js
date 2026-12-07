/*
  6JOHAN カートページの下部固定CTA（スマホ） — 2026-12-07
  - カートページで「合計（目安）」と「購入手続きに進む」を画面下に常時表示する。
    （インラインのCTAはスマホでファーストビュー外 y≈990 にあったため）
  - 金額はカートの送料・合計目安（snippets/6johan-cart-summary）の表示をそのまま写す。
    セクション再描画（数量変更）にもMutationObserverで追従する。
  - 表示はCSS側でスマホ幅のみ。PCは右カラムのCTAがファーストビュー内にあるため出さない。
*/
(function () {
  if (window.__sixjCartBarBoot) return;
  window.__sixjCartBarBoot = true;

  var BAR_ID = 'sixjCartBar';

  function yen(n) {
    return '¥' + Math.round(n).toLocaleString('ja-JP');
  }

  function isCartPage() {
    return !!document.getElementById('main-cart-footer');
  }

  /* Shopifyのプレビューバー（画面下に固定）の高さを逃がす */
  function previewBarHeight() {
    var el = document.getElementById('PBarNextFrameWrapper') || document.getElementById('preview-bar-iframe');
    if (!el) return 0;
    var r = el.getBoundingClientRect();
    return r.height > 4 ? Math.round(r.height) : 0;
  }

  function readTotal() {
    var el = document.querySelector('.sixj-csum--page [data-sixj-csum-total]');
    if (el) {
      var t = (el.textContent || '').trim();
      if (t && t.indexOf('¥') === 0) return t.replace(/\s*（税込）\s*$/, '');
    }
    var host = document.querySelector('.sixj-csum--page[data-subtotal]');
    if (host) {
      var v = parseInt(host.getAttribute('data-subtotal'), 10);
      if (!isNaN(v)) return yen(v / 100);
    }
    var fallback = document.querySelector('#main-cart-footer .totals__total-value');
    if (fallback) return (fallback.textContent || '').trim();
    return '';
  }

  function build() {
    var bar = document.createElement('div');
    bar.className = 'j6cartbar';
    bar.id = BAR_ID;
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML =
      '<div class="j6cartbar__sum">' +
      '<span class="j6cartbar__label">合計（目安・税込）</span>' +
      '<strong class="j6cartbar__value" data-j6cartbar-total></strong>' +
      '</div>' +
      '<button type="button" class="j6cartbar__btn" data-j6cartbar-checkout>購入手続きに進む</button>';
    document.body.appendChild(bar);
    /* テーマの「購入手続きに進む」(id=checkout) をそのまま押す。
       form属性でフォームを送るだけだとテーマ/Shopify側の遷移処理を通らないことがある。 */
    var go = bar.querySelector('[data-j6cartbar-checkout]');
    if (go) {
      go.addEventListener('click', function () {
        var c = document.getElementById('checkout');
        if (c && !c.disabled) {
          c.click();
        } else if (c) {
          c.form && c.form.submit();
        }
      });
    }
    return bar;
  }

  function sync() {
    var bar = document.getElementById(BAR_ID);
    if (!isCartPage()) {
      if (bar) bar.remove();
      document.body.classList.remove('j6cartbar-on');
      return;
    }
    /* Dawn はカートが空でも .cart__empty-text をDOMに残す（CSSで非表示）ため、
       表示可否は実際の購入ボタンの有無・disabled で判断する。 */
    var inlineCheckout = document.getElementById('checkout');
    var isEmpty = !inlineCheckout || inlineCheckout.disabled;
    if (isEmpty) {
      if (bar) {
        bar.classList.remove('is-on');
        bar.setAttribute('aria-hidden', 'true');
      }
      document.body.classList.remove('j6cartbar-on');
      return;
    }
    if (!bar) bar = build();

    /* PCでは下部CTAを出さない（右カラムのCTAがファーストビュー内にあるため）。
       出していないときは body のクラスも外し、AIピルの位置を変えない。 */
    var isMobile = window.matchMedia && window.matchMedia('(max-width: 989px)').matches;
    if (!isMobile) {
      bar.classList.remove('is-on');
      bar.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('j6cartbar-on');
      return;
    }

    var total = readTotal();
    var val = bar.querySelector('[data-j6cartbar-total]');
    if (val && total) val.textContent = total;

    var btn = bar.querySelector('.j6cartbar__btn');
    if (btn) btn.disabled = false;

    var pbar = previewBarHeight();
    if (pbar) bar.style.setProperty('--sixj-pbar', pbar + 'px');

    bar.classList.add('is-on');
    bar.setAttribute('aria-hidden', 'false');
    document.body.classList.add('j6cartbar-on');
    /* 高さ・プレビューバーの逃げ幅をまとめて1つの変数に入れる（html要素に置くので子孫すべてに継承される） */
    function setHeight() {
      var h = bar.offsetHeight || 69;
      document.documentElement.style.setProperty('--j6cartbar-h', h + 'px');
      document.documentElement.style.setProperty('--j6cartbar-gap', h + pbar + 14 + 'px');
    }
    setHeight();
    if (window.requestAnimationFrame) window.requestAnimationFrame(setHeight);
  }

  function boot() {
    sync();
    var timer = null;
    function schedule() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(sync, 120);
    }
    if (window.MutationObserver) {
      var mo = new MutationObserver(function (records) {
        for (var i = 0; i < records.length; i++) {
          var r = records[i];
          if (r.type === 'characterData') { schedule(); return; }
          var nodes = r.addedNodes;
          for (var j = 0; j < nodes.length; j++) {
            var n = nodes[j];
            if (n.nodeType !== 1) continue;
            if (
              n.id === 'main-cart-footer' ||
              n.id === 'cart' ||
              (n.querySelector && (n.querySelector('#main-cart-footer') || n.querySelector('[data-sixj-csum]') || n.querySelector('#checkout')))
            ) {
              schedule();
              return;
            }
          }
        }
        /* csum の金額書き換え（子要素の差し替え）も拾う */
        for (var k = 0; k < records.length; k++) {
          var t = records[k].target;
          if (t && t.closest && t.closest('[data-sixj-csum]')) { schedule(); return; }
        }
      });
      mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    window.addEventListener('load', sync);
    window.addEventListener('resize', sync);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
