/*
  6JOHAN カート追加モーダルの金額表示 — 2026-12-07
  追加直後のモーダル（Dawn の cart-notification）に小計・送料目安・合計を出す。
  送料は商品メタフィールドの梱包サイズとお届け先（既定=東京都 / 選択済みの都道府県）から
  assets/6johan-shipping.js の送料表で計算する。サイズ未登録の商品が含まれるときは
  「購入手続きで確定」と表示し、架空の金額は出さない。
*/
(function () {
  if (window.__sixjCartNotifyBoot) return;
  window.__sixjCartNotifyBoot = true;

  function yen(n) {
    return '¥' + Math.round(n).toLocaleString('ja-JP');
  }

  function update() {
    var box = document.querySelector('[data-sixj-notif]');
    if (!box) return;
    var SHIP = window.SixjShipping || {};
    var feeEl = box.querySelector('[data-sixj-notif-fee]');
    var totEl = box.querySelector('[data-sixj-notif-total]');
    var subtotal = parseInt(box.getAttribute('data-subtotal'), 10);
    if (isNaN(subtotal)) subtotal = 0;

    var items = box.querySelectorAll('[data-sixj-notif-item]');
    if (!items.length || !SHIP.lookupFee) {
      if (feeEl) feeEl.textContent = '購入手続きで確定';
      if (totEl) totEl.textContent = yen(subtotal / 100) + '＋送料';
      return;
    }

    var pref = SHIP.readPref ? SHIP.readPref() : '東京都';
    var fee = 0;
    var unknown = false;
    for (var i = 0; i < items.length; i++) {
      var size = parseInt(items[i].getAttribute('data-size'), 10);
      var qty = parseInt(items[i].getAttribute('data-qty'), 10) || 1;
      var hit = size > 0 ? SHIP.lookupFee(size, pref) : null;
      if (!hit) {
        unknown = true;
        continue;
      }
      fee += hit.fee * Math.min(qty, SHIP.MAX_MULTIPLIER || 4);
    }

    if (unknown) {
      if (feeEl) feeEl.textContent = '購入手続きで確定';
      if (totEl) totEl.textContent = yen(subtotal / 100) + '＋送料';
      return;
    }
    if (feeEl) feeEl.textContent = yen(fee) + '（' + pref + '）';
    if (totEl) totEl.textContent = yen((subtotal + fee * 100) / 100);
  }

  function boot() {
    update();
    var target = document.getElementById('cart-notification-product');
    if (target && window.MutationObserver) {
      var timer = null;
      var mo = new MutationObserver(function () {
        if (timer) clearTimeout(timer);
        timer = setTimeout(update, 60);
      });
      mo.observe(target, { childList: true, subtree: true, characterData: true });
    }
    document.addEventListener('cart:updated', update);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
