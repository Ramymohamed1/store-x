/* Progressive enhancement only. Every page works with this file blocked:
   quantities can be typed, variants chosen by the radio group, and the order
   still posts. The script just makes it nicer. */
(function () {
  'use strict';

  /* ---------- quantity steppers ---------- */
  document.querySelectorAll('[data-qty-stepper]').forEach(function (stepper) {
    var input = stepper.querySelector('[data-qty-input]');
    if (!input) return;

    stepper.querySelectorAll('button[data-step]').forEach(function (button) {
      button.addEventListener('click', function () {
        var step = Number(button.getAttribute('data-step')) || 0;
        var min = Number(input.min) || 1;
        var max = Number(input.max) || 99;
        var next = (Number(input.value) || min) + step;
        input.value = String(Math.min(Math.max(next, min), max));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
  });

  /* ---------- product page: variant drives price, stock and the qty ceiling ---------- */
  var buyForm = document.querySelector('.pdp__form, .buy-form');
  if (buyForm) {
    var priceDisplay = document.querySelector('[data-price-display]');
    var stockLine = document.querySelector('[data-stock-line]');
    var qtyInput = buyForm.querySelector('[data-qty-input]');
    var submit = buyForm.querySelector('button[type="submit"]');

    buyForm.querySelectorAll('input[name="variantId"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        if (!radio.checked) return;
        var stock = Number(radio.getAttribute('data-stock')) || 0;

        if (priceDisplay) priceDisplay.textContent = radio.getAttribute('data-price-label') || '';

        if (qtyInput) {
          qtyInput.max = String(Math.min(stock, 10));
          if (Number(qtyInput.value) > Number(qtyInput.max)) qtyInput.value = qtyInput.max;
        }

        if (stockLine) {
          stockLine.textContent = stock === 0 ? '' : stock < 5 ? stockLine.getAttribute('data-low') : stockLine.getAttribute('data-in');
          if (stock > 0 && stock < 5) {
            stockLine.textContent = (stockLine.getAttribute('data-low') || '').replace('{n}', stock);
          }
        }

        if (submit) submit.disabled = stock === 0;
      });
    });
  }

  /* ---------- checkout: live shipping and total ---------- */
  var checkoutForm = document.querySelector('[data-checkout-form]');
  var summary = document.querySelector('[data-summary]');
  var governorateSelect = document.querySelector('[data-governorate]');

  function money(piastres) {
    if (!summary) return '';
    var currency = summary.getAttribute('data-currency') || '';
    var lang = summary.getAttribute('data-lang') || 'ar';
    var amount = new Intl.NumberFormat(lang === 'ar' ? 'en-US' : 'en-GB', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(piastres / 100);
    // Arabic reads the number first with the currency at its far end, and the
    // isolate keeps that order inside a left-to-right sentence.
    return lang === 'ar' ? '\u2067' + currency + ' ' + amount + '\u2069' : currency + ' ' + amount;
  }

  function paintShipping(payload) {
    if (!summary) return;
    var shippingCell = summary.querySelector('[data-shipping-cell]');
    var totalCell = summary.querySelector('[data-total-cell]');
    var note = summary.querySelector('[data-shipping-note]');
    var codHint = document.querySelector('[data-cod-hint]');

    if (!payload || !payload.ok) {
      if (shippingCell) shippingCell.textContent = '—';
      if (totalCell) totalCell.textContent = money(Number(summary.getAttribute('data-subtotal')) || 0);
      return;
    }

    if (shippingCell) {
      shippingCell.textContent = payload.shippingPiastres === 0 ? (summary.getAttribute('data-free-label') || '0') : money(payload.shippingPiastres);
    }
    if (totalCell) totalCell.textContent = money(payload.totalPiastres);
    if (note) note.hidden = !payload.freeShipping;
    if (codHint) codHint.textContent = (codHint.getAttribute('data-template') || '').replace('{amount}', money(payload.totalPiastres));
  }

  if (checkoutForm && governorateSelect) {
    governorateSelect.addEventListener('change', function () {
      var id = governorateSelect.value;
      if (!id) return;
      fetch('/shipping-quote?governorate=' + encodeURIComponent(id), { headers: { Accept: 'application/json' } })
        .then(function (response) { return response.ok ? response.json() : null; })
        .then(paintShipping)
        .catch(function () { /* the server recomputes at submit anyway */ });
    });
  }

  /* ---------- checkout: show the transfer reference only for InstaPay ---------- */
  var instapayField = document.querySelector('[data-instapay-field]');
  if (checkoutForm && instapayField) {
    var syncPaymentFields = function () {
      var selected = checkoutForm.querySelector('input[name="paymentMethod"]:checked');
      instapayField.hidden = !selected || selected.value !== 'instapay';
    };
    checkoutForm.querySelectorAll('input[name="paymentMethod"]').forEach(function (radio) {
      radio.addEventListener('change', syncPaymentFields);
    });
    syncPaymentFields();
  }
  /* ---------- product photograph parallax ----------
     One slow transform on the photograph as it moves through the viewport.
     Skipped entirely when the reader asked for less motion. */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var plates = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));

  if (plates.length && !reduce.matches) {
    var ticking = false;

    var update = function () {
      ticking = false;
      plates.forEach(function (plate) {
        var rect = plate.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > window.innerHeight) return;
        var progress = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
        var offset = (progress - 0.5) * 36;
        var img = plate.querySelector('img');
        if (img) img.style.transform = 'translate3d(0,' + offset.toFixed(2) + 'px,0) scale(1.04)';
      });
    };

    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();

    if (reduce.addEventListener) {
      reduce.addEventListener('change', function (event) {
        if (event.matches) {
          plates.forEach(function (plate) {
            var img = plate.querySelector('img');
            if (img) img.style.transform = '';
          });
        }
      });
    }
  }
})();
