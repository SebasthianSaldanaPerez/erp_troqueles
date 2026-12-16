from dataclasses import dataclass

from src.users.domain.user import UserRole, UserStatus


@dataclass(frozen=True)
class ListUsersPageQuery:
    page: int = 1
    page_size: int = 25
    search: str | None = None
    role: UserRole | None = None
    status: UserStatus | None = None

    def __post_init__(self) -> None:
        if self.page < 1:
            raise ValueError("Page must be greater than zero")

        if not 1 <= self.page_size <= 100:
            raise ValueError("Page size must be between 1 and 100")
