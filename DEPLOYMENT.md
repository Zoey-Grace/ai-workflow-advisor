# AI Workflow Advisor — Vercel Deployment Guide

**Version:** 1.0 (MVP)  
**Framework:** Static HTML / CSS / JavaScript (no build step)

---

## Prerequisites

Before deploying, confirm:

1. **Git repository** — Project is committed and pushed to GitHub (or GitLab/Bitbucket).
2. **Vercel account** — Sign up at [vercel.com](https://vercel.com).
3. **Node.js (local testing only)** — Optional, for running tests before deploy:
   ```bash
   node tests/run-all-tests.js
   node tests/v1.0-mvp-e2e.test.js
   ```
4. **No environment variables required** — This MVP runs entirely in the browser with `sessionStorage`. There are no API keys, databases, or server-side secrets.

---

## Detected Framework

| Item | Value |
|------|-------|
| Type | Static site (vanilla HTML/CSS/JS) |
| Entry point | `index.html` |
| Build command | None |
| Output directory | Repository root (`.`) |
| Package manager | Not required |

Vercel serves files directly from the repo root. No compilation or bundling is needed.

---

## GitHub Setup

1. Create a new GitHub repository (or use an existing one).
2. From the project root, initialize and push if not already done:

   ```bash
   git init
   git add .
   git commit -m "Prepare V1.0 for Vercel deployment"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/ai-workflow-advisor.git
   git push -u origin main
   ```

3. Ensure these deployment files are included in the repo:
   - `index.html`
   - `style.css`
   - `script.js`
   - `core/` and `js/` directories
   - `vercel.json`
   - `.vercelignore`

---

## Vercel Deployment Steps

### Option A — Import from GitHub (recommended)

1. Log in to [vercel.com/dashboard](https://vercel.com/dashboard).
2. Click **Add New… → Project**.
3. Import your GitHub repository.
4. Vercel auto-detects a static project. Confirm settings:

   | Setting | Value |
   |---------|-------|
   | Framework Preset | **Other** |
   | Root Directory | `.` (leave blank) |
   | Build Command | *(leave empty)* |
   | Output Directory | *(leave empty)* |
   | Install Command | *(leave empty)* |

5. Click **Deploy**.
6. After deployment, Vercel provides a production URL (e.g. `https://ai-workflow-advisor.vercel.app`).

### Option B — Deploy with Vercel CLI

1. Install the CLI:
   ```bash
   npm i -g vercel
   ```

2. From the project root:
   ```bash
   vercel
   ```

3. Follow prompts (link to your Vercel account, confirm project settings).

4. Deploy to production:
   ```bash
   vercel --prod
   ```

---

## Environment Variables

**None required for V1.0.**

This MVP does not use:

- User accounts or authentication
- External AI platform API keys
- Databases or permanent server-side storage
- Payment systems

If future versions add backend features, define variables in:

**Vercel Dashboard → Project → Settings → Environment Variables**

---

## Asset Paths and Routing

All assets use **relative paths** from `index.html`:

- `style.css`
- `core/*.js`
- `js/*.js`
- `script.js`

`vercel.json` includes a rewrite rule so any unknown path (e.g. after a refresh on a deep link) returns `index.html` instead of a 404. Static files (`*.js`, `*.css`) are served directly by Vercel before rewrites apply.

---

## Production Build Configuration

| Setting | Production value |
|---------|------------------|
| Build | None — static files deployed as-is |
| Minification | Not applied (source served directly) |
| Session storage | Browser `sessionStorage` only |
| Tests | Excluded from deploy via `.vercelignore` |

To verify locally before deploying:

```bash
# Using Ruby (macOS default)
ruby -run -e httpd . -p 8765

# Or any static server
npx serve .
```

Open `http://localhost:8765` and walk through the full workflow.

---

## Common Deployment Issues

### 1. Blank page or missing styles

**Cause:** Incorrect root directory in Vercel settings.  
**Fix:** Set Root Directory to `.` (repository root). Ensure `index.html` is at the top level.

### 2. JavaScript modules fail to load

**Cause:** Asset paths changed or files missing from deploy.  
**Fix:** Confirm `core/` and `js/` folders are committed and not listed in `.vercelignore`.

### 3. 404 on page refresh

**Cause:** Missing SPA rewrite rule.  
**Fix:** Ensure `vercel.json` is committed with the rewrite to `/index.html`.

### 4. Old version still showing

**Cause:** Browser or CDN cache.  
**Fix:** Hard refresh (`Cmd+Shift+R` / `Ctrl+Shift+R`) or redeploy from Vercel dashboard.

### 5. Tests appearing in deployment

**Cause:** `.vercelignore` not committed.  
**Fix:** Commit `.vercelignore` — the `tests/` folder is excluded from uploads.

### 6. `node: command not found` when running tests locally

**Cause:** Node.js not installed or not on PATH.  
**Fix:** Install Node.js from [nodejs.org](https://nodejs.org). Tests are optional for deployment.

---

## Rollback Instructions

### Rollback via Vercel Dashboard

1. Open **Vercel Dashboard → Your Project → Deployments**.
2. Find the last known-good deployment.
3. Click **⋯ → Promote to Production** (or **Instant Rollback** if available).

### Rollback via Git

1. Identify the last good commit:
   ```bash
   git log --oneline
   ```

2. Revert or reset and push:
   ```bash
   git revert HEAD
   git push origin main
   ```
   Vercel automatically redeploys on push to the production branch.

3. Or deploy a specific commit with the CLI:
   ```bash
   vercel --prod
   ```
   (from the checked-out good commit)

### Emergency offline

If you need to take the site offline immediately:

1. Vercel Dashboard → Project → Settings → **Delete Project** (last resort), or
2. Remove the production domain assignment under **Domains**.

---

## Post-Deploy Checklist

- [ ] Homepage loads at production URL
- [ ] Submit a goal and complete the intake flow
- [ ] Platform recommendation and prompt generation appear
- [ ] Copy Prompt works
- [ ] Session restores after tab refresh (same browser session)
- [ ] Mobile layout looks correct on phone or narrow viewport
- [ ] Footer shows **Version 1.0 (MVP)**

---

## Support

- [Vercel Static Deployment Docs](https://vercel.com/docs/frameworks/static)
- [Vercel Rewrites](https://vercel.com/docs/project-configuration#rewrites)
