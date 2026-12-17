/* Progressive enhancement only. Every page works with this file blocked:
   quantities can be typed, variants chosen by the radio group, and the order
   still posts. The script just makes it nicer. */
(function () {
  'use strict';

  /* ---------- the bar's own height, published for anything that hangs off it ---------- */
  var bar = document.querySelector('.nav');
  if (bar) {
    var publishBarHeight = function () {
      document.documentElement.style.setProperty('--nav-h', Math.round(bar.getBoundingClientRect().height) + 'px');
    };
    publishBarHeight();
    window.addEventListener('resize', publishBarHeight);
  }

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
      if (totalCell) {
        var bare = Number(summary.getAttribute('data-subtotal')) || 0;
        var off = Number(summary.getAttribute('data-discount')) || 0;
        totalCell.textContent = money(bare - off);
      }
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

  /* ---------- the close-up on a product page ---------- */
  var focusTrigger = document.querySelector('[data-focus-open]');
  var veil = document.querySelector('.veil');
  var focusImage = document.querySelector('[data-focus-image]');
  var focusPanel = document.querySelector('[data-focus-panel]');

  if (focusTrigger && veil && focusImage && focusPanel) {
    var lastFocus = null;
    var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var settle = function (fn) { if (reduced.matches) fn(); else window.setTimeout(fn, 220); };

    // The product is centred in the part of the screen the panel leaves free,
    // so it never sits behind the panel and never jumps between breakpoints.
    function place() {
      var source = focusTrigger.querySelector('img');
      if (!source) return;
      var box = source.getBoundingClientRect();
      if (!box.width || !box.height) return;

      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var wide = vw > 820;
      var rtl = getComputedStyle(document.documentElement).direction === 'rtl';
      var panelBox = focusPanel.getBoundingClientRect();

      var freeStart = wide ? (rtl ? 0 : panelBox.right) : 0;
      var freeEnd = wide ? (rtl ? panelBox.left : vw) : vw;
      var freeWidth = Math.max(freeEnd - freeStart, vw * 0.3);
      var centreX = freeStart + freeWidth / 2;
      var centreY = wide ? vh / 2 : vh * 0.34;
      var scale = Math.min((freeWidth * 0.8) / box.width, ((wide ? vh * 0.74 : vh * 0.46)) / box.height);
      var width = box.width * scale;
      var height = box.height * scale;

      focusImage.style.width = width + 'px';
      focusImage.style.height = height + 'px';
      focusImage.style.left = centreX - width / 2 + 'px';
      focusImage.style.top = centreY - height / 2 + 'px';
    }

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;

      var items = Array.prototype.filter.call(
        focusPanel.querySelectorAll(FOCUSABLE),
        function (el) { return el.offsetParent !== null; }
      );
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    function open() {
      var source = focusTrigger.querySelector('img');
      lastFocus = document.activeElement;
      // The cut-out floats on the blurred field; a plain photograph keeps its
      // own background, so it gets no shadow.
      var cut = focusTrigger.getAttribute('data-focus-cut') === 'true';
      focusImage.src = focusTrigger.getAttribute('data-focus-src') || (source ? source.currentSrc || source.src : '');
      focusImage.alt = source ? source.alt : '';
      focusImage.setAttribute('data-cut', cut ? 'true' : 'false');

      veil.hidden = false;
      focusImage.hidden = false;
      focusPanel.hidden = false;
      document.documentElement.classList.add('focus-open');
      place();
      // The field and the panel come up at once; the product fades in when its
      // file is decoded, so a slow connection never shows an empty close-up.
      var reveal = function () { focusImage.setAttribute('data-open', 'true'); };
      if (focusImage.complete && focusImage.naturalWidth) {
        reveal();
      } else {
        focusImage.addEventListener('load', reveal, { once: true });
        focusImage.addEventListener('error', reveal, { once: true });
      }
      window.requestAnimationFrame(function () {
        veil.setAttribute('data-open', 'true');
        focusPanel.setAttribute('data-open', 'true');
      });
      focusPanel.focus();
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', place);
    }

    function close() {
      veil.removeAttribute('data-open');
      focusImage.removeAttribute('data-open');
      focusPanel.removeAttribute('data-open');
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', place);
      document.documentElement.classList.remove('focus-open');
      settle(function () {
        veil.hidden = true;
        focusImage.hidden = true;
        focusPanel.hidden = true;
        focusImage.removeAttribute('src');
      });
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    focusTrigger.addEventListener('click', function (event) {
      event.preventDefault();
      open();
    });
    veil.addEventListener('click', close);
    focusPanel.querySelectorAll('[data-focus-close]').forEach(function (button) {
      button.addEventListener('click', close);
    });

    // The panel's chips are the same choice as the form's radios, so the price
    // and the stock line stay in one place.
    focusPanel.querySelectorAll('[data-focus-variant]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var id = chip.getAttribute('data-focus-variant');
        var radio = document.querySelector('#pdp-buy input[name="variantId"][value="' + id + '"]');
        if (!radio) return;
        radio.checked = true;
        radio.dispatchEvent(new Event('change', { bubbles: true }));
        focusPanel.querySelectorAll('[data-focus-variant]').forEach(function (other) {
          other.setAttribute('aria-pressed', other === chip ? 'true' : 'false');
        });
        var price = focusPanel.querySelector('[data-focus-price]');
        if (price) price.textContent = radio.getAttribute('data-price-label') || '';
      });
    });
  }


  /* ---------- the identity screen's field of dots ---------- */
  var dotField = document.querySelector('[data-hero-dots]');
  if (dotField) {
    /* A fixed seed, so the field is the same on every load: it reads as the
       shop's own pattern rather than a different sprinkle each visit. */
    var seed = 20261217;
    var next = function () {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };

    /* Phones get half the field: the same look for half the compositing. */
    var count = window.matchMedia('(max-width: 760px)').matches ? 120 : 190;
    var dots = document.createDocumentFragment();

    for (var d = 0; d < count; d += 1) {
      var dot = document.createElement('i');
      var roll = next();
      var size = roll < 0.45 ? 1.5 : roll < 0.8 ? 2 : 3;

      dot.style.left = (next() * 98 + 1).toFixed(2) + '%';
      dot.style.top = (next() * 96 + 2).toFixed(2) + '%';
      dot.style.width = size + 'px';
      dot.style.height = size + 'px';
      dot.style.opacity = (0.45 + next() * 0.55).toFixed(2);
      dot.style.setProperty('--dx', Math.round(next() * 52 - 26) + 'px');
      dot.style.setProperty('--dy', Math.round(next() * 68 - 34) + 'px');
      dot.style.animationDuration = (7 + next() * 10).toFixed(1) + 's';
      dot.style.animationDelay = '-' + (next() * 10).toFixed(1) + 's';
      dots.appendChild(dot);
    }

    dotField.appendChild(dots);
  }

  /* ---------- the identity screen opens, and the shop arrives behind it ---------- */
  var shop = document.getElementById('shop');
  var opener = document.querySelector('[data-open-shop]');
  if (shop && opener) {
    var stage = document.documentElement;
    var opened = false;

    var openShop = function (scroll) {
      if (!opened) {
        opened = true;
        stage.setAttribute('data-stage', 'open');
      }
      if (scroll) {
        var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        shop.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
      }
    };

    opener.addEventListener('click', function (event) {
      /* The link still points at #shop, so with this script blocked the jump
         happens by itself. With it, the shop is revealed first. */
      event.preventDefault();
      openShop(true);
    });

    /* A scroll is the same request as the button: the first one reveals. */
    var onScroll = function () {
      if (opened) return;
      if (window.scrollY > 24) {
        openShop(false);
        window.removeEventListener('scroll', onScroll);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- confirmations: the toast says its piece and goes ---------- */
  var toastStack = document.querySelector('[data-toasts]');
  if (toastStack) {
    var prefersStill = window.matchMedia('(prefers-reduced-motion: reduce)');

    var removeToast = function (toast) {
      if (toast.getAttribute('data-leaving') === 'true') return;
      toast.setAttribute('data-leaving', 'true');
      var drop = function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      };
      if (prefersStill.matches) {
        drop();
        return;
      }
      toast.addEventListener('transitionend', drop, { once: true });
      window.setTimeout(drop, 600);
    };

    toastStack.querySelectorAll('[data-toast]').forEach(function (toast) {
      var close = toast.querySelector('[data-toast-close]');
      if (close) {
        close.addEventListener('click', function () {
          removeToast(toast);
        });
      }

      /* An error waits for the shopper; a confirmation does not. */
      if (toast.getAttribute('data-sticky') === 'true') return;

      var remaining = Number(toast.getAttribute('data-hold')) || 2400;
      var started = Date.now();
      var timer = window.setTimeout(function () {
        removeToast(toast);
      }, remaining);

      /* Hovering or tabbing to it holds it still rather than racing the clock. */
      toast.addEventListener('mouseenter', function () {
        window.clearTimeout(timer);
        remaining = Math.max(600, remaining - (Date.now() - started));
      });
      toast.addEventListener('focusin', function () {
        window.clearTimeout(timer);
        remaining = Math.max(600, remaining - (Date.now() - started));
      });
      toast.addEventListener('mouseleave', function () {
        started = Date.now();
        timer = window.setTimeout(function () {
          removeToast(toast);
        }, remaining);
      });
    });
  }
})();
