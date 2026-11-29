# Eventology Website (`eventology-web`)

Next.js 15 marketing website and web portal for **Eventology**, including the hosted Flutter Web Studio bundle under `public/studio/`.

## Tech Stack

- **Framework:** Next.js 15 (`next ^15.1.6`), React 19, TypeScript 5
- **Styling:** Tailwind CSS 3.4, `lucide-react`, `clsx`, `tailwind-merge`
- **Embedded Web App:** Flutter Web Studio served from `public/studio/`

## Project Structure

```text
Eventology-Website/
├── public/
│   ├── icon.svg
│   ├── logo.png
│   └── studio/              # Compiled Flutter Web Studio bundle
├── src/
│   ├── app/
│   │   ├── page.tsx         # Landing page (/)
│   │   ├── app/             # Studio / Mobile app portal (/app)
│   │   ├── browse/          # Catalog & detail views (/browse, /browse/[id])
│   │   ├── venues/          # Venues overview (/venues)
│   │   ├── vendors/         # Vendors overview (/vendors)
│   │   ├── escrow/          # Milestone escrow (/escrow)
│   │   ├── technology/      # Engineering & architecture (/technology)
│   │   ├── contact/         # Contact page (/contact)
│   │   ├── privacy/         # Privacy policy (/privacy)
│   │   └── terms/           # Terms of service (/terms)
│   ├── components/          # Navbar, Footer, CallbackModal, DemoPlannerChat, etc.
│   ├── data/catalog.ts      # Catalog data
│   └── hooks/               # Custom React hooks
├── next.config.ts
├── tailwind.config.ts
└── tsconfig.json
```

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Production Build

```bash
npm run build
npm run start
```

## Environment Variables

Create `.env.local` (never commit `.env*` files):

- `NEXT_PUBLIC_APP_URL` — Optional override for the Eventology Studio / app entry URL.

## Deployment (Vercel)

- Deployed on Vercel. Ensure `.vercel/` and `.env*.local` remain gitignored.
- When hosting the Flutter Web SPA under `/studio/`, ensure `vercel.json` includes SPA rewrites for `/studio/(.*)` -> `/studio/index.html` and appropriate security/cache headers.
