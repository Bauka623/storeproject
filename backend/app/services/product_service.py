import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.product import Product
from app.schemas.product import ProductCreate, ProductUpdate


async def get_products(
    db: AsyncSession,
    category_id: int | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 20,
    active_only: bool = True,
) -> tuple[list[Product], int]:
    """Return paginated list of products with optional filters."""
    query = select(Product).options(selectinload(Product.category))

    if active_only:
        query = query.where(Product.is_active.is_(True))
    if category_id is not None:
        query = query.where(Product.category_id == category_id)
    if search:
        query = query.where(Product.name.ilike(f"%{search}%"))

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar_one()

    # Paginate
    offset = (page - 1) * page_size
    query = query.offset(offset).limit(page_size).order_by(Product.created_at.desc())
    result = await db.execute(query)
    products = list(result.scalars().all())

    return products, total


async def get_product_by_id(db: AsyncSession, product_id: uuid.UUID) -> Product | None:
    """Return a single product by ID, including its category."""
    result = await db.execute(
        select(Product)
        .options(selectinload(Product.category))
        .where(Product.id == product_id)
    )
    return result.scalar_one_or_none()


async def create_product(db: AsyncSession, data: ProductCreate) -> Product:
    """Create and persist a new product."""
    product = Product(**data.model_dump())
    db.add(product)
    await db.flush()
    await db.refresh(product)
    # Reload with category
    result = await db.execute(
        select(Product)
        .options(selectinload(Product.category))
        .where(Product.id == product.id)
    )
    return result.scalar_one()


async def update_product(
    db: AsyncSession, product: Product, data: ProductUpdate
) -> Product:
    """Apply partial updates to an existing product."""
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(product, field, value)
    await db.flush()
    await db.refresh(product)
    result = await db.execute(
        select(Product)
        .options(selectinload(Product.category))
        .where(Product.id == product.id)
    )
    return result.scalar_one()


async def delete_product(db: AsyncSession, product: Product) -> None:
    """Soft-delete a product by marking it inactive."""
    product.is_active = False
    await db.flush()
