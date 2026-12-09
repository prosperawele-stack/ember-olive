require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const app = express();
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---- storage: a JSON file (swap for SQLite/Postgres when you grow) ----
const DB = path.join(__dirname, 'data', 'reservations.json');
fs.mkdirSync(path.dirname(DB), { recursive: true });
const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return []; } };
const save = (list) => fs.writeFileSync(DB, JSON.stringify(list, null, 2));

// ---- config ----
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'change-me';
const TIMES = ['17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'];
const mailer = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: +(process.env.SMTP_PORT || 587),
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null;

// ---- notifications ----
async function sendEmail(r) {
  const text = `Hi ${r.name},\n\nYour table at Ember & Olive is confirmed:\n${r.date} at ${r.time}, party of ${r.size}.\n\nSee you soon!`;
  if (!mailer) return console.log(`[email not configured] would send to ${r.email}:\n${text}`);
  await mailer.sendMail({ from: process.env.MAIL_FROM, to: r.email, subject: 'Your table is confirmed', text });
}
async function sendSms(r) {
  const { TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM } = process.env;
  if (!TWILIO_SID || !r.phone) return;
  const body = new URLSearchParams({ To: r.phone, From: TWILIO_FROM, Body: `Ember & Olive: table confirmed for ${r.date} at ${r.time}.` });
  await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64') },
    body,
  });
}

// ---- helpers ----
const safeEqual = (a, b) => {
  const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
};
const admin = (req, res, next) =>
  safeEqual(req.get('x-admin-token') || '', ADMIN_TOKEN) ? next() : res.status(401).json({ error: 'Unauthorized' });

function validate(b) {
  const today = new Date().toISOString().slice(0, 10);
  const name = String(b.name || '').trim();
  const email = String(b.email || '').trim();
  const size = Number(b.size);
  if (!name || name.length > 60) return 'Enter your name (60 characters max).';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return 'Enter a valid email address.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date) || b.date < today) return 'Pick a date that is today or later.';
  if (!TIMES.includes(b.time)) return 'Pick one of the listed times.';
  if (!Number.isInteger(size) || size < 1 || size > 10) return 'Party size must be 1 to 10.';
  return null;
}

// ---- guest API ----
app.post('/api/reservations', (req, res) => {
  const error = validate(req.body);
  if (error) return res.status(400).json({ error });
  const b = req.body;
  const r = {
    id: crypto.randomUUID(),
    code: crypto.randomBytes(8).toString('hex'), // lets the guest check status without logging in
    name: b.name.trim(), email: b.email.trim(), phone: String(b.phone || '').trim().slice(0, 30),
    date: b.date, time: b.time, size: Number(b.size), note: String(b.note || '').trim().slice(0, 200),
    status: 'pending', createdAt: new Date().toISOString(),
  };
  const list = load();
  list.push(r);
  save(list);
  res.status(201).json({ id: r.id, code: r.code });
});

app.get('/api/reservations/:id', (req, res) => {
  const r = load().find((x) => x.id === req.params.id);
  if (!r || !safeEqual(req.query.code || '', r.code)) return res.status(404).json({ error: 'Not found' });
  res.json({ name: r.name, date: r.date, time: r.time, size: r.size, status: r.status });
});

// ---- admin API ----
app.get('/api/admin/reservations', admin, (req, res) => {
  res.json(load().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)));
});

app.post('/api/admin/reservations/:id/confirm', admin, async (req, res) => {
  const list = load();
  const r = list.find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ error: 'Not found' });
  r.status = 'confirmed';
  save(list);
  const results = await Promise.allSettled([sendEmail(r), sendSms(r)]);
  const failed = results.filter((x) => x.status === 'rejected').map((x) => String(x.reason));
  res.json({ ok: true, notifyErrors: failed });
});

app.delete('/api/admin/reservations/:id', admin, (req, res) => {
  save(load().filter((x) => x.id !== req.params.id));
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Ember & Olive running on http://localhost:${PORT}`);
  if (ADMIN_TOKEN === 'change-me') console.warn('WARNING: set ADMIN_TOKEN in .env before deploying.');
});
