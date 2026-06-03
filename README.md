# GlucoGuard Frontend
Glicemia monitor dashboard for Dexcom G7 CGM data.

## Stack
- Next.js 15 (App Router)
- Tailwind CSS
- Deploy: Vercel → dexcom.gutnikcrm.com

## API
- Backend: companion container at 
- Auth status, readings, stats, dashboard, events, meals, patterns, alerts

## Getting Started
```bash
npm install
npm run dev
```

## API Proxy
In development, API calls to `/api/glucacon/*` are proxied to the companion container.

