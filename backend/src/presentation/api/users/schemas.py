from pydantic import BaseModel, Field, SecretStr

from src.users.domain.user import UserRole


class CreateUserRequest(BaseModel):
    name: str
    email: str
    password: str
    role: UserRole


class CreateUserResponse(BaseModel):
    id: str


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    status: str


class UserPageResponse(BaseModel):
    items: list[UserResponse]
    page: int
    page_size: int
    total: int
    total_pages: int


class ChangeUserRoleRequest(BaseModel):
    role: UserRole


class UserDisplayResponse(BaseModel):
    id: str
    name: str


class UpdateUserProfileRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: str = Field(min_length=1, max_length=255)

class ResetUserPasswordRequest(BaseModel):
    new_password: SecretStr
