from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from typing import TypeVar
from zoneinfo import ZoneInfo

from sqlalchemy import Numeric, String, case, cast, func, or_, select
from sqlalchemy.orm import Session

from src.infrastructure.database.models.customer_model import CustomerModel
from src.infrastructure.database.models.supplier_model import SupplierModel
from src.infrastructure.database.models.quotation_model import QuotationModel, QuotationItemModel
from src.infrastructure.database.models.order_model import OrderModel, OrderItemModel
from src.shared.application.list_pages import (
    CustomerListItem,
    OrderListItem,
    PageQuery,
    PageResult,
    QuotationListItem,
    SupplierListItem,
)


T = TypeVar("T")


class SQLAlchemyListReader:

    def __init__(self, session: Session):
        self._session = session

    def _page(self, statement, query: PageQuery, row_type: type[T], *ordering) -> PageResult[T]:
        total = self._session.scalar(
            select(func.count()).select_from(statement.order_by(None).subquery())
        ) or 0

        rows = self._session.execute(
            statement.order_by(*ordering)
            .offset(query.offset)
            .limit(query.page_size)
        ).mappings().all()

        return PageResult(
            items=[row_type(**row) for row in rows],
            page=query.page,
            page_size=query.page_size,
            total=total,
        )

    def _catalog_page(self, model, name, row_type: type[T], query: PageQuery) -> PageResult[T]:
        statement = select(
            model.id,
            name,
            model.status,
            model.rfc,
            model.contact_name,
            model.phone,
            model.email,
        )

        term = (query.search or "").strip()
        if term:
            statement = statement.where(or_(
                name.icontains(term, autoescape=True),
                model.rfc.icontains(term, autoescape=True),
                model.contact_name.icontains(term, autoescape=True),
                model.email.icontains(term, autoescape=True),
            ))

        if query.status is not None:
            statement = statement.where(model.status == query.status)

        return self._page(
            statement,
            query,
            row_type,
            case((model.status == "ACTIVE", 0), else_=1),
            func.lower(name).asc(),
            model.id.asc(),
        )

    def list_customers(self, query: PageQuery) -> PageResult[CustomerListItem]:
        return self._catalog_page(
            CustomerModel, CustomerModel.business_name, CustomerListItem, query
        )

    def list_suppliers(self, query: PageQuery) -> PageResult[SupplierListItem]:
        return self._catalog_page(
            SupplierModel, SupplierModel.name, SupplierListItem, query
        )

    def _financial_page(self, model, item, parent_id, row_type: type[T], query: PageQuery, include_billing: bool) -> PageResult[T]:
        sums = (
            select(
                parent_id.label("parent_id"),
                func.sum(item.quantity * item.unit_price).label("subtotal"),
            )
            .group_by(parent_id)
            .subquery()
        )

        subtotal = cast(func.coalesce(sums.c.subtotal, Decimal("0")), Numeric(38, 2))
        tax = cast(subtotal * model.tax_rate / Decimal("100"), Numeric(38, 6))
        total = subtotal + tax

        columns = [
            model.id,
            model.customer_id,
            CustomerModel.business_name.label("customer_name"),
            model.status,
            model.currency,
            model.created_at,
            subtotal.label("subtotal"),
            tax.label("tax"),
            total.label("total"),
        ]

        if include_billing:
            columns.append(model.billing_status)

        statement = (
            select(*columns)
            .select_from(model)
            .outerjoin(CustomerModel, CustomerModel.id == model.customer_id)
            .outerjoin(sums, sums.c.parent_id == model.id)
        )

        term = (query.search or "").strip()
        if term:
            statement = statement.where(or_(
                cast(model.id, String).icontains(term, autoescape=True),
                cast(model.customer_id, String).icontains(term, autoescape=True),
                CustomerModel.business_name.icontains(term, autoescape=True),
            ))

        if query.customer_id is not None:
            statement = statement.where(model.customer_id == query.customer_id)

        if query.status is not None:
            statement = statement.where(model.status == query.status)

        if include_billing and query.billing_status is not None:
            statement = statement.where(model.billing_status == query.billing_status)

        mexico = ZoneInfo("America/Mexico_City")

        if query.date_from is not None:
            start = datetime.combine(query.date_from, time.min, tzinfo=mexico)
            statement = statement.where(model.created_at >= start.astimezone(timezone.utc))

        if query.date_to is not None:
            if query.date_to < date.max:
                end = datetime.combine(query.date_to + timedelta(days=1), time.min, tzinfo=mexico)
                statement = statement.where(model.created_at < end.astimezone(timezone.utc))
            else:
                statement = statement.where(model.created_at.is_not(None))

        if query.min_total is not None:
            statement = statement.where(total >= query.min_total)

        if query.max_total is not None:
            statement = statement.where(total <= query.max_total)

        return self._page(
            statement,
            query,
            row_type,
            model.created_at.desc().nulls_last(),
            model.id.desc(),
        )

    def list_quotations(self, query: PageQuery) -> PageResult[QuotationListItem]:
        return self._financial_page(
            QuotationModel,
            QuotationItemModel,
            QuotationItemModel.quotation_id,
            QuotationListItem,
            query,
            False,
        )

    def list_orders(self, query: PageQuery) -> PageResult[OrderListItem]:
        return self._financial_page(
            OrderModel,
            OrderItemModel,
            OrderItemModel.order_id,
            OrderListItem,
            query,
            True,
        )
