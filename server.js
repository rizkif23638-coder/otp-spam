// server.js
// OTP Spam Panel - single target focused, many templates
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const QRCode = require('qrcode');
const pino = require('pino');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const SESSION_DIR = path.join(__dirname, 'sessions');
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(SESSION_DIR)) fs.mkdirSync(SESSION_DIR, { recursive: true });
if (!fs.existsSync(HISTORY_FILE)) fs.writeFileSync(HISTORY_FILE, '[]');

let sock = null;
let qrCodeData = null;
let connectionStatus = 'disconnected';
let isSending = false;
let currentJob = null;

const logger = pino({ level: 'silent' });

// ---------- WhatsApp ----------
async function startWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false,
    logger,
    browser: ['OTP-Panel', 'Chrome', '120.0.0'],
    syncFullHistory: false,
    markOnlineOnConnect: false
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      qrCodeData = await QRCode.toDataURL(qr);
      connectionStatus = 'qr';
      console.log('[WA] QR ready');
    }

    if (connection === 'open') {
      connectionStatus = 'connected';
      qrCodeData = null;
      console.log('[WA] connected');
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      connectionStatus = 'disconnected';
      qrCodeData = null;
      console.log('[WA] closed', code);
      if (code !== DisconnectReason.loggedOut) {
        setTimeout(startWhatsApp, 3000);
      }
    }
  });
}

