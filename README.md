# Mind Battle

Mind Battle is a responsive React/Vite four-digit deduction game with a strong local CPU and private Socket.IO multiplayer rooms.

## Local development

Requirements: Node.js 22.12 or later.

```powershell
npm ci
Copy-Item .env.example .env
npm run dev:all
```

Open `http://localhost:5174`. The frontend proxies Socket.IO to `http://localhost:3002`.

In another terminal, build and run the production service:

```powershell
npm run build
npm start
```

Visit `http://localhost:3002`.

## Tests

```powershell
npm test
npm run build
```

## Deployment

Use the included `render.yaml` with a Render Web Service rooted in this folder. The production build is served by Express together with Socket.IO. Configure `STUN_URLS`, and optionally TURN credentials, in environment settings. Room state is process memory only and is lost on restart.
