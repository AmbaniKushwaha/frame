# Frame React Frontend (`client`)

React + Vite + Tailwind CSS client for Frame. Communicates with the separately deployed Express backend (`../frame`) via Axios with `withCredentials: true`, session-bound CSRF tokens (`X-CSRF-Token`), and Socket.IO.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Set `VITE_API_BASE_URL=http://localhost:5000` (pointing to your local Express backend).
3. Start the backend in `../frame` (`npm run dev`), then start Vite:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` directly in your browser (note: embedded preview iframes that inject `Content-Security-Policy: script-src 'none'` block client-side JS and Vite HMR).

## Production Build & Separate Frontend Hosting (Vercel / Netlify / Render Static Site)

- **Build command:** `npm install && npm run build`
- **Output directory:** `dist`
- **SPA routing:** Configure a rewrite/fallback so all non-file routes resolve to `/index.html` (for example `/posts/:id`, `/users/:username`, `/reset-password/:token`).
- **Required environment variable on the frontend host:**
  - `VITE_API_BASE_URL` = `https://<your-backend-domain>` (for example `https://frame-api.onrender.com`, no trailing slash).

> Never place MongoDB URIs, `SESSION_SECRET`, SMTP passwords, or `IMAGEKIT_PRIVATE_KEY` in `client/.env` or any `VITE_*` variable—all secrets stay on the Express backend.