// ---------- helpers ----------
function loadHistory() {
  try {
    return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function saveHistory(list) {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(list, null, 2));
}

function randomOTP(len = 6) {
  let s = '';
  for (let i = 0; i < len; i++) s += Math.floor(Math.random() * 10);
  return s;
}

function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function normalizeNumber(n) {
  n = String(n).replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  if (!n.startsWith('62')) n = '62' + n;
  return n;
}

// ---------- many templates ----------
const templates = {
  default: (otp) => `Kode OTP kamu: *${otp}*\nJangan berikan ke siapapun.`,

  bank_bca: (otp) => `BCA: Kode verifikasi Anda ${otp}. Berlaku 5 menit. Jangan berikan kepada siapapun termasuk petugas Bank.`,
  bank_mandiri: (otp) => `Mandiri: Kode OTP ${otp}. Jangan bagikan kode ini kepada siapapun.`,
  bank_bni: (otp) => `BNI: Kode autentikasi ${otp}. Berlaku terbatas. Abaikan jika bukan permintaan Anda.`,
  bank_bri: (otp) => `BRI: Kode verifikasi ${otp}. Jangan berikan ke pihak manapun.`,
  bank_cimb: (otp) => `CIMB Niaga: Kode OTP ${otp}. Berlaku 3 menit.`,
  bank_permata: (otp) => `PermataBank: Kode verifikasi Anda adalah ${otp}.`,
  bank_danamon: (otp) => `Danamon: OTP ${otp}. Jangan bagikan.`,
  bank_btn: (otp) => `BTN: Kode OTP ${otp}. Berlaku 5 menit.`,
  bank_mega: (otp) => `Bank Mega: Kode autentikasi ${otp}.`,
  bank_ocbc: (otp) => `OCBC: Kode verifikasi ${otp}. Jangan berikan ke siapapun.`,

  gopay: (otp) => `GoPay: Kode OTP Anda ${otp}. Jangan berikan kepada siapapun.`,
  ovo: (otp) => `OVO: Kode verifikasi ${otp}. Berlaku 2 menit.`,
  dana: (otp) => `DANA: Kode OTP ${otp}. Jangan bagikan kode ini.`,
  shopeepay: (otp) => `ShopeePay: Kode verifikasi ${otp}. Abaikan jika bukan Anda.`,
  linkaja: (otp) => `LinkAja: Kode OTP ${otp}. Jangan berikan ke pihak lain.`,
  sakuku: (otp) => `Sakuku: Kode autentikasi ${otp}.`,
  isaku: (otp) => `i.saku: Kode OTP ${otp}.`,
  doku: (otp) => `DOKU: Kode verifikasi ${otp}.`,

  shopee: (otp) => `Shopee: Kode OTP ${otp}. Jangan bagikan ke siapapun.`,
  tokopedia: (otp) => `Tokopedia: Kode verifikasi ${otp}. Berlaku 5 menit.`,
  lazada: (otp) => `Lazada: Kode OTP ${otp}. Abaikan jika bukan permintaan Anda.`,
  bukalapak: (otp) => `Bukalapak: Kode autentikasi ${otp}.`,
  blibli: (otp) => `Blibli: Kode verifikasi ${otp}.`,
  tiktokshop: (otp) => `TikTok Shop: Kode OTP ${otp}. Jangan berikan ke orang lain.`,

  grab: (otp) => `Grab: Kode verifikasi ${otp}. Berlaku terbatas.`,
  gojek: (otp) => `Gojek: Kode OTP ${otp}. Jangan bagikan.`,
  maxim: (otp) => `Maxim: Kode autentikasi ${otp}.`,
  inDriver: (otp) => `inDriver: Kode OTP ${otp}.`,

  whatsapp: (otp) => `${otp} adalah kode verifikasi WhatsApp Anda.`,
  telegram: (otp) => `Kode konfirmasi Telegram: ${otp}. Jangan berikan ke siapapun.`,
  instagram: (otp) => `${otp} adalah kode konfirmasi Instagram Anda. Jangan bagikan.`,
  facebook: (otp) => `${otp} adalah kode konfirmasi Facebook Anda.`,
  twitter: (otp) => `Twitter/X: Kode verifikasi ${otp}.`,
  tiktok: (otp) => `TikTok: Kode verifikasi ${otp}. Jangan berikan ke siapapun.`,
  youtube: (otp) => `YouTube: Kode verifikasi ${otp}.`,
  discord: (otp) => `Discord: Kode verifikasi ${otp}.`,
  line: (otp) => `LINE: Kode verifikasi ${otp}.`,
  kakao: (otp) => `KakaoTalk: Kode verifikasi ${otp}.`,

  google: (otp) => `G-${otp} adalah kode verifikasi Google Anda.`,
  apple: (otp) => `Apple: Kode verifikasi ${otp}. Jangan bagikan.`,
  microsoft: (otp) => `Microsoft: Kode keamanan ${otp}.`,
  steam: (otp) => `Steam Guard: Kode ${otp}.`,
  netflix: (otp) => `Netflix: Kode masuk ${otp}.`,
  spotify: (otp) => `Spotify: Kode ${otp}.`,
  discord_login: (otp) => `Discord login code: ${otp}`,

  pln: (otp) => `PLN Mobile: Kode OTP ${otp}. Berlaku 5 menit.`,
  pdam: (otp) => `PDAM: Kode verifikasi ${otp}.`,
  bpjs: (otp) => `BPJS Kesehatan: Kode OTP ${otp}.`,
  pajak: (otp) => `DJP Online: Kode verifikasi ${otp}.`,
  dukcapil: (otp) => `Dukcapil: Kode OTP ${otp}.`,

  indihome: (otp) => `IndiHome: Kode verifikasi ${otp}.`,
  xl: (otp) => `XL: Kode OTP ${otp}. Jangan bagikan.`,
  telkomsel: (otp) => `Telkomsel: Kode verifikasi ${otp}.`,
  tri: (otp) => `3 (Tri): Kode OTP ${otp}.`,
  axis: (otp) => `AXIS: Kode verifikasi ${otp}.`,
  smartfren: (otp) => `Smartfren: Kode OTP ${otp}.`,

  custom: (otp, text) => (text || 'OTP: {otp}').replace(/\{otp\}/gi, otp)
};

// ---------- API ----------
app.get('/api/status', (req, res) => {
  res.json({
    status: connectionStatus,
    qr: qrCodeData,
    isSending,
    currentJob
  });
});

app.get('/api/templates', (req, res) => {
  const list = Object.keys(templates).filter(k => k !== 'custom');
  res.json(list);
});

app.get('/api/history', (req, res) => {
  res.json(loadHistory().reverse().slice(0, 300));
});

app.post('/api/send', async (req, res) => {
  if (connectionStatus !== 'connected') {
    return res.status(400).json({ error: 'WhatsApp belum connected. Scan QR dulu.' });
  }
  if (isSending) {
    return res.status(429).json({ error: 'Masih ada job berjalan.' });
  }

  const {
    number,           // single target
    count = 5,
    delayMs = 3000,
    template = 'default',
    customText = '',
    otpLength = 6
  } = req.body;

  if (!number || !String(number).trim()) {
    return res.status(400).json({ error: 'Nomor target kosong' });
  }

  const target = normalizeNumber(number);
  const total = Math.max(1, Math.min(parseInt(count) || 1, 100));
  const wait = Math.max(1500, parseInt(delayMs) || 3000);
  const len = Math.max(4, Math.min(parseInt(otpLength) || 6, 8));

  const jobId = uuidv4();
  currentJob = {
    id: jobId,
    number: target,
    total,
    sent: 0,
    failed: 0,
    startedAt: new Date().toISOString()
  };
  isSending = true;

  res.json({ ok: true, jobId, total, number: target });

  (async () => {
    const history = loadHistory();
    for (let i = 0; i < total; i++) {
      if (!isSending) break;

      const otp = randomOTP(len);
      let text;
      if (template === 'custom') {
        text = templates.custom(otp, customText);
      } else {
        const fn = templates[template] || templates.default;
        text = fn(otp);
      }

      try {
        await sock.sendMessage(target + '@s.whatsapp.net', { text });
        currentJob.sent++;
        history.push({
          id: uuidv4(),
          number: target,
          otp,
          template,
          status: 'sent',
          time: new Date().toISOString()
        });
        console.log(`[SEND] ${target} → ${otp} (${template})`);
      } catch (e) {
        currentJob.failed++;
        history.push({
          id: uuidv4(),
          number: target,
          otp,
          template,
          status: 'failed',
          error: e.message,
          time: new Date().toISOString()
        });
        console.log(`[FAIL] ${target}`, e.message);
      }
      saveHistory(history);
      await delay(wait + Math.floor(Math.random() * 900));
    }
    isSending = false;
    currentJob = null;
  })();
});

app.post('/api/stop', (req, res) => {
  isSending = false;
  res.json({ ok: true });
});

app.post('/api/logout', async (req, res) => {
  try {
    if (sock) await sock.logout();
  } catch {}
  try {
    fs.rmSync(SESSION_DIR, { recursive: true, force: true });
    fs.mkdirSync(SESSION_DIR, { recursive: true });
  } catch {}
  connectionStatus = 'disconnected';
  qrCodeData = null;
  setTimeout(startWhatsApp, 1000);
  res.json({ ok: true });
});

app.post('/api/clear-history', (req, res) => {
  saveHistory([]);
  res.json({ ok: true });
});

// ---------- start ----------
startWhatsApp().then(() => {
  app.listen(PORT, () => {
    console.log(`OTP Panel running on :${PORT}`);
  });
}).catch(err => {
  console.error('WA start error', err);
  app.listen(PORT, () => {
    console.log(`OTP Panel running on :${PORT} (WA pending)`);
  });
});
