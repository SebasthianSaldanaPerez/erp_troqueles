from dataclasses import dataclass, field
from uuid import UUID


@dataclass(frozen=True)
class ResetUserPasswordCommand:
    user_id: UUID
    new_password: str = field(repr=False)
