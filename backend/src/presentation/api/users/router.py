from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from src.users.application.reset_user_password.command import ResetUserPasswordCommand
from src.users.application.reset_user_password.handler import ResetUserPasswordHandler
from src.users.application.update_user_profile.command import UpdateUserProfileCommand
from src.users.application.update_user_profile.handler import UpdateUserProfileHandler
from src.users.application.list_users_page.handler import ListUsersPageHandler
from src.users.application.list_users_page.query import ListUsersPageQuery
from src.presentation.api.dependencies import (
    get_db,
    get_user_repository,
)
from src.presentation.api.security import require_roles
from src.presentation.api.users.mappers import user_to_response
from src.presentation.api.users.schemas import (
    ChangeUserRoleRequest,
    CreateUserRequest,
    CreateUserResponse,
    ResetUserPasswordRequest,
    UpdateUserProfileRequest,
    UserDisplayResponse,
    UserPageResponse,
    UserResponse,
)
from uuid import UUID

from src.users.application.change_user_role.command import (
    ChangeUserRoleCommand,
)
from src.users.application.change_user_role.handler import (
    ChangeUserRoleHandler,
)
from src.users.application.deactivate_user.command import (
    DeactivateUserCommand,
)
from src.users.application.deactivate_user.handler import (
    DeactivateUserHandler,
)
from src.users.application.reactivate_user.command import (
    ReactivateUserCommand,
)
from src.users.application.reactivate_user.handler import (
    ReactivateUserHandler,
)
from src.users.application.errors import (
    UserAdministrationForbiddenError,
    UserEmailAlreadyExistsError,
    UserNotFoundError,
)
from src.users.application.create_user.command import (
    CreateUserCommand,
)
from src.users.application.create_user.handler import (
    CreateUserHandler,
)
from src.users.application.errors import (
    UserEmailAlreadyExistsError,
)
from src.users.application.list_users.handler import (
    ListUsersHandler,
)
from src.users.application.list_users.query import (
    ListUsersQuery,
)
from src.users.domain.user import User, UserRole, UserStatus
from src.users.infrastructure.argon2_password_hasher import (
    Argon2PasswordHasher,
)
from src.users.infrastructure.sqlalchemy_user_repository import (
    SQLAlchemyUserRepository,
)



router = APIRouter(
    prefix="/users",
    tags=["Users"],
)

@router.get(
    "",
    response_model=list[UserResponse],
)
def list_users(
    repository: SQLAlchemyUserRepository = Depends(
        get_user_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
        )
    ),
) -> list[UserResponse]:
    handler = ListUsersHandler(repository)

    users = handler.execute(
        ListUsersQuery()
    )

    return [
        user_to_response(user)
        for user in users
    ]

@router.post(
    "",
    response_model=CreateUserResponse,
    status_code=201,
)
def create_user(
    request: CreateUserRequest,
    db: Session = Depends(get_db),
    repository: SQLAlchemyUserRepository = Depends(
        get_user_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
        )
    ),
) -> CreateUserResponse:
    handler = CreateUserHandler(
        repository=repository,
        password_hasher=Argon2PasswordHasher(),
    )

    try:
        user_id = handler.execute(
            CreateUserCommand(
                name=request.name,
                email=request.email,
                password=request.password,
                role=request.role,
            )
        )

        db.commit()

    except UserEmailAlreadyExistsError as error:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="User email already exists",
        ) from error

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except Exception:
        db.rollback()
        raise

    return CreateUserResponse(
        id=str(user_id),
    )

@router.patch(
    "/{user_id}/deactivate",
    status_code=204,
)
def deactivate_user(
    user_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(UserRole.ADMIN)
    ),
) -> None:
    handler = DeactivateUserHandler(
        SQLAlchemyUserRepository(db)
    )

    try:
        handler.execute(
            DeactivateUserCommand(
                user_id=user_id,
                actor_id=current_user.id,
            )
        )

        db.commit()

    except UserAdministrationForbiddenError as error:
        db.rollback()

        raise HTTPException(
            status_code=403,
            detail=str(error),
        ) from error

    except UserNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="User not found",
        ) from error

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except Exception:
        db.rollback()
        raise


@router.patch(
    "/{user_id}/reactivate",
    status_code=204,
)
def reactivate_user(
    user_id: UUID,
    db: Session = Depends(get_db),
    repository: SQLAlchemyUserRepository = Depends(
        get_user_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
        )
    ),
) -> None:
    handler = ReactivateUserHandler(
        repository
    )

    try:
        handler.execute(
            ReactivateUserCommand(
                user_id=user_id,
            )
        )

        db.commit()

    except UserNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="User not found",
        ) from error

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except Exception:
        db.rollback()
        raise
    
