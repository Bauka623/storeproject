import uuid
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.cart import CartItem
from app.models.product import Product
from app.schemas.cart import CartItemCreate, CartItemResponse, CartItemUpdate, CartResponse


async def get_cart(db: AsyncSession, user_id: uuid.UUID) -> CartResponse:
    """Return the current user's cart with product details."""
    result = await db.execute(
        select(CartItem)
        .options(selectinload(CartItem.product))
        .where(CartItem.user_id == user_id)
        .order_by(CartItem.added_at)
    )
    items = list(result.scalars().all())

    item_responses = []
    total_amount = Decimal("0")
    for item in items:
        product = item.product
        item_total = product.price * item.quantity if product else Decimal("0")
        total_amount += item_total
        item_responses.append(
            CartItemResponse(
                id=item.id,
                product_id=item.product_id,
                quantity=item.quantity,
                added_at=item.added_at,
                product_name=product.name if product else None,
                product_price=product.price if product else None,
                product_image_url=product.image_url if product else None,
            )
        )

    return CartResponse(
        items=item_responses,
        total_items=len(items),
        total_amount=total_amount,
    )


async def add_item(
    db: AsyncSession, user_id: uuid.UUID, data: CartItemCreate
) -> CartItemResponse:
    """Add a product to the cart or increment quantity if already present."""
    # Check product exists and has stock
    product_result = await db.execute(
        select(Product).where(Product.id == data.product_id, Product.is_active.is_(True))
    )
    product = product_result.scalar_one_or_none()
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")

    if product.stock_quantity <= 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Product is out of stock",
        )

    # Check if item already in cart
    existing_result = await db.execute(
        select(CartItem).where(
            CartItem.user_id == user_id, CartItem.product_id == data.product_id
        )
    )
    existing = existing_result.scalar_one_or_none()

    if existing is not None:
        existing.quantity += data.quantity
        await db.flush()
        await db.refresh(existing)
        cart_item = existing
    else:
        cart_item = CartItem(
            user_id=user_id,
            product_id=data.product_id,
            quantity=data.quantity,
        )
        db.add(cart_item)
        await db.flush()
        await db.refresh(cart_item)

    return CartItemResponse(
        id=cart_item.id,
        product_id=cart_item.product_id,
        quantity=cart_item.quantity,
        added_at=cart_item.added_at,
        product_name=product.name,
        product_price=product.price,
        product_image_url=product.image_url,
    )


async def update_item(
    db: AsyncSession, user_id: uuid.UUID, item_id: uuid.UUID, data: CartItemUpdate
) -> CartItemResponse:
    """Update the quantity of a cart item."""
    result = await db.execute(
        select(CartItem)
        .options(selectinload(CartItem.product))
        .where(CartItem.id == item_id, CartItem.user_id == user_id)
    )
    item = result.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")

    item.quantity = data.quantity
    await db.flush()
    await db.refresh(item)

    product = item.product
    return CartItemResponse(
        id=item.id,
        product_id=item.product_id,
        quantity=item.quantity,
        added_at=item.added_at,
        product_name=product.name if product else None,
        product_price=product.price if product else None,
        product_image_url=product.image_url if product else None,
    )


async def remove_item(
    db: AsyncSession, user_id: uuid.UUID, item_id: uuid.UUID
) -> None:
    """Remove a single item from the cart."""
    result = await db.execute(
        select(CartItem).where(CartItem.id == item_id, CartItem.user_id == user_id)
    )
    item = result.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")
    await db.delete(item)
    await db.flush()


async def clear_cart(db: AsyncSession, user_id: uuid.UUID) -> None:
    """Remove all items from the user's cart."""
    result = await db.execute(
        select(CartItem).where(CartItem.user_id == user_id)
    )
    items = result.scalars().all()
    for item in items:
        await db.delete(item)
    await db.flush()
