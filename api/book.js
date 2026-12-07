// Vercel serverless function: POST /api/book
// E-mail visszaigazolás (Nodemailer, Gmail) + opcionális SMS (Twilio REST API)
// Szükséges környezeti változók (Vercel → Settings → Environment Variables):
//   GMAIL_USER       – küldő Gmail cím
//   GMAIL_APP_PASS   – Gmail alkalmazásjelszó (nem a sima jelszó!)
//   NOTIFY_EMAIL     – ide megy az értesítés az új foglalásról (alapból GMAIL_USER)
// Opcionális SMS:
//   TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM

const nodemailer = require('nodemailer');

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TREATMENTS = ['Mora állapotfelmérés', 'Mora kezelés'];

async function sendSms(to, body) {
  const { TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM } = process.env;
  if (!TWILIO_SID || !TWILIO_TOKEN || !TWILIO_FROM) return false;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({ To: to, From: TWILIO_FROM, Body: body })
  });
  return res.ok;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Csak POST kérés engedélyezett.' });
  }

  const { name, email, phone, date, time, treatment } = req.body || {};

  if (!name || !email || !phone || !date || !time || !treatment)
    return res.status(400).json({ error: 'Hiányzó adatok.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || !TREATMENTS.includes(treatment))
    return res.status(400).json({ error: 'Érvénytelen adatok.' });
  if (String(name).length > 100 || String(phone).length > 30)
    return res.status(400).json({ error: 'Túl hosszú adat.' });

  const { GMAIL_USER, GMAIL_APP_PASS } = process.env;
  if (!GMAIL_USER || !GMAIL_APP_PASS) {
    console.error('GMAIL_USER / GMAIL_APP_PASS nincs beállítva');
    return res.status(503).json({ error: 'Az e-mail küldés nincs beállítva.' });
  }
  const notify = process.env.NOTIFY_EMAIL || GMAIL_USER;

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASS }
  });

  const details = `
    <table style="font-family:Arial,sans-serif;font-size:15px;border-collapse:collapse">
      <tr><td style="padding:4px 12px 4px 0;color:#777">Kezelés</td><td><b>${esc(treatment)}</b></td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#777">Dátum</td><td><b>${esc(date)}</b></td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#777">Időpont</td><td><b>${esc(time)}</b></td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#777">Név</td><td>${esc(name)}</td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#777">Telefon</td><td>${esc(phone)}</td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#777">E-mail</td><td>${esc(email)}</td></tr>
    </table>`;

  try {
    // Visszaigazolás a páciensnek
    await transporter.sendMail({
      from: `"Mora Magic KFT." <${GMAIL_USER}>`,
      to: email,
      replyTo: notify,
      subject: `Időpontfoglalás visszaigazolása – ${date} ${time}`,
      html: `<div style="font-family:Arial,sans-serif;color:#333">
        <h2 style="color:#a5c422">Köszönjük foglalását!</h2>
        <p>Kedves ${esc(name)}!</p>
        <p>Foglalását rögzítettük az alábbi időpontra:</p>${details}
        <p>Cím: 5624 Doboz, Kölcsey utca 14/A</p>
        <p>Ha nem tud eljönni, kérjük, jelezze válaszlevélben vagy telefonon.</p>
        <p>Üdvözlettel:<br>dr. Mocsonoky Zsuzsa<br>Mora Magic KFT.</p></div>`
    });

    // Értesítés a rendelőnek
    await transporter.sendMail({
      from: `"Mora weboldal" <${GMAIL_USER}>`,
      to: notify,
      replyTo: email,
      subject: `Új foglalás: ${date} ${time} – ${name}`,
      html: `<div style="font-family:Arial,sans-serif"><h3>Új online foglalás érkezett</h3>${details}</div>`
    });
  } catch (err) {
    console.error('E-mail hiba:', err);
    return res.status(502).json({ error: 'Az e-mail küldése nem sikerült.' });
  }

  let sms = false;
  try {
    sms = await sendSms(phone, `Mora Magic KFT.: foglalása megerősítve ${date} ${time} (${treatment}). 5624 Doboz, Kölcsey u. 14/A`);
  } catch (err) {
    console.error('SMS hiba:', err);
  }

  return res.status(200).json({ status: 'ok', sms });
};
