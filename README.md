<div align="center">

<img src="docs/cover.webp" alt="LinkNest popup, library and theme customizer" width="820">

# LinkNest

**A browser extension that saves links and screenshots, and sorts them for you.**

[![CI](https://github.com/harshacodez/linknest-app/actions/workflows/ci.yml/badge.svg)](https://github.com/harshacodez/linknest-app/actions/workflows/ci.yml)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
![React](https://img.shields.io/badge/React-TypeScript-3178C6?logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-PostgreSQL-009688?logo=fastapi&logoColor=white)

</div>

Forty open tabs are usually forty things you are afraid to lose. LinkNest saves one with a shortcut, files it in the right collection and lets you close the tab.

## Features

| Save | Find | Share |
| :---: | :---: | :---: |
| <img src="docs/save.webp" alt="Popup with four ways to save"> | <img src="docs/library.webp" alt="Library of saved links"> | <img src="docs/collections.webp" alt="Collection of shopping links"> |
| Links, the visible page or a selected area | Search ranked by relevance across title, site and description | Nested collections that can be made public with one switch |

- **Files itself.** Give a collection a list of sites, and new links from those sites go there on their own
- **Where you already are.** Save buttons inside X, YouTube and Instagram
- **Looks like you.** Light, dark and a full theme customizer

| Shortcut | macOS | Action |
| --- | --- | --- |
| `Ctrl+Shift+S` | `Cmd+Shift+S` | Save this page |
| `Alt+Shift+S` | `Alt+Shift+S` | Save to a collection |
| `Ctrl+Shift+X` | `Cmd+Shift+X` | Screenshot |
| `Alt+Shift+X` | `Alt+Shift+X` | Screenshot an area |

## Project layout

```text
extension/   Manifest V3 extension. React popup and library, service worker, content scripts
backend/     FastAPI, SQLAlchemy, PostgreSQL. Accounts, links, collections, payments
website/     React landing page, public collections and checkout
```

## Design notes

- **The server checks who you are.** Google sign-in sends an access token, and the API asks Google who it belongs to and whether it was issued to this app. See [`google_identity.py`](backend/app/helpers/google_identity.py).
- **Payments cannot be edited on the way.** Prices live on the server, and an order is tied to a user and plan, then checked again on capture. See [`payment.py`](backend/app/routers/payment.py).
- **Page styles cannot break the buttons.** In-page UI is rendered in a shadow root.
- **Screenshots stay small.** They are converted to WebP before going to the CDN, and removed from it when the link is deleted.

## Run it locally

You need Python 3.12, Node 20+ and PostgreSQL.

```bash
git clone https://github.com/harshacodez/linknest-app.git
cd linknest-app
createdb linknest

# API on http://localhost:8000
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env    # set DATABASE_URL and JWT_SECRET
alembic upgrade head
uvicorn main:app --reload
```

```bash
# Extension
cd extension
npm install
cp .env.example .env
npm run build
```

Open `chrome://extensions`, turn on developer mode, choose **Load unpacked** and select `extension/dist`. Put the id Chrome gives it into `CHROME_EXTENSION_IDS` in `backend/.env` and restart the API.

```bash
# Website on http://localhost:5173
cd website
npm install
cp .env.example .env
npm run dev
```

Screenshots, password reset emails, Google sign-in and payments each need their own keys. Saving and organizing links works without any of them.

## Tests

```bash
cd backend
pip install -r requirements-dev.txt
createdb linknest_test
TEST_DATABASE_URL=postgresql://localhost/linknest_test pytest
```

## License

Source available for learning and review, not for commercial use. See [LICENSE.md](LICENSE.md).

---

Designed and built by [Harsha](https://heyharsha.dev).
