/* Voyages Agency — small scripts for the site. No libraries needed. */
(function () {
  // 1) Auto-scrolling image rows: duplicate each row so it loops seamlessly.
  document.querySelectorAll('.ticker__track').forEach(function (track) {
    Array.from(track.children).forEach(function (item) {
      var copy = item.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      var img = copy.querySelector('img');
      if (img) img.alt = '';
      track.appendChild(copy);
    });
  });

  // 2) Fade sections in as you scroll (same feel as the old site).
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-visible'); });
  }

  // 3) Inquiry form: sent to /api/inquiry, which checks it for spam on the server
  //    (spam trap, Turnstile, link filter) and then emails it to contact@ via FormSubmit.
  var form = document.getElementById('inquiry-form');
  if (form) {
    var status = form.querySelector('.form__status');
    var button = form.querySelector('button[type="submit"]');
    var captcha = form.querySelector('.cf-turnstile');
    // The check is invisible for most visitors; give it room only when it asks for a click.
    window.vaCaptchaShown = function () { if (captcha) captcha.classList.add('is-shown'); };
    window.vaCaptchaHidden = function () { if (captcha) captcha.classList.remove('is-shown'); };
    if (captcha && captcha.getAttribute('data-sitekey')) {
      var ts = document.createElement('script');
      ts.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
      ts.async = true; ts.defer = true;
      document.head.appendChild(ts);
    }
    var fail = function (msg) {
      status.textContent = msg || '';
      if (!msg) status.innerHTML = 'Sorry, something went wrong. Please email <a href="mailto:contact@voyagesagency.com" style="text-decoration:underline">contact@voyagesagency.com</a>.';
    };
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!form.checkValidity()) {
        status.textContent = 'Please fill in your name, a valid email, and your journey details.';
        return;
      }
      var tokenField = form.querySelector('[name="cf-turnstile-response"]');
      button.disabled = true;
      status.textContent = 'Sending…';
      fetch('/api/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          name: form.name.value,
          email: form.email.value,
          journey_details: form.journey_details.value,
          _honey: form._honey ? form._honey.value : '',
          turnstile_token: tokenField ? tokenField.value : ''
        })
      })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, body: j }; }); })
        .then(function (res) {
          if (!(res.ok && res.body.success)) { fail(res.body && res.body.message); return; }
          if (!res.body.endpoint) { form.reset(); status.textContent = 'Thank you. Your inquiry has been sent, and we will be in touch shortly.'; return; }
          return fetch(res.body.endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
              name: form.name.value,
              email: form.email.value,
              journey_details: form.journey_details.value,
              _subject: 'New website inquiry from ' + form.name.value,
              _replyto: form.email.value,
              _template: 'table',
              _captcha: 'false'
            })
          })
            .then(function (r) { return r.json(); })
            .then(function (j) {
              if (String(j.success) === 'true') {
                form.reset();
                status.textContent = 'Thank you. Your inquiry has been sent, and we will be in touch shortly.';
              } else { fail(''); }
            });
        })
        .catch(function () { fail(''); })
        .finally(function () {
          button.disabled = false;
          if (window.turnstile && captcha) { try { window.turnstile.reset(captcha); } catch (e) {} }
        });
    });
  }

  // 4) Keep the footer year current.
  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();
