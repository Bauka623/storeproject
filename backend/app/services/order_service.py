import asyncio
import uuid
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.cart import CartItem
from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.user import User
from app.schemas.order import OrderCreate, OrderItemResponse, OrderResponse
from app.services.telegram_service import send_order_notification


async def create_order(
    db: AsyncSession, user_id: uuid.UUID, data: OrderCreate
) -> OrderResponse:
    """
    Atomically place an order using SELECT FOR UPDATE to prevent race conditions.

    Flow:
    1. Determine items (from request body or user's cart)
    2. Lock product rows with SELECT FOR UPDATE
    3. Validate stock for all items
    4. Deduct stock quantities
    5. Create Order and OrderItem records
    6. Clear cart if items came from cart
    """
    # Determine which products/quantities to order
    if data.items:
        order_items_input = [(item.product_id, item.quantity) for item in data.items]
        from_cart = False
    else:
        # Use cart contents
        cart_result = await db.execute(
            select(CartItem).where(CartItem.user_id == user_id)
        )
        cart_items = list(cart_result.scalars().all())
        if not cart_items:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cart is empty",
            )
        order_items_input = [(ci.product_id, ci.quantity) for ci in cart_items]
        from_cart = True

    product_ids = [pid for pid, _ in order_items_input]

    # Lock product rows to prevent concurrent stock depletion
    products_result = await db.execute(
        select(Product)
        .where(Product.id.in_(product_ids))
        .with_for_update()
    )
    products_map: dict[uuid.UUID, Product] = {
        p.id: p for p in products_result.scalars().all()
    }

    # Validate all products exist and have sufficient stock
    for product_id, quantity in order_items_input:
        product = products_map.get(product_id)
        if product is None or not product.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Resource not found",
            )
        if product.stock_quantity < quantity:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Product is out of stock",
            )

    # Compute total and deduct stock
    total_amount = Decimal("0")
    order_item_records = []
    for product_id, quantity in order_items_input:
        product = products_map[product_id]
        product.stock_quantity -= quantity
        line_total = product.price * quantity
        total_amount += line_total
        order_item_records.append(
            OrderItem(
                product_id=product_id,
                quantity=quantity,
                unit_price=product.price,
            )
        )

    # Create order
    order = Order(
        user_id=user_id,
        status="pending",
        total_amount=total_amount,
        shipping_address=data.shipping_address,
    )
    db.add(order)
    await db.flush()  # get order.id

    # Attach order items
    for oi in order_item_records:
        oi.order_id = order.id
        db.add(oi)

    await db.flush()

    # Clear cart if order was placed from cart
    if from_cart:
        cart_result = await db.execute(
            select(CartItem).where(CartItem.user_id == user_id)
        )
        for ci in cart_result.scalars().all():
            await db.delete(ci)
        await db.flush()

    # Reload order with items and product names
    order_result = await db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .where(Order.id == order.id)
    )
    loaded_order = order_result.scalar_one()

    # Get user email for notification
    user_result = await db.execute(select(User).where(User.id == user_id))
    user = user_result.scalar_one_or_none()
    user_email = user.email if user else "unknown"

    # Build items summary
    items_summary = ", ".join(
        f"{oi.product.name} ×{oi.quantity}" for oi in loaded_order.items if oi.product
    )

    # Send Telegram notification (non-blocking)
    asyncio.create_task(send_order_notification(
        order_id=str(loaded_order.id),
        user_email=user_email,
        total_amount=loaded_order.total_amount,
        shipping_address=loaded_order.shipping_address,
        items_summary=items_summary or "—",
    ))

    return _to_response(loaded_order)


async def get_user_orders(db: AsyncSession, user_id: uuid.UUID) -> list[OrderResponse]:
    """Return all orders for a user, newest first."""
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .where(Order.user_id == user_id)
        .order_by(Order.created_at.desc())
    )
    orders = result.scalars().all()
    return [_to_response(o) for o in orders]


async def get_order_by_id(
    db: AsyncSession, order_id: uuid.UUID, user_id: uuid.UUID | None = None
) -> Order | None:
    """Return a single order. If user_id is provided, enforce ownership."""
    query = (
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .where(Order.id == order_id)
    )
    if user_id is not None:
        query = query.where(Order.user_id == user_id)
    result = await db.execute(query)
    return result.scalar_one_or_none()


async def update_order_status(
    db: AsyncSession, order: Order, new_status: str
) -> OrderResponse:
    """Update the status of an order (admin operation)."""
    order.status = new_status
    await db.flush()
    await db.refresh(order)
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .where(Order.id == order.id)
    )
    loaded = result.scalar_one()
    return _to_response(loaded)


def _to_response(order: Order) -> OrderResponse:
    """Convert an ORM Order to an OrderResponse schema."""
    items = [
        OrderItemResponse(
            id=oi.id,
            product_id=oi.product_id,
            quantity=oi.quantity,
            unit_price=oi.unit_price,
            product_name=oi.product.name if oi.product else None,
        )
        for oi in order.items
    ]
    return OrderResponse(
        id=order.id,
        user_id=order.user_id,
        status=order.status,
        total_amount=order.total_amount,
        shipping_address=order.shipping_address,
        created_at=order.created_at,
        updated_at=order.updated_at,
        items=items,
    )
