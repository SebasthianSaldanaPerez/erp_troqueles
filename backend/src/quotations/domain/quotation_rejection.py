from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID, uuid4


@dataclass(frozen=True)
class QuotationRejection:
    id: UUID
    quotation_id: UUID
    reason: str
    rejected_by: UUID
    rejected_at: datetime

    @classmethod
    def create(
        cls,
        quotation_id: UUID,
        reason: str,
        rejected_by: UUID,
    ) -> "QuotationRejection":
        clean_reason = reason.strip()

        if not clean_reason:
            raise ValueError("Rejection reason is required")

        if len(clean_reason) > 1000:
            raise ValueError(
                "Rejection reason cannot exceed 1000 characters"
            )

        return cls(
            id=uuid4(),
            quotation_id=quotation_id,
            reason=clean_reason,
            rejected_by=rejected_by,
            rejected_at=datetime.now(timezone.utc),
        )