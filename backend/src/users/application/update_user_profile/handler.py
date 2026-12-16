from src.shared.domain.value_objects.email import Email
from src.users.application.errors import (
    UserEmailAlreadyExistsError,
    UserNotFoundError,
)
from src.users.domain.user_repository import UserRepository

from .command import UpdateUserProfileCommand


class UpdateUserProfileHandler:

    def __init__(self, repository: UserRepository):
        self._repository = repository

    def execute(
        self,
        command: UpdateUserProfileCommand,
    ) -> None:
        user = self._repository.get_by_id(
            command.user_id
        )

        if user is None:
            raise UserNotFoundError(
                f"User {command.user_id} was not found"
            )

        email = Email(command.email)

        existing_user = self._repository.get_by_email(
            email.value
        )

        if (
            existing_user is not None
            and existing_user.id != user.id
        ):
            raise UserEmailAlreadyExistsError(
                "User email already exists"
            )

        user.update_profile(
            name=command.name,
            email=email,
        )

        self._repository.save(user)
