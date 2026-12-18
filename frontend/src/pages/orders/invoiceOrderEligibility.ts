import type { OrderDetail } from "./ordersApi";
import type { OrderInvoice } from "./invoicesApi";

export interface InvoiceOrderBalance {
  total: number;
  invoiced: number;
  remainingCents: number;
  valid: boolean;
}

function parseCents(value: string | number, truncate: boolean): number | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (!match) return null;

  const fraction = match[2] ?? "";
  if (!truncate && /[1-9]/.test(fraction.slice(2))) return null;

  const cents = Number(match[1] + fraction.padEnd(2, "0").slice(0, 2));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function getInvoiceOrderBalances(
  orders: OrderDetail[],
  invoices: OrderInvoice[],
): Map<string, InvoiceOrderBalance> {
  const balances = new Map<string, InvoiceOrderBalance>();
  const currencies = new Map<string, string>();

  for (const order of orders) {
    const total = Number(order.total);
    const totalCents = parseCents(order.total, true);

    currencies.set(order.id, order.currency);
    balances.set(order.id, {
      total,
      invoiced: 0,
      remainingCents: totalCents ?? 0,
      valid: totalCents !== null,
    });
  }

  const invoicedCentsByOrder = new Map<string, number>();

  for (const invoice of invoices) {
    if (invoice.status !== "REGISTERED") continue;

    const balance = balances.get(invoice.order_id);
    if (!balance) continue;

    const cents = parseCents(invoice.total, false);

    if (invoice.currency !== currencies.get(invoice.order_id) || cents === null) {
      balance.valid = false;
      continue;
    }

    const invoicedCents = (invoicedCentsByOrder.get(invoice.order_id) ?? 0) + cents;
    if (!Number.isSafeInteger(invoicedCents)) {
      balance.valid = false;
      continue;
    }

    invoicedCentsByOrder.set(invoice.order_id, invoicedCents);
  }

  for (const [orderId, balance] of balances) {
    const invoicedCents = invoicedCentsByOrder.get(orderId) ?? 0;
    balance.invoiced = invoicedCents / 100;
    balance.remainingCents = Math.max(0, balance.remainingCents - invoicedCents);
  }

  return balances;
}

export function isOrderBillable(
  order: OrderDetail,
  balance: InvoiceOrderBalance | undefined,
): boolean {
  return (
    order.status !== "CANCELLED" &&
    (order.billing_status === "NOT_INVOICED" ||
      order.billing_status === "PARTIALLY_INVOICED") &&
    balance?.valid === true &&
    balance.remainingCents > 0
  );
}
