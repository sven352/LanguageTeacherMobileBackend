# LanguageTeacherMobileBackend

This repository contains the **Node.js + Express + Socket.IO** backend for Lingolabs.

It is deployed as a Docker container and exposed behind **Caddy** under `/api` and `/socket.io`.

---

## Architecture

Browser  
→ HTTPS  
→ **Caddy**  
→ **Backend (Express + Socket.IO)**

TLS is terminated at Caddy. The backend runs HTTP only.

---

## Deployment flow

### When is deployment triggered?
Deployment happens automatically when:
- a commit is pushed or merged into the **`demo` branch**

### What happens?
1. GitHub Actions builds a Docker image
2. Image is pushed to GHCR
3. Workflow triggers the infra repo
4. Infra repo pulls the new image and restarts the `backend` service

---

## Running the server

### Development
```
npm run dev
```

### Production
```
npm run start
```

---

## Environment variables

Configured on the server in `.env`:

```
PORT=8000
MONGODB_URI=...
JWT_SECRET=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

The app must listen on `process.env.PORT`.

---

## Routing

Caddy configuration:
```
/api/*        → backend
/socket.io/*  → backend
```

Backend routes are mounted at `/`, so:
- `/api/login` → `/login` in Express

---

## Socket.IO

- Default path: `/socket.io`
- Same-origin in production
- Routed entirely by Caddy

Frontend connects using:
```
io("/")
```

---

## Notes
- Do not create HTTPS servers inside Node
- Do not expose ports publicly
- All TLS and routing is handled by Caddy
