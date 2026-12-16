from uuid import UUID

from src.users.application.errors import (
    UserAdministrationForbiddenError,
    UserNotFoundError,
)
from src.users.domain.user import User, UserRole, UserStatus
from src.users.domain.user_repository import UserRepository


def get_administration_users(
    repository: UserRepository,
    actor_id: UUID,
    user_id: UUID,
) -> tuple[User, User]:
    users = repository.get_by_ids_for_update(
        (actor_id, user_id)
    )

    actor = users.get(actor_id)

    if (
        actor is None
        or actor.status != UserStatus.ACTIVE
        or actor.role != UserRole.ADMIN
    ):
        raise UserAdministrationForbiddenError(
            "Only active administrators can manage users"
        )

    user = users.get(user_id)

    if user is None:
        raise UserNotFoundError(
            f"User {user_id} was not found"
        )

    return actor, user
