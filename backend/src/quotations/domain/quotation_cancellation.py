from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID, uuid4


@dataclass(frozen=True)
class QuotationCancellation:
    id: UUID
    quotation_id: UUID
    reason: str
    cancelled_by: UUID
    cancelled_at: datetime

    @classmethod
    def create(
        cls,
        quotation_id: UUID,
        reason: str,
        cancelled_by: UUID,
    ) -> "QuotationCancellation":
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
            quotation_id=quotation_id,
            reason=clean_reason,
            cancelled_by=cancelled_by,
            cancelled_at=datetime.now(timezone.utc),
        )