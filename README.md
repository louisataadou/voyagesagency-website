# Voyages Agency website

The code and images for **voyagesagency.com**. It is a plain website (HTML, CSS and a little JavaScript),
so there is nothing to install and no monthly builder fee. Cloudflare Pages publishes it automatically
every time this repository changes.

## What's where

| File / folder | What it is |
|---|---|
| `index.html` | All the words on the page. Open it and search for the sentence you want to change. |
| `assets/css/styles.css` | Colors, fonts and layout. Brand colors are at the very top (`:root`). |
| `assets/js/main.js` | The scrolling photo rows, the fade-in effect, and the inquiry form. |
| `assets/img/` | All photos. `destinations/` holds the region photos, `partners/` the hotel logos. |
| `assets/fonts/` | Bodoni Moda and Inter (both free, open-license fonts). |
| `favicon.svg` | The small icon shown in browser tabs. |

## Common edits (all doable on github.com, no software needed)

1. Open the file on github.com and click the pencil icon (**Edit this file**).
2. Make the change, then click **Commit changes**.
3. Cloudflare Pages republishes the site within about a minute.

- **Change text:** edit `index.html`.
- **Swap a photo:** upload the new photo into the same folder with the *same file name* (Add file > Upload files), or upload it with a new name and update the `src="..."` in `index.html`.
- **Change where inquiries are emailed:** in `index.html`, find `data-email="contact@voyagesagency.com"` and change the address.

## Inquiry form

The "Send Inquiry" form uses [FormSubmit](https://formsubmit.co) (free, no account). The very first
time someone submits the form, FormSubmit emails contact@voyagesagency.com an **activation link**.
Click it once and every later inquiry arrives by email.

## Preview on your computer

Double-click `index.html` to open it in your browser. (The form only sends once the site is online.)

## Inquiry form security
The form posts to `/api/inquiry` (`functions/api/inquiry.js`), which drops bot submissions (hidden spam-trap field),
verifies Cloudflare Turnstile (secret in the Pages env var `TURNSTILE_SECRET_KEY`), rejects messages containing links,
then hands back the FormSubmit endpoint; the browser sends the inquiry to FormSubmit (it throttles Cloudflare server IPs), which emails contact@voyagesagency.com.
The Turnstile site key is in `index.html` (`data-sitekey`). Changing env vars needs a new deploy to take effect.
Current sender (Dec 2026): Google Apps Script web app in the contact@ Google account (`google-apps-script/inquiry-mailer.gs`),
URL + `?key=` stored in the Pages secret `APPS_SCRIPT_URL`. The script only ever mails contact@ and rejects requests without the key.
