from src.users.domain.user import User
from src.users.domain.user_repository import UserRepository

from .query import ListUsersPageQuery


class ListUsersPageHandler:

    def __init__(self, repository: UserRepository):
        self._repository = repository

    def execute(
        self,
        query: ListUsersPageQuery,
    ) -> tuple[list[User], int]:
        return self._repository.list_page(
            page=query.page,
            page_size=query.page_size,
            search=query.search,
            role=query.role,
            status=query.status,
        )
