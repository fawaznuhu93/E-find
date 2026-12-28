import os
import ssl
import uuid
import shutil
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional
from urllib.parse import quote_plus

import jwt
from dotenv import load_dotenv
from fastapi import (
    FastAPI, Depends, HTTPException, UploadFile, File
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy import (
    create_engine, Column, Integer, String, Text, DateTime, ForeignKey
)
from sqlalchemy.orm import sessionmaker, declarative_base, relationship, Session

load_dotenv()

# =========================================================
# 1. DATABASE CONFIG (TiDB Cloud / MySQL)
# =========================================================
DB_USER = os.getenv("DB_USER", "")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_HOST = os.getenv("DB_HOST", "")
DB_PORT = os.getenv("DB_PORT", "4000")
DB_NAME = os.getenv("DB_NAME", "")
DB_SSL_CA = os.getenv("DB_SSL_CA", "")

if not all([DB_USER, DB_PASSWORD, DB_HOST, DB_NAME]):
    raise RuntimeError("Missing DB environment variables in server/.env")

DATABASE_URL = (
    f"mysql+pymysql://{quote_plus(DB_USER)}:{quote_plus(DB_PASSWORD)}"
    f"@{DB_HOST}:{DB_PORT}/{DB_NAME}?charset=utf8mb4"
)

# TiDB Cloud requires TLS on port 4000
if DB_SSL_CA and os.path.exists(DB_SSL_CA):
    ssl_ctx = ssl.create_default_context(cafile=DB_SSL_CA)
else:
    ssl_ctx = ssl.create_default_context()
    ssl_ctx.check_hostname = False
    ssl_ctx.verify_mode = ssl.CERT_NONE

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=280,
    connect_args={
        "ssl": ssl_ctx,
        "connect_timeout": 20,
    },
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# =========================================================
# 2. MODELS
# =========================================================
class Category(Base):
    __tablename__ = "efind_categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    other_products_link = Column(Text, nullable=True)
    clicks = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    products = relationship(
        "Product",
        back_populates="category",
        cascade="all, delete-orphan",
    )


class Product(Base):
    __tablename__ = "efind_products"

    id = Column(Integer, primary_key=True, index=True)
    category_id = Column(
        Integer,
        ForeignKey("efind_categories.id", ondelete="CASCADE"),
        nullable=False,
    )
    name = Column(String(255), nullable=False)
    image_url = Column(Text, nullable=False)
    product_link = Column(Text, nullable=False)
    clicks = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    category = relationship("Category", back_populates="products")


# =========================================================
# 3. PYDANTIC SCHEMAS
# =========================================================
class CategoryCreate(BaseModel):
    name: str
    other_products_link: Optional[str] = None


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    other_products_link: Optional[str] = None


class ProductCreate(BaseModel):
    name: str
    image_url: str
    product_link: str


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    image_url: Optional[str] = None
    product_link: Optional[str] = None


class LoginRequest(BaseModel):
    username: str
    password: str


# =========================================================
# 4. AUTH (Hidden Dev Portal: Fawaz / fawaz1)
# =========================================================
JWT_SECRET = os.getenv("JWT_SECRET", "super_secret_fiveforge_key")
JWT_ALGORITHM = "HS256"
ADMIN_USERNAME = "Fawaz"
ADMIN_PASSWORD = "fawaz1"

security = HTTPBearer(auto_error=False)


def create_access_token(username: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=7)
    payload = {"sub": username, "exp": expire}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def verify_token(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> str:
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(
            credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM]
        )
        if payload.get("sub") != ADMIN_USERNAME:
            raise HTTPException(status_code=401, detail="Invalid token user")
        return payload["sub"]
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")


# =========================================================
# 5. SEED INITIAL DATA (3 Jumia Categories)
# =========================================================
def seed_initial_data():
    db = SessionLocal()
    try:
        if db.query(Category).count() > 0:
            return

        seed_categories = [
            {
                "name": "Kitchen Appliances & Kitchen Bundle",
                "other_products_link": "https://jmia.io/zJXuVvG",
                "products": [
                    {
                        "name": "Air Fryer 5.5L Digital Touch",
                        "image_url": "https://images.unsplash.com/photo-1585515320310-259814833e62?auto=format&fit=crop&w=800&q=80",
                        "product_link": "https://jmia.io/zJXuVvG",
                    },
                    {
                        "name": "Non-Stick Cookware Set",
                        "image_url": "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80",
                        "product_link": "https://jmia.io/zJXuVvG",
                    },
                ],
            },
            {
                "name": "Computer Accessories",
                "other_products_link": "https://jmia.io/bNLmyO5",
                "products": [
                    {
                        "name": "Wireless Ergonomic Mouse",
                        "image_url": "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=800&q=80",
                        "product_link": "https://jmia.io/bNLmyO5",
                    },
                    {
                        "name": "Mechanical Keyboard RGB",
                        "image_url": "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80",
                        "product_link": "https://jmia.io/bNLmyO5",
                    },
                ],
            },
            {
                "name": "Electronics Accessories & Gadgets",
                "other_products_link": "https://jmia.io/1sRGWBy",
                "products": [
                    {
                        "name": "Fast Charging Power Bank 20000mAh",
                        "image_url": "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=800&q=80",
                        "product_link": "https://jmia.io/1sRGWBy",
                    },
                    {
                        "name": "Bluetooth Noise-Cancelling Earbuds",
                        "image_url": "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80",
                        "product_link": "https://jmia.io/1sRGWBy",
                    },
                ],
            },
        ]

        for cat_data in seed_categories:
            cat = Category(
                name=cat_data["name"],
                other_products_link=cat_data["other_products_link"],
            )
            db.add(cat)
            db.flush()
            for prod in cat_data["products"]:
                db.add(
                    Product(
                        category_id=cat.id,
                        name=prod["name"],
                        image_url=prod["image_url"],
                        product_link=prod["product_link"],
                    )
                )
        db.commit()
    finally:
        db.close()


# =========================================================
# 6. APP + LIFESPAN
# =========================================================
@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_initial_data()
    yield


app = FastAPI(title="E-Find API", version="1.0.0", lifespan=lifespan)

origins_raw = os.getenv(
    "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)
origins = [o.strip().rstrip("/") for o in origins_raw.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = Path(__file__).resolve().parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


# =========================================================
# 7. SERIALIZERS
# =========================================================
def serialize_category(c: Category):
    return {
        "id": c.id,
        "name": c.name,
        "other_products_link": c.other_products_link,
        "clicks": c.clicks or 0,
        "product_count": len(c.products),
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


def serialize_product(p: Product):
    return {
        "id": p.id,
        "category_id": p.category_id,
        "name": p.name,
        "image_url": p.image_url,
        "product_link": p.product_link,
        "clicks": p.clicks or 0,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


# =========================================================
# 8. ROOT + HEALTH + AUTH
# =========================================================
@app.get("/")
def root():
    return {
        "service": "E-Find API",
        "status": "running",
        "health": "/api/health",
        "docs": "/docs",
    }


@app.get("/api/health")
def health():
    return {"status": "ok", "app": "E-Find"}


@app.post("/api/admin/login")
def admin_login(payload: LoginRequest):
    if payload.username != ADMIN_USERNAME or payload.password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {
        "access_token": create_access_token(payload.username),
        "token_type": "bearer",
        "username": payload.username,
    }


# =========================================================
# 9. PUBLIC ROUTES
# =========================================================
@app.get("/api/categories")
def list_categories(db: Session = Depends(get_db)):
    cats = db.query(Category).order_by(Category.id.asc()).all()
    return [serialize_category(c) for c in cats]


@app.get("/api/categories/{category_id}/products")
def list_category_products(category_id: int, db: Session = Depends(get_db)):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    products = (
        db.query(Product)
        .filter(Product.category_id == category_id)
        .order_by(Product.id.desc())
        .all()
    )
    return [serialize_product(p) for p in products]


@app.get("/api/products")
def list_all_products(db: Session = Depends(get_db)):
    products = db.query(Product).order_by(Product.id.desc()).all()
    return [serialize_product(p) for p in products]


# =========================================================
# 10. TRACKED OUTBOUND REDIRECTS
# =========================================================
@app.get("/api/out/category/{category_id}")
def outbound_category(category_id: int, db: Session = Depends(get_db)):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat or not cat.other_products_link:
        raise HTTPException(status_code=404, detail="Category link not found")
    cat.clicks = (cat.clicks or 0) + 1
    db.commit()
    return RedirectResponse(url=cat.other_products_link, status_code=302)


@app.get("/api/out/product/{product_id}")
def outbound_product(product_id: int, db: Session = Depends(get_db)):
    prod = db.query(Product).filter(Product.id == product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")
    prod.clicks = (prod.clicks or 0) + 1
    db.commit()
    return RedirectResponse(url=prod.product_link, status_code=302)


# =========================================================
# 11. ADMIN: IMAGE UPLOAD
# =========================================================
@app.post("/api/admin/upload")
def upload_image(
    file: UploadFile = File(...),
    _: str = Depends(verify_token),
):
    allowed = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
    ext = Path(file.filename or "").suffix.lower()
    if ext not in allowed:
        raise HTTPException(status_code=400, detail="Unsupported image type")

    filename = f"{uuid.uuid4().hex}{ext}"
    dest = UPLOAD_DIR / filename
    with dest.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return {"image_url": f"/uploads/{filename}"}


# =========================================================
# 12. ADMIN: CATEGORY CRUD
# =========================================================
@app.post("/api/admin/categories")
def create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    _: str = Depends(verify_token),
):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Category name required")

    link = (payload.other_products_link or "").strip() or None
    cat = Category(name=name, other_products_link=link)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return serialize_category(cat)


@app.put("/api/admin/categories/{category_id}")
def update_category(
    category_id: int,
    payload: CategoryUpdate,
    db: Session = Depends(get_db),
    _: str = Depends(verify_token),
):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    if payload.name is not None:
        cat.name = payload.name.strip()

    if payload.other_products_link is not None:
        cleaned = payload.other_products_link.strip()
        cat.other_products_link = cleaned or None

    db.commit()
    db.refresh(cat)
    return serialize_category(cat)


@app.delete("/api/admin/categories/{category_id}")
def delete_category(
    category_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(verify_token),
):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    db.delete(cat)
    db.commit()
    return {"ok": True}


# =========================================================
# 13. ADMIN: PRODUCT CRUD
# =========================================================
@app.post("/api/admin/categories/{category_id}/products")
def create_product(
    category_id: int,
    payload: ProductCreate,
    db: Session = Depends(get_db),
    _: str = Depends(verify_token),
):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    if not payload.name.strip() or not payload.image_url.strip() or not payload.product_link.strip():
        raise HTTPException(
            status_code=400,
            detail="Name, image and product link are required",
        )

    prod = Product(
        category_id=category_id,
        name=payload.name.strip(),
        image_url=payload.image_url.strip(),
        product_link=payload.product_link.strip(),
    )
    db.add(prod)
    db.commit()
    db.refresh(prod)
    return serialize_product(prod)


@app.put("/api/admin/products/{product_id}")
def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    _: str = Depends(verify_token),
):
    prod = db.query(Product).filter(Product.id == product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")

    if payload.name is not None:
        prod.name = payload.name.strip()
    if payload.image_url is not None:
        prod.image_url = payload.image_url.strip()
    if payload.product_link is not None:
        prod.product_link = payload.product_link.strip()

    db.commit()
    db.refresh(prod)
    return serialize_product(prod)


@app.delete("/api/admin/products/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(verify_token),
):
    prod = db.query(Product).filter(Product.id == product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")
    db.delete(prod)
    db.commit()
    return {"ok": True}