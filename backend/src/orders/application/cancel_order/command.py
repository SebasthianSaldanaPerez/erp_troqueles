from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class CancelOrderCommand:
    order_id: UUID
    reason: str
    user_id: UUID