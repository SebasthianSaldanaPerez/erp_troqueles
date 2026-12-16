from abc import ABC, abstractmethod
from uuid import UUID

from .user import User, UserRole, UserStatus


class UserRepository(ABC):

    @abstractmethod
    def save(self, user: User) -> None:
        pass

    @abstractmethod
    def get_by_id(self, user_id: UUID) -> User | None:
        pass

    @abstractmethod
    def get_by_email(self, email: str) -> User | None:
        pass

    @abstractmethod
    def list_all(self) -> list[User]:
        pass

    @abstractmethod
    def get_by_ids_for_update(
        self,
        user_ids: tuple[UUID, ...],
    ) -> dict[UUID, User]:
        users = {}

        for user_id in sorted(set(user_ids)):
            user = self.get_by_id(user_id)

            if user is not None:
                users[user_id] = user

        return users

    @abstractmethod
    def list_page(
        self,
        *,
        page: int,
        page_size: int,
        search: str | None = None,
        role: UserRole | None = None,
        status: UserStatus | None = None,
    ) -> tuple[list[User], int]:
        term = (search or "").strip().lower()

        users = [
            user
            for user in self.list_all()
            if (
                not term
                or term in user.name.lower()
                or term in user.email.value.lower()
            )
            and (role is None or user.role == role)
            and (status is None or user.status == status)
        ]

        users.sort(
            key=lambda user: (user.name.lower(), str(user.id))
        )

        total = len(users)
        offset = (page - 1) * page_size

        return users[offset:offset + page_size], total
