from typing import Generic, TypeVar

from pydantic import BaseModel

from src.shared.application.list_pages import PageResult


T = TypeVar("T")


class PageResponse(BaseModel, Generic[T]):
    items: list[T]
    page: int
    page_size: int
    total: int
    total_pages: int

    @classmethod
    def from_page(cls, result: PageResult[T]) -> "PageResponse[T]":
        return cls(
            items=result.items,
            page=result.page,
            page_size=result.page_size,
            total=result.total,
            total_pages=result.total_pages,
        )
