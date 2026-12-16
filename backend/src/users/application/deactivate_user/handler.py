from src.users.application.errors import (
    UserAdministrationForbiddenError,
)
from src.users.application.user_administration import (
    get_administration_users,
)
from src.users.domain.user_repository import UserRepository

from .command import DeactivateUserCommand


class DeactivateUserHandler:

    def __init__(self, repository: UserRepository):
        self._repository = repository

    def execute(self, command: DeactivateUserCommand) -> None:
        actor, user = get_administration_users(
            repository=self._repository,
            actor_id=command.actor_id,
            user_id=command.user_id,
        )

        if actor.id == user.id:
            raise UserAdministrationForbiddenError(
                "Administrators cannot deactivate their own account"
            )

        user.deactivate()

        self._repository.save(user)
