from typing import cast
from unittest import TestCase
from uuid import UUID, uuid4

from src.shared.domain.value_objects.email import Email
from src.users.application.errors import UserNotFoundError
from src.users.application.password_hasher import PasswordHasher
from src.users.application.reset_user_password.command import (
    ResetUserPasswordCommand,
)
from src.users.application.reset_user_password.handler import (
    ResetUserPasswordHandler,
)
from src.users.domain.user import User, UserRole, UserStatus
from src.users.domain.user_repository import UserRepository


class ResetPasswordTestRepository(UserRepository):

    def __init__(self, user: User):
        self.user = user
        self.saved = []

    def save(self, user: User) -> None:
        self.user = user
        self.saved.append(user.id)

    def get_by_id(self, user_id: UUID) -> User | None:
        if self.user.id == user_id:
            return self.user

        return None

    def get_by_email(self, email: str) -> User | None:
        if self.user.email.value == email:
            return self.user

        return None

    def list_all(self) -> list[User]:
        return [self.user]


class ResetPasswordTestHasher:

    def __init__(self):
        self.received = []

    def hash(self, password: str) -> str:
        self.received.append(password)
        return "new-test-hash"


class TestResetUserPassword(TestCase):

    def setUp(self) -> None:
        self.user = User(
            name="Carlos",
            email=Email("carlos@example.com"),
            password_hash="original-hash",
            role=UserRole.OPERATOR,
            status=UserStatus.INACTIVE,
        )

        self.repository = ResetPasswordTestRepository(self.user)
        self.password_hasher = ResetPasswordTestHasher()
        self.handler = ResetUserPasswordHandler(
            repository=self.repository,
            password_hasher=cast(
                PasswordHasher,
                self.password_hasher,
            ),
        )

    def execute_reset(
        self,
        password: str,
        user_id: UUID | None = None,
    ) -> None:
        self.handler.execute(
            ResetUserPasswordCommand(
                user_id=user_id or self.user.id,
                new_password=password,
            )
        )

    def test_resets_password_without_changing_profile(self):
        original_id = self.user.id
        password = "  Nueva frase segura  "

        self.execute_reset(password)

        self.assertEqual(self.user.id, original_id)
        self.assertEqual(self.user.name, "Carlos")
        self.assertEqual(
            self.user.email.value,
            "carlos@example.com",
        )
        self.assertEqual(self.user.role, UserRole.OPERATOR)
        self.assertEqual(self.user.status, UserStatus.INACTIVE)
        self.assertEqual(
            self.user.password_hash,
            "new-test-hash",
        )
        self.assertEqual(
            self.password_hasher.received,
            [password],
        )
        self.assertEqual(self.repository.saved, [original_id])

    def test_rejects_short_password(self):
        with self.assertRaises(ValueError):
            self.execute_reset("A" * 14)

        self.assertEqual(
            self.user.password_hash,
            "original-hash",
        )
        self.assertEqual(self.password_hasher.received, [])
        self.assertEqual(self.repository.saved, [])

    def test_rejects_long_password(self):
        with self.assertRaises(ValueError):
            self.execute_reset("A" * 129)

        self.assertEqual(
            self.user.password_hash,
            "original-hash",
        )
        self.assertEqual(self.password_hasher.received, [])

    def test_rejects_whitespace_only_password(self):
        with self.assertRaises(ValueError):
            self.execute_reset(" " * 15)

        self.assertEqual(
            self.user.password_hash,
            "original-hash",
        )
        self.assertEqual(self.password_hasher.received, [])

    def test_unknown_user_is_rejected(self):
        with self.assertRaises(UserNotFoundError):
            self.execute_reset(
                "Nueva frase segura",
                user_id=uuid4(),
            )

        self.assertEqual(self.password_hasher.received, [])
        self.assertEqual(self.repository.saved, [])

    def test_accepts_minimum_length(self):
        self.execute_reset("A" * 15)

        self.assertEqual(
            self.user.password_hash,
            "new-test-hash",
        )

    def test_accepts_maximum_length(self):
        self.execute_reset("A" * 128)

        self.assertEqual(
            self.user.password_hash,
            "new-test-hash",
        )

    def test_command_repr_never_contains_password(self):
        password = "Nueva frase segura"
        command = ResetUserPasswordCommand(
            user_id=self.user.id,
            new_password=password,
        )

        self.assertNotIn(password, repr(command))

    def test_invalid_hash_does_not_replace_password(self):
        with self.assertRaises(ValueError):
            self.user.change_password_hash(" ")

        self.assertEqual(
            self.user.password_hash,
            "original-hash",
        )
