from src.users.application.errors import (
    UserAdministrationForbiddenError,
)
from src.users.application.user_administration import (
    get_administration_users,
)
from src.users.domain.user import UserRole
from src.users.domain.user_repository import UserRepository

from .command import ChangeUserRoleCommand


class ChangeUserRoleHandler:

    def __init__(self, repository: UserRepository):
        self._repository = repository

    def execute(self, command: ChangeUserRoleCommand) -> None:
        actor, user = get_administration_users(
            repository=self._repository,
            actor_id=command.actor_id,
            user_id=command.user_id,
        )

        if (
            actor.id == user.id
            and command.new_role != UserRole.ADMIN
        ):
            raise UserAdministrationForbiddenError(
                "Administrators cannot remove their own administrator role"
            )

        user.change_role(command.new_role)

        self._repository.save(user)