@router.patch(
    "/{user_id}/role",
    status_code=204,
)
def change_user_role(
    user_id: UUID,
    request: ChangeUserRoleRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(UserRole.ADMIN)
    ),
) -> None:
    handler = ChangeUserRoleHandler(
        SQLAlchemyUserRepository(db)
    )

    try:
        handler.execute(
            ChangeUserRoleCommand(
                user_id=user_id,
                new_role=request.role,
                actor_id=current_user.id,
            )
        )

        db.commit()

    except UserAdministrationForbiddenError as error:
        db.rollback()

        raise HTTPException(
            status_code=403,
            detail=str(error),
        ) from error

    except UserNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="User not found",
        ) from error

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except Exception:
        db.rollback()
        raise


@router.get(
    "/{user_id}/display",
    response_model=UserDisplayResponse,
)
def get_user_display(
    user_id: UUID,
    repository: SQLAlchemyUserRepository = Depends(
        get_user_repository
    ),
    current_user: User = Depends(
        require_roles(
            UserRole.ADMIN,
            UserRole.OPERATOR,
            UserRole.VIEWER,
        )
    ),
) -> UserDisplayResponse:
    user = repository.get_by_id(user_id)

    if user is None:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    return UserDisplayResponse(
        id=str(user.id),
        name=user.name,
    )

@router.get(
    "/page",
    response_model=UserPageResponse,
)
def list_users_page(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    search: str | None = Query(None, max_length=255),
    role: UserRole | None = Query(None),
    status: UserStatus | None = Query(None),
    repository: SQLAlchemyUserRepository = Depends(
        get_user_repository
    ),
    current_user: User = Depends(
        require_roles(UserRole.ADMIN)
    ),
) -> UserPageResponse:
    handler = ListUsersPageHandler(repository)

    users, total = handler.execute(
        ListUsersPageQuery(
            page=page,
            page_size=page_size,
            search=search,
            role=role,
            status=status,
        )
    )

    return UserPageResponse(
        items=[user_to_response(user) for user in users],
        page=page,
        page_size=page_size,
        total=total,
        total_pages=(total + page_size - 1) // page_size,
    )

@router.patch(
    "/{user_id}/profile",
    status_code=204,
)
def update_user_profile(
    user_id: UUID,
    request: UpdateUserProfileRequest,
    db: Session = Depends(get_db),
    repository: SQLAlchemyUserRepository = Depends(
        get_user_repository
    ),
    current_user: User = Depends(
        require_roles(UserRole.ADMIN)
    ),
) -> None:
    handler = UpdateUserProfileHandler(repository)

    try:
        handler.execute(
            UpdateUserProfileCommand(
                user_id=user_id,
                name=request.name,
                email=request.email,
            )
        )

        db.commit()

    except UserNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="User not found",
        ) from error

    except UserEmailAlreadyExistsError as error:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="User email already exists",
        ) from error

    except IntegrityError as error:
        db.rollback()

        sqlstate = (
            getattr(error.orig, "sqlstate", None)
            or getattr(error.orig, "pgcode", None)
        )

        table_name = getattr(
            getattr(error.orig, "diag", None),
            "table_name",
            None,
        )

        if sqlstate == "23505" and table_name == "users":
            raise HTTPException(
                status_code=409,
                detail="User email already exists",
            ) from error

        raise

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except Exception:
        db.rollback()
        raise


@router.patch(
    "/{user_id}/password",
    status_code=204,
)
def reset_user_password(
    user_id: UUID,
    request: ResetUserPasswordRequest,
    db: Session = Depends(get_db),
    repository: SQLAlchemyUserRepository = Depends(
        get_user_repository
    ),
    current_user: User = Depends(
        require_roles(UserRole.ADMIN)
    ),
) -> None:
    handler = ResetUserPasswordHandler(
        repository=repository,
        password_hasher=Argon2PasswordHasher(),
    )

    try:
        handler.execute(
            ResetUserPasswordCommand(
                user_id=user_id,
                new_password=request.new_password.get_secret_value(),
            )
        )

        db.commit()

    except UserNotFoundError as error:
        db.rollback()

        raise HTTPException(
            status_code=404,
            detail="User not found",
        ) from error

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except Exception:
        db.rollback()
        raise


