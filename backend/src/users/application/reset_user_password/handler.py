from src.users.application.errors import UserNotFoundError
from src.users.application.password_hasher import PasswordHasher
from src.users.domain.user_repository import UserRepository

from .command import ResetUserPasswordCommand


class ResetUserPasswordHandler:

    def __init__(
        self,
        repository: UserRepository,
        password_hasher: PasswordHasher,
    ):
        self._repository = repository
        self._password_hasher = password_hasher

    def execute(
        self,
        command: ResetUserPasswordCommand,
    ) -> None:
        user = self._repository.get_by_id(
            command.user_id
        )

        if user is None:
            raise UserNotFoundError(
                f"User {command.user_id} was not found"
            )

        password = command.new_password

        if not 15 <= len(password) <= 128:
            raise ValueError(
                "Password must contain between 15 and 128 characters"
            )

        if not password.strip():
            raise ValueError("Password cannot contain only whitespace")

        password_hash = self._password_hasher.hash(password)

        user.change_password_hash(password_hash)

        self._repository.save(user)
