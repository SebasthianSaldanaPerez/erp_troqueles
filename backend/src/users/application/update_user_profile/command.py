from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class UpdateUserProfileCommand:
    user_id: UUID
    name: str
    email: str
