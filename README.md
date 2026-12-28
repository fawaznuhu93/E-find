# E-Find — Discover. Shop Smarter.

E-Find is a curated affiliate storefront that helps shoppers find the right deals without endless scrolling. Visitors browse categories and hand-picked products, then click through to trusted partner stores (Jumia/JForce, Adamobi, Eastlink, Hostinger) to complete their purchase.

## Highlights

- Responsive public storefront (desktop + mobile)
- Side-by-side category navigation with per-category "View other products available" links
- Individual product listings with image, name, and affiliate link
- Click tracking and tracked outbound redirects
- Hidden Dev Portal (click the E-Find logo to sign in)
  - Create, edit, and delete categories
  - Add products via image upload or image URL
  - Click-to-edit category names, product names, and links
- Wishlist, recently viewed, and smooth scroll-reveal UI animations
- Social sharing metadata (Open Graph / Twitter Card) with E-Find branding

## Tech Stack

- **Client:** React, TypeScript, Vite, Tailwind CSS
- **Server:** Python FastAPI, SQLAlchemy, PyJWT
- **Database:** TiDB Cloud (MySQL-compatible)

## Local Development

```bash
# server
cd server
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# client
cd client
npm install
npm run dev


Save it.

---

## Part 5 — Initialize Git and make the first commit

Run these **one at a time**:

```powershell
git init -b main