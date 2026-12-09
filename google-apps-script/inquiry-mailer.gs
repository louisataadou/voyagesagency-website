// Voyages Agency: website inquiry mailer.
// Paste this into a new project at script.google.com (signed in to the Google account that owns
// contact@voyagesagency.com), then Deploy > New deployment > Web app,
// Execute as: Me, Who has access: Anyone. Put the web app URL plus ?key=<KEY> in Cloudflare as the secret APPS_SCRIPT_URL.
// The website checks every inquiry for spam before it calls this.

var TO = 'contact@voyagesagency.com';   // fixed recipient; never taken from the request
var KEY = 'REPLACE_WITH_YOUR_KEY';         // shared secret; must match ?key= on APPS_SCRIPT_URL in Cloudflare

function doPost(e) {
  var out = { success: false };
  if (!e || !e.parameter || e.parameter.key !== KEY) {
    return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
  }
  try {
    var d = JSON.parse(e.postData.contents);
    var name = String(d.name || '').slice(0, 120);
    var email = String(d.email || '').slice(0, 200);
    var details = String(d.journey_details || '').slice(0, 5000);
    if (name && email && details) {
      MailApp.sendEmail({
        to: TO,
        replyTo: email,
        name: 'Voyages Agency Website',
        subject: 'New website inquiry from ' + name,
        body: 'Name: ' + name + '\nEmail: ' + email + '\n\nJourney details:\n' + details
      });
      out.success = true;
    }
  } catch (err) {
    out.error = String(err);
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// Run this once from the editor (select it, click Run) to grant permission to send email.
function testSend() {
  MailApp.sendEmail(TO, 'Website mailer test', 'If you can read this, the website inquiry mailer works.');
}
