from decimal import Decimal
from uuid import UUID, uuid4

from src.invoices.application.errors import InvoiceNotFoundError
from src.invoices.domain.invoice import InvoiceStatus
from src.invoices.domain.invoice_correction import InvoiceCorrection
from src.invoices.domain.invoice_correction_repository import InvoiceCorrectionRepository
from src.invoices.domain.invoice_repository import InvoiceRepository
from src.orders.domain.order import BillingStatus
from src.orders.domain.order_repository import OrderRepository
from src.shared.application.unit_of_work import UnitOfWork
from src.shared.domain.value_objects.money import Money

from .command import CorrectInvoiceCommand


class CorrectInvoiceHandler:
    def __init__(
        self,
        invoice_repository: InvoiceRepository,
        order_repository: OrderRepository,
        correction_repository: InvoiceCorrectionRepository,
        unit_of_work: UnitOfWork,
    ):
        self._invoice_repository = invoice_repository
        self._order_repository = order_repository
        self._correction_repository = correction_repository
        self._unit_of_work = unit_of_work

    def execute(self, command: CorrectInvoiceCommand) -> UUID:
        reason = command.reason.strip()

        if not reason or len(reason) > 1000:
            raise ValueError("Correction reason must contain 1 to 1000 characters")

        with self._unit_of_work:
            invoice = self._invoice_repository.get_by_id_for_update(command.invoice_id)

            if invoice is None:
                raise InvoiceNotFoundError(
                    f"Invoice {command.invoice_id} was not found"
                )

            order = self._order_repository.get_by_id(invoice.order_id)

            if order is None:
                raise ValueError("Order associated with invoice was not found")

            if invoice.status != InvoiceStatus.REGISTERED:
                raise ValueError("Cancelled invoices cannot be corrected")

            amount_changed = command.total != invoice.total.amount

            if amount_changed and order.billing_status == BillingStatus.PAID:
                raise ValueError(
                    "Invoice amount cannot be corrected after the order is paid"
                )

            new_money = Money(
                amount=command.total,
                currency=invoice.total.currency,
            )

            if amount_changed:
                invoices = self._invoice_repository.list_by_order_id(order.id)
                other_invoices = [
                    current
                    for current in invoices
                    if current.id != invoice.id
                    and current.status == InvoiceStatus.REGISTERED
                ]

                if invoice.total.currency != order.currency or any(
                    current.total.currency != order.currency
                    for current in other_invoices
                ):
                    raise ValueError(
                        "Invoice currencies must match the order currency"
                    )

                other_total = sum(
                    (current.total.amount for current in other_invoices),
                    Decimal("0"),
                )
                updated_invoiced_total = other_total + new_money.amount

                if updated_invoiced_total > order.total.amount:
                    raise ValueError(
                        "Corrected invoice exceeds the remaining order amount"
                    )

            old_folio = invoice.folio
            old_invoice_date = invoice.invoice_date
            old_total = invoice.total.amount

            invoice.correct(
                folio=command.folio,
                invoice_date=command.invoice_date,
                total=new_money,
            )

            correction = InvoiceCorrection(
                id=uuid4(),
                invoice_id=invoice.id,
                old_folio=old_folio,
                new_folio=invoice.folio,
                old_invoice_date=old_invoice_date,
                new_invoice_date=invoice.invoice_date,
                old_total=old_total,
                new_total=invoice.total.amount,
                currency=invoice.total.currency,
                reason=reason,
                corrected_by=command.corrected_by,
            )

            self._invoice_repository.save(invoice)
            self._correction_repository.save(correction)

            if amount_changed:
                order.update_billing_status(
                    Money(
                        amount=updated_invoiced_total,
                        currency=order.currency,
                    )
                )
                self._order_repository.save(order)

            self._unit_of_work.commit()

            return correction.id
