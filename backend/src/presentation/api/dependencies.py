from collections.abc import Generator

from fastapi import Depends
from sqlalchemy.orm import Session

from src.expenses.infrastructure.sqlalchemy_expense_correction_repository import SQLAlchemyExpenseCorrectionRepository
from src.invoices.infrastructure.sqlalchemy_invoice_correction_repository import SQLAlchemyInvoiceCorrectionRepository
from src.customers.infrastructure.sqlalchemy_customer_repository import (
    SQLAlchemyCustomerRepository,
)
from src.documents.infrastructure.sqlalchemy_linked_document_archiver import (
    SQLAlchemyLinkedDocumentArchiver,
)
from src.infrastructure.database.session import SessionLocal
from src.suppliers.infrastructure.sqlalchemy_supplier_repository import (
    SQLAlchemySupplierRepository,
)
from src.quotations.infrastructure.sqlalchemy_quotation_repository import (
    SQLAlchemyQuotationRepository,
)
from src.orders.infrastructure.sqlalchemy_order_repository import (
    SQLAlchemyOrderRepository,
)
from src.expenses.infrastructure.sqlalchemy_expense_repository import (
    SQLAlchemyExpenseRepository,
)
from src.invoices.infrastructure.sqlalchemy_invoice_repository import (
    SQLAlchemyInvoiceRepository,
)
from src.orders.infrastructure.sqlalchemy_order_revision_repository import (
    SQLAlchemyOrderRevisionRepository,
)
from src.documents.infrastructure.local_file_storage import LocalFileStorage
from src.documents.infrastructure.sqlalchemy_document_repository import (
    SQLAlchemyDocumentRepository,
)

from src.users.infrastructure.sqlalchemy_user_repository import (
    SQLAlchemyUserRepository,
)
from src.quotations.infrastructure.sqlalchemy_quotation_rejection_repository import (
    SQLAlchemyQuotationRejectionRepository,
)
from src.quotations.infrastructure.sqlalchemy_quotation_cancellation_repository import (
    SQLAlchemyQuotationCancellationRepository,
)

from src.orders.infrastructure.sqlalchemy_order_cancellation_repository import (
    SQLAlchemyOrderCancellationRepository,
)

def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


def get_customer_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyCustomerRepository:
    return SQLAlchemyCustomerRepository(db)

def get_supplier_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemySupplierRepository:
    return SQLAlchemySupplierRepository(db)

def get_quotation_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyQuotationRepository:
    return SQLAlchemyQuotationRepository(db)

def get_order_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyOrderRepository:
    return SQLAlchemyOrderRepository(db)

def get_expense_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyExpenseRepository:
    return SQLAlchemyExpenseRepository(db)

def get_invoice_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyInvoiceRepository:
    return SQLAlchemyInvoiceRepository(db)

def get_order_revision_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyOrderRevisionRepository:
    return SQLAlchemyOrderRevisionRepository(db)

def get_document_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyDocumentRepository:
    return SQLAlchemyDocumentRepository(db)


def get_file_storage() -> LocalFileStorage:
    return LocalFileStorage()

def get_user_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyUserRepository:
    return SQLAlchemyUserRepository(db)

def get_quotation_rejection_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyQuotationRejectionRepository:
    return SQLAlchemyQuotationRejectionRepository(db)

def get_quotation_cancellation_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyQuotationCancellationRepository:
    return SQLAlchemyQuotationCancellationRepository(db)

def get_order_cancellation_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyOrderCancellationRepository:
    return SQLAlchemyOrderCancellationRepository(db)

def get_invoice_correction_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyInvoiceCorrectionRepository:
    return SQLAlchemyInvoiceCorrectionRepository(db)

def get_expense_correction_repository(
    db: Session = Depends(get_db),
) -> SQLAlchemyExpenseCorrectionRepository:
    return SQLAlchemyExpenseCorrectionRepository(db)

def get_linked_document_archiver(
    db: Session = Depends(get_db),
) -> SQLAlchemyLinkedDocumentArchiver:
    return SQLAlchemyLinkedDocumentArchiver(db)
