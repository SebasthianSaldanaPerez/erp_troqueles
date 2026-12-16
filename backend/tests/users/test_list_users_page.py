from types import SimpleNamespace
from typing import cast
from uuid import UUID

import pytest

from src.users.application.list_users_page.handler import ListUsersPageHandler
from src.users.application.list_users_page.query import ListUsersPageQuery
from src.users.domain.user import User, UserRole, UserStatus
from src.users.domain.user_repository import UserRepository


def make_user(
    number: int,
    name: str,
    email: str,
    role: UserRole,
    status: UserStatus,
) -> User:
    return cast(
        User,
        SimpleNamespace(
            id=UUID(int=number),
            name=name,
            email=SimpleNamespace(value=email),
            role=role,
            status=status,
        ),
    )


class PageTestRepository(UserRepository):

    def __init__(self, users: list[User]):
        self.users = users

    def save(self, user: User) -> None:
        self.users.append(user)

    def get_by_id(self, user_id: UUID) -> User | None:
        return next(
            (user for user in self.users if user.id == user_id),
            None,
        )

    def get_by_email(self, email: str) -> User | None:
        return next(
            (
                user for user in self.users
                if user.email.value == email
            ),
            None,
        )

    def list_all(self) -> list[User]:
        return list(self.users)


@pytest.fixture
def handler() -> ListUsersPageHandler:
    inactive_status = next(
        status for status in UserStatus if status != UserStatus.ACTIVE
    )

    users = [
        make_user(4, "Zoe", "zoe@example.com", UserRole.VIEWER, UserStatus.ACTIVE),
        make_user(3, "Carlos", "carlos@example.com", UserRole.OPERATOR, inactive_status),
        make_user(2, "Ana", "ana2@example.com", UserRole.OPERATOR, UserStatus.ACTIVE),
        make_user(1, "ana", "ana1@example.com", UserRole.ADMIN, UserStatus.ACTIVE),
    ]

    return ListUsersPageHandler(PageTestRepository(users))


def test_default_order_is_stable(handler):
    users, total = handler.execute(ListUsersPageQuery())

    assert total == 4
    assert [user.id.int for user in users] == [1, 2, 3, 4]


def test_page_size_does_not_change_total(handler):
    users, total = handler.execute(
        ListUsersPageQuery(page=2, page_size=2)
    )

    assert total == 4
    assert [user.id.int for user in users] == [3, 4]


def test_search_ignores_case_and_outer_spaces(handler):
    users, total = handler.execute(
        ListUsersPageQuery(search="  ANA  ")
    )

    assert total == 2
    assert [user.id.int for user in users] == [1, 2]


def test_search_matches_email(handler):
    users, total = handler.execute(
        ListUsersPageQuery(search="ana2@example")
    )

    assert total == 1
    assert users[0].id.int == 2


def test_filters_are_combined(handler):
    users, total = handler.execute(
        ListUsersPageQuery(
            role=UserRole.OPERATOR,
            status=UserStatus.ACTIVE,
        )
    )

    assert total == 1
    assert users[0].id.int == 2


def test_search_has_no_matches(handler):
    users, total = handler.execute(
        ListUsersPageQuery(search="missing")
    )

    assert users == []
    assert total == 0


def test_page_outside_total_is_empty(handler):
    users, total = handler.execute(
        ListUsersPageQuery(page=3, page_size=2)
    )

    assert users == []
    assert total == 4


@pytest.mark.parametrize(
    "page,page_size",
    [(0, 25), (-1, 25), (1, 0), (1, 101)],
)
def test_invalid_pagination(page, page_size):
    with pytest.raises(ValueError):
        ListUsersPageQuery(page=page, page_size=page_size)
