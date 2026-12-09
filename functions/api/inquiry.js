/*
 * Voyages Agency: inquiry form handler (Cloudflare Pages Function, served at /api/inquiry).
 *
 * The browser sends the form here instead of straight to the email service, so every
 * inquiry is checked on the server before it reaches the inbox:
 *   1. Hidden spam-trap field must be empty (bots fill it in).
 *   2. Cloudflare Turnstile "are you human?" check, once TURNSTILE_SECRET_KEY is set.
 *   3. No links in the name or message (scams almost always include one).
 *   4. Basic sanity checks: valid email, sensible lengths.
 * Clean inquiries get the FormSubmit endpoint back; the browser then sends them to FormSubmit,
 * which emails them to contact@voyagesagency.com.
 *
 * Settings (Cloudflare dashboard > Workers & Pages > voyagesagency-website > Settings > Variables and Secrets):
 *   TURNSTILE_SECRET_KEY  (secret)  Turnstile secret key. When it is missing, the Turnstile step is skipped.
 *   APPS_SCRIPT_URL       (secret)  Google Apps Script web app URL (sends from her Google account). Preferred.
 *   RESEND_API_KEY        (secret)  Resend API key. When set, the email is sent from the server (recommended).
 *   INQUIRY_TO / RESEND_FROM (optional) recipient and sender for Resend.
 *   FORMSUBMIT_ENDPOINT   (optional) e.g. https://formsubmit.co/ajax/<your random FormSubmit alias>
 */

const DEFAULT_ENDPOINT = 'https://formsubmit.co/ajax/contact@voyagesagency.com';

// Anything that looks like a web address: http(s)://, www., or name.tld/...
const LINK_RE = /(https?:\/\/|hxxps?:\/\/|www\.|\b[a-z0-9-]{2,}\.(com|net|org|info|biz|io|co|me|ly|gl|to|cc|tk|ml|ga|cf|gq|xyz|top|site|online|link|click|app|dev|page|shop|store|live|ru|cn|su|zip|mov|icu|cyou|buzz|rest|sbs|lol|pw|ws|vip)\b(\/|\s|$))|\[url|<a\s/i;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/g;

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}

export async function onRequestPost({ request, env }) {
  let data;
  try {
    data = await request.json();
  } catch (e) {
    return json({ success: false, message: 'Invalid request.' }, 400);
  }

  const name = String(data.name || '').trim();
  const email = String(data.email || '').trim();
  const details = String(data.journey_details || '').trim();

  // 1. Spam trap: pretend it worked so the bot moves on.
  if (data._honey) return json({ success: true });

  // 4. Sanity checks.
  if (!name || !details || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return json({ success: false, message: 'Please fill in your name, a valid email, and your journey details.' }, 400);
  }
  if (name.length > 120 || email.length > 200 || details.length > 5000) {
    return json({ success: false, message: 'Your message is too long. Please shorten it or email us directly.' }, 400);
  }

  // 2. Turnstile.
  if (env.TURNSTILE_SECRET_KEY) {
    const token = String(data.turnstile_token || '');
    if (!token) return json({ success: false, message: 'Please wait a moment for the security check, then send again.' }, 400);
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET_KEY);
    form.append('response', token);
    const ip = request.headers.get('CF-Connecting-IP');
    if (ip) form.append('remoteip', ip);
    let outcome = { success: false };
    try {
      const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
      outcome = await r.json();
    } catch (e) { /* treated as failed */ }
    if (!outcome.success) {
      return json({ success: false, message: 'The security check did not pass. Please refresh the page and try again.' }, 403);
    }
  }

  // 3. Links (an email address written in the message is fine).
  if (LINK_RE.test(name) || LINK_RE.test(details.replace(EMAIL_RE, ' '))) {
    return json({ success: false, message: 'For your security, messages with links can’t be sent. Please remove any links and try again.' }, 400);
  }

  // Passed every check. Option A: send through Louisa's own Google account (Apps Script web app,
  // see google-apps-script/inquiry-mailer.gs). Needs APPS_SCRIPT_URL (secret) in the Pages settings.
  if (env.APPS_SCRIPT_URL) {
    try {
      const r = await fetch(env.APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, email: email, journey_details: details }),
        redirect: 'follow'
      });
      const body = await r.json().catch(() => ({}));
      if (r.ok && body.success) return json({ success: true });
      return json({ success: false, message: 'Sending failed.' }, 502);
    } catch (e) {
      return json({ success: false, message: 'Sending failed.' }, 502);
    }
  }

  // Option B: send the email from here with Resend, so nothing can skip
  // these checks. Needs RESEND_API_KEY (secret) in the Pages settings.
  if (env.RESEND_API_KEY) {
    const esc = (t) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.RESEND_FROM || 'Voyages Agency Website <onboarding@resend.dev>',
          to: [env.INQUIRY_TO || 'contact@voyagesagency.com'],
          reply_to: email,
          subject: 'New website inquiry from ' + name,
          text: 'Name: ' + name + '\nEmail: ' + email + '\n\nJourney details:\n' + details,
          html: '<p><b>Name:</b> ' + esc(name) + '<br><b>Email:</b> ' + esc(email) + '</p><p><b>Journey details:</b><br>' + esc(details).replace(/\n/g, '<br>') + '</p>'
        })
      });
      if (r.ok) return json({ success: true });
      return json({ success: false, message: 'Sending failed.' }, 502);
    } catch (e) {
      return json({ success: false, message: 'Sending failed.' }, 502);
    }
  }

  // Fallback (no Resend key yet). The visitor's browser sends the email through FormSubmit itself
  // (FormSubmit throttles requests coming from Cloudflare's shared servers). The endpoint is
  // only handed out after the checks pass; set FORMSUBMIT_ENDPOINT to FormSubmit's private
  // alias (from its activation email) so the inbox address isn't the endpoint.
  return json({ success: true, endpoint: env.FORMSUBMIT_ENDPOINT || DEFAULT_ENDPOINT });
}

export function onRequest() {
  return json({ success: false, message: 'Method not allowed.' }, 405);
}
