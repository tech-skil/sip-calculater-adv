# SIPwise — SIP Calculator v2

A professional financial calculator supporting **SIP**, **Lumpsum**, and **Fixed Deposit** calculations. Built with Python (FastAPI), vanilla HTML/CSS/JS, and Turso (cloud SQLite). Deployable on Vercel for free.

## Features

- 📈 **SIP Calculator** — Corrected annuity-due formula (matching Groww/ET Money)
- 💰 **Lumpsum Calculator** — One-time investment compound growth
- 🏦 **FD Calculator** — Cumulative & monthly payout modes
- 👤 **User Login** — Register/login with history saved to SQLite
- 👥 **Guest Mode** — Full access to all calculators, no login required
- 📊 **Visual Charts** — Two-colour donut chart (invested vs returns)
- 📄 **PDF Export** — Download breakdown table as PDF
- 📱 **Responsive** — Works on mobile and desktop

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla HTML, CSS, JavaScript |
| Backend | Python 3.11 + FastAPI |
| Database | Turso (cloud SQLite via libsql) |
| Auth | PyJWT + bcrypt (httpOnly cookie) |
| Hosting | Vercel (free tier) |

---

## Local Development

### Prerequisites
- Python 3.11+
- pip

### Setup

```bash
# 1. Clone the repository
git clone https://github.com/your-username/sip-calculator.git
cd sip-calculator

# 2. Create virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # Mac/Linux

# 3. Install dependencies
pip install -r requirements.txt

# 4. Copy and configure environment variables
copy .env.example .env.local
# Edit .env.local with your Turso credentials

# 5. Run the development server
uvicorn api.index:app --reload --port 8000
```

Open `http://localhost:8000` in your browser.

> **Note**: Without Turso credentials, the app falls back to a local `sip_calculator.db` file for development. Auth features work but data is stored locally only.

---

## Deployment to Vercel (Free)

### Step 1: Set up Turso (free database)
1. Sign up at [turso.tech](https://turso.tech) — free tier, no credit card
2. Create a new database: `turso db create sip-calculator`
3. Get your URL: `turso db show sip-calculator --url`
4. Get your token: `turso db tokens create sip-calculator`

### Step 2: Deploy to Vercel
1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) → New Project → Import from GitHub
3. Add environment variables in Vercel dashboard:
   - `TURSO_DATABASE_URL` = your Turso URL (e.g., `libsql://sip-calculator-xxx.turso.io`)
   - `TURSO_AUTH_TOKEN` = your Turso auth token
   - `JWT_SECRET` = a random 32-char secret (`python -c "import secrets; print(secrets.token_hex(32))"`)
4. Click Deploy

That's it! Your app is live at `https://your-project.vercel.app`

---

## Alternative: GitHub Pages (frontend) + Render (backend)

If you prefer GitHub Pages for the frontend:

1. **Backend on Render (free)**:
   - Create account at [render.com](https://render.com)
   - New Web Service → Connect GitHub repo
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn api.index:app --host 0.0.0.0 --port $PORT`
   - Add same environment variables
   - ⚠️ Free tier sleeps after 15min inactivity (~30s cold start)

2. **Frontend on GitHub Pages**:
   - Enable GitHub Pages on your repo (Settings → Pages)
   - Update `API_BASE_URL` in `public/js/config.js` to your Render URL

---

## Project Structure

```
sip-calculator/
├── api/
│   └── index.py          ← FastAPI app (all routes)
├── lib/
│   ├── db.py             ← Turso database client
│   └── auth_utils.py     ← JWT helpers
├── public/
│   ├── index.html        ← Login/Guest landing page
│   ├── register.html     ← Registration page
│   ├── calculator.html   ← Main calculator (3 tabs)
│   ├── css/
│   │   └── main.css      ← Complete design system
│   └── js/
│       ├── config.js     ← API URLs, constants
│       ├── utils.js      ← Formatting, validation helpers
│       ├── auth.js       ← Auth API calls
│       ├── charts.js     ← Two-colour donut chart
│       ├── sip.js        ← SIP calculator
│       ├── lumpsum.js    ← Lumpsum calculator
│       ├── fd.js         ← FD calculator
│       └── calculator.js ← Tab switching, master controller
├── vercel.json           ← Vercel routing config
├── requirements.txt      ← Python dependencies
├── .env.example          ← Environment variable template
└── README.md
```

---

## API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | No | Register new user |
| POST | `/api/auth/login` | No | Login, receive JWT cookie |
| POST | `/api/auth/logout` | Yes | Clear session |
| GET | `/api/user/me` | Yes | Get current user info |
| POST | `/api/calculations/save` | Yes | Save calculation to history |
| GET | `/api/user/history` | Yes | Get last 10 calculations |

---

## Formulas Used

### SIP (Annuity Due — Groww/ET Money standard)
```
FV = P × [(1+r)^n − 1] / r × (1+r)
where r = annual_rate / 12 / 100, n = months
```

### Lumpsum
```
FV = P × (1 + r)^n
where r = annual_rate / 12 / 100, n = months
```

### FD — Cumulative (Quarterly compounding default)
```
A = P × (1 + r/n)^(n×t)
where n = 4 (quarterly), t = tenure in years
```

### FD — Monthly Payout
```
Monthly interest = P × annual_rate / 12 / 100
(Principal returned at maturity)
```

---

## License

MIT — free to use and modify.
