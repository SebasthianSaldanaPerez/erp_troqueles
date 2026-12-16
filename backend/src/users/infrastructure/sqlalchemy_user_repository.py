from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from src.infrastructure.database.models.user_model import UserModel
from src.shared.domain.value_objects.email import Email
from src.users.domain.user import (
    User,
    UserRole,
    UserStatus,
)
from src.users.domain.user_repository import UserRepository


class SQLAlchemyUserRepository(UserRepository):

    def __init__(self, session: Session):
        self._session = session

    def save(self, user: User) -> None:
        model = self._session.get(
            UserModel,
            user.id,
        )

        if model is None:
            model = UserModel(
                id=user.id,
                name=user.name,
                email=user.email.value,
                password_hash=user.password_hash,
                role=user.role.value,
                status=user.status.value,
            )

            self._session.add(model)
            return

        model.name = user.name
        model.email = user.email.value
        model.password_hash = user.password_hash
        model.role = user.role.value
        model.status = user.status.value

    def get_by_id(
        self,
        user_id: UUID,
    ) -> User | None:
        model = self._session.get(
            UserModel,
            user_id,
        )

        if model is None:
            return None

        return self._to_domain(model)

    def get_by_email(
        self,
        email: str,
    ) -> User | None:
        statement = select(UserModel).where(
            UserModel.email == email.strip().lower()
        )

        model = self._session.scalars(
            statement
        ).first()

        if model is None:
            return None

        return self._to_domain(model)

    def list_all(self) -> list[User]:
        statement = select(UserModel)

        models = self._session.scalars(
            statement
        ).all()

        return [
            self._to_domain(model)
            for model in models
        ]

    def list_page(
        self,
        *,
        page: int,
        page_size: int,
        search: str | None = None,
        role: UserRole | None = None,
        status: UserStatus | None = None,
    ) -> tuple[list[User], int]:
        filters = []
        term = (search or "").strip().lower()

        if term:
            filters.append(
                or_(
                    func.lower(UserModel.name).contains(
                        term,
                        autoescape=True,
                    ),
                    func.lower(UserModel.email).contains(
                        term,
                        autoescape=True,
                    ),
                )
            )

        if role is not None:
            filters.append(UserModel.role == role.value)

        if status is not None:
            filters.append(UserModel.status == status.value)

        total_statement = (
            select(func.count())
            .select_from(UserModel)
            .where(*filters)
        )

        total = self._session.scalar(total_statement) or 0

        statement = (
            select(UserModel)
            .where(*filters)
            .order_by(
                func.lower(UserModel.name),
                UserModel.id,
            )
            .offset((page - 1) * page_size)
            .limit(page_size)
        )

        models = self._session.scalars(statement).all()

        return [
            self._to_domain(model)
            for model in models
        ], total

    def get_by_ids_for_update(
        self,
        user_ids: tuple[UUID, ...],
    ) -> dict[UUID, User]:
        statement = (
            select(UserModel)
            .where(UserModel.id.in_(user_ids))
            .order_by(UserModel.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )

        models = self._session.scalars(statement).all()

        return {
            model.id: self._to_domain(model)
            for model in models
        }

    @staticmethod
    def _to_domain(
        model: UserModel,
    ) -> User:
        return User(
            user_id=model.id,
            name=model.name,
            email=Email(model.email),
            password_hash=model.password_hash,
            role=UserRole(model.role),
            status=UserStatus(model.status),
        )
