import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class OrderItemCreate(BaseModel):
    product_id: uuid.UUID
    quantity: int = Field(ge=1)


class OrderCreate(BaseModel):
    shipping_address: str = Field(min_length=5, max_length=1000)
    items: list[OrderItemCreate] | None = None  # if None, use cart contents


class OrderItemResponse(BaseModel):
    model_config = {"from_attributes": True}

    id: uuid.UUID
    product_id: uuid.UUID
    quantity: int
    unit_price: Decimal
    product_name: str | None = None


class OrderStatusUpdate(BaseModel):
    status: str = Field(pattern=r"^(pending|confirmed|shipped|delivered|cancelled)$")


class OrderResponse(BaseModel):
    model_config = {"from_attributes": True}

    id: uuid.UUID
    user_id: uuid.UUID
    status: str
    total_amount: Decimal
    shipping_address: str
    created_at: datetime
    updated_at: datetime
    items: list[OrderItemResponse] = []
