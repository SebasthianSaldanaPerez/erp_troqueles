from unittest import TestCase
from uuid import UUID, uuid4

from src.shared.domain.value_objects.email import Email
from src.users.application.errors import (
    UserEmailAlreadyExistsError,
    UserNotFoundError,
)
from src.users.application.update_user_profile.command import (
    UpdateUserProfileCommand,
)
from src.users.application.update_user_profile.handler import (
    UpdateUserProfileHandler,
)
from src.users.domain.user import User, UserRole, UserStatus
from src.users.domain.user_repository import UserRepository


class ProfileTestRepository(UserRepository):

    def __init__(self, users: list[User]):
        self.users = {user.id: user for user in users}
        self.saved = []

    def save(self, user: User) -> None:
        self.users[user.id] = user
        self.saved.append(user.id)

    def get_by_id(self, user_id: UUID) -> User | None:
        return self.users.get(user_id)

    def get_by_email(self, email: str) -> User | None:
        return next(
            (
                user
                for user in self.users.values()
                if user.email.value == email.strip().lower()
            ),
            None,
        )

    def list_all(self) -> list[User]:
        return list(self.users.values())


class TestUpdateUserProfile(TestCase):

    def setUp(self) -> None:
        self.user = User(
            name="Carlos",
            email=Email("carlos@example.com"),
            password_hash="original-hash",
            role=UserRole.OPERATOR,
            status=UserStatus.INACTIVE,
        )

        self.other_user = User(
            name="Ana",
            email=Email("ana@example.com"),
            password_hash="other-hash",
            role=UserRole.ADMIN,
        )

        self.repository = ProfileTestRepository(
            [self.user, self.other_user]
        )
        self.handler = UpdateUserProfileHandler(
            self.repository
        )

    def execute_update(
        self,
        name: str,
        email: str,
        user_id: UUID | None = None,
    ) -> None:
        self.handler.execute(
            UpdateUserProfileCommand(
                user_id=user_id or self.user.id,
                name=name,
                email=email,
            )
        )

    def test_updates_name_and_email_without_changing_identity(self):
        original_id = self.user.id

        self.execute_update(
            "  Carlos Mendoza  ",
            "carlos.new@example.com",
        )

        self.assertEqual(self.user.id, original_id)
        self.assertEqual(self.user.name, "Carlos Mendoza")
        self.assertEqual(
            self.user.email.value,
            "carlos.new@example.com",
        )
        self.assertEqual(
            self.user.password_hash,
            "original-hash",
        )
        self.assertEqual(self.user.role, UserRole.OPERATOR)
        self.assertEqual(self.user.status, UserStatus.INACTIVE)
        self.assertEqual(self.repository.saved, [original_id])

    def test_can_keep_own_email(self):
        self.execute_update(
            "Carlos Mendoza",
            "carlos@example.com",
        )

        self.assertEqual(self.user.name, "Carlos Mendoza")
        self.assertEqual(
            self.user.email.value,
            "carlos@example.com",
        )

    def test_duplicate_email_rejected_without_mutation(self):
        with self.assertRaises(UserEmailAlreadyExistsError):
            self.execute_update(
                "Carlos Mendoza",
                "ana@example.com",
            )

        self.assertEqual(self.user.name, "Carlos")
        self.assertEqual(
            self.user.email.value,
            "carlos@example.com",
        )
        self.assertEqual(self.repository.saved, [])

    def test_unknown_user_rejected(self):
        with self.assertRaises(UserNotFoundError):
            self.execute_update(
                "Carlos Mendoza",
                "carlos.new@example.com",
                user_id=uuid4(),
            )

        self.assertEqual(self.repository.saved, [])

    def test_blank_name_rejected_without_mutation(self):
        with self.assertRaises(ValueError):
            self.execute_update(
                "   ",
                "carlos.new@example.com",
            )

        self.assertEqual(self.user.name, "Carlos")
        self.assertEqual(
            self.user.email.value,
            "carlos@example.com",
        )
        self.assertEqual(self.repository.saved, [])

    def test_name_over_database_limit_rejected_without_mutation(self):
        with self.assertRaises(ValueError):
            self.execute_update(
                "A" * 256,
                "carlos.new@example.com",
            )

        self.assertEqual(self.user.name, "Carlos")
        self.assertEqual(self.repository.saved, [])

    def test_invalid_email_rejected_without_mutation(self):
        with self.assertRaises(ValueError):
            self.execute_update(
                "Carlos Mendoza",
                "invalid-email",
            )

        self.assertEqual(self.user.name, "Carlos")
        self.assertEqual(
            self.user.email.value,
            "carlos@example.com",
        )
        self.assertEqual(self.repository.saved, [])
