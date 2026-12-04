from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID, uuid4


@dataclass(frozen=True)
class OrderCancellation:
    id: UUID
    order_id: UUID
    reason: str
    cancelled_by: UUID
    cancelled_at: datetime

    @classmethod
    def create(
        cls,
        order_id: UUID,
        reason: str,
        cancelled_by: UUID,
    ) -> "OrderCancellation":
        clean_reason = reason.strip()

        if not clean_reason:
            raise ValueError(
                "Cancellation reason is required"
            )

        if len(clean_reason) > 1000:
            raise ValueError(
                "Cancellation reason cannot exceed 1000 characters"
            )

        return cls(
            id=uuid4(),
            order_id=order_id,
            reason=clean_reason,
            cancelled_by=cancelled_by,
            cancelled_at=datetime.now(timezone.utc),
        )