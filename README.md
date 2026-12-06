# OTP Spam Panel

Single-target OTP sender via WhatsApp (Baileys). Banyak template bank, e-wallet, medsos, marketplace.

## Struktur

```
otp-spam/
├── package.json
├── server.js
├── public/index.html
├── data/history.json
├── sessions/          (otomatis)
├── .env.example
└── .gitignore
```

## Deploy via Termux → GitHub → Railway

### 1. Termux (HP)

```bash
pkg update -y
pkg install git nodejs -y
cd ~
# kalau folder sudah ada di storage, copy dulu
# atau clone setelah di-push
```

### 2. Push ke GitHub dari Termux

```bash
cd /path/ke/otp-spam
git init
git add .
git commit -m "otp spam panel"
# buat repo kosong di github.com dulu, lalu:
git remote add origin https://github.com/USERNAME/otp-spam.git
git branch -M main
git push -u origin main
```

Kalau minta login:
```bash
pkg install gh -y
gh auth login
# pilih github.com → HTTPS → login via browser / token
```

### 3. Railway

1. Buka https://railway.app → login GitHub
2. New Project → Deploy from GitHub repo
3. Pilih repo `otp-spam`
4. Railway otomatis detect Node
5. Settings → generate domain (atau custom)
6. Deploy

Tidak perlu env var khusus. PORT diisi Railway sendiri.

### 4. Pakai

1. Buka URL Railway
2. Status "Scan QR" → buka WhatsApp HP → Linked Devices → Scan QR
3. Setelah Connected:
   - isi **satu nomor** target
   - pilih template
   - set jumlah kirim + delay
   - Kirim OTP

### Catatan anti-ban

- delay 3000–4500 ms
- jangan 100+ kirim dalam 1 sesi pendek
- ganti nomor pengirim tiap beberapa hari
- logout + scan ulang kalau session mati

## Local test (Termux / PC)

```bash
cd otp-spam
npm install
npm start
# buka http://localhost:3000
```
