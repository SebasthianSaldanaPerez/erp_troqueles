import { useEffect, useMemo, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import AddOutlined from "@mui/icons-material/AddOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import AttachFileOutlined from "@mui/icons-material/AttachFileOutlined";
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";
import RestartAltOutlined from "@mui/icons-material/RestartAltOutlined";

import { useNavigate } from "react-router";

import { useAuth } from "../../auth/AuthContext";
import { getCustomer } from "../customers/customersApi";
import { getOrders, type OrderDetail } from "../orders/ordersApi";
import {
  cancelOrderInvoice,
  getInvoices,
  registerOrderInvoice,
  type OrderInvoice,
  type RegisterInvoiceRequest,
} from "../orders/invoicesApi";
import { uploadInvoiceDocument } from "../orders/documentsApi";
import InvoiceDocumentsDialog from "../orders/InvoiceDocumentsDialog";
import RegisterInvoiceDialog from "../orders/RegisterInvoiceDialog";
import { getInvoiceOrderBalances, isOrderBillable } from "../orders/invoiceOrderEligibility";
import CorrectInvoiceDialog from "../orders/CorrectInvoiceDialog";
import InvoiceCorrectionsDialog from "../orders/InvoiceCorrectionsDialog";

type InvoiceWithFiles = {
  invoice: OrderInvoice;
  failedFiles: string[];
};

type PeriodFilter = "this_month" | "previous_month" | "this_year" | "all" | "custom";

function getPeriodBounds(
  period: PeriodFilter,
  customFrom: string,
  customTo: string,
): { from: string; to: string } {
  if (period === "custom") return { from: customFrom, to: customTo };
  if (period === "all") return { from: "", to: "" };

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);

  if (period === "this_year") {
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }

  const offset = period === "previous_month" ? -1 : 0;
  const firstDay = new Date(Date.UTC(year, month - 1 + offset, 1));
  const lastDay = new Date(Date.UTC(firstDay.getUTCFullYear(), firstDay.getUTCMonth() + 1, 0));

  return {
    from: firstDay.toISOString().slice(0, 10),
    to: lastDay.toISOString().slice(0, 10),
  };
}

function formatMoney(value: number, currency: string): string {
  return `${currency} ${value.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string): string {
  const parts = value.slice(0, 10).split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
}

export default function InvoicesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "OPERATOR";

  const [invoices, setInvoices] = useState<OrderInvoice[]>([]);
  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [customerNames, setCustomerNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<PeriodFilter>("this_month");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [customerFilter, setCustomerFilter] = useState("ALL");
  const [currencyFilter, setCurrencyFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");

  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [registerOpen, setRegisterOpen] = useState(false);
  const [documentsTarget, setDocumentsTarget] = useState<OrderInvoice | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderInvoice | null>(null);
  const [correctionTarget, setCorrectionTarget] = useState<OrderInvoice | null>(null);
  const [historyTarget, setHistoryTarget] = useState<OrderInvoice | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [uploadWarning, setUploadWarning] = useState<InvoiceWithFiles | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);

      try {
        const [invoiceData, orderData] = await Promise.all([
          getInvoices(),
          getOrders(),
        ]);
        if (!active) return;

        setInvoices(invoiceData);
        setOrders(orderData);

        const ids = [...new Set(orderData.map((order) => order.customer_id))];
        const customers = await Promise.all(
          ids.map(async (id) => {
            try {
              const customer = await getCustomer(id);
              return [id, customer.business_name] as const;
            } catch {
              return [id, `Cliente ${id.slice(0, 8)}`] as const;
            }
          }),
        );
        if (active) setCustomerNames(Object.fromEntries(customers));
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "No se pudieron cargar las facturas.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    setPage(0);
  }, [search, period, statusFilter, customerFilter, currencyFilter, dateFrom, dateTo, minAmount, maxAmount]);

  const ordersById = Object.fromEntries(orders.map((order) => [order.id, order])) as Record<string, OrderDetail>;
  const selectedOrder = ordersById[selectedOrderId] ?? null;
  const availableOrders = useMemo(() => {
    const balances = getInvoiceOrderBalances(orders, invoices);
    return orders.filter((order) => isOrderBillable(order, balances.get(order.id)));
  }, [orders, invoices]);
  const customers = [...new Set(orders.map((order) => order.customer_id))]
    .sort((a, b) => (customerNames[a] ?? a).localeCompare(customerNames[b] ?? b, "es-MX"));
  const currencies = [...new Set(invoices.map((invoice) => invoice.currency))].sort();

  const range = getPeriodBounds(period, dateFrom, dateTo);
  const searchText = search.trim().toLocaleLowerCase("es-MX");
  const minimum = minAmount.trim() === "" ? null : Number(minAmount);
  const maximum = maxAmount.trim() === "" ? null : Number(maxAmount);

  const filteredInvoices = [...invoices]
    .filter((invoice) => {
      const order = ordersById[invoice.order_id];
      const customer = order?.customer_id ?? "";
      const customerName = customerNames[customer] ?? "";
      const amount = Number(invoice.total);
      const text = `${invoice.folio} ${invoice.id} ${invoice.order_id} ${customerName}`.toLocaleLowerCase("es-MX");

      return (
        (!searchText || text.includes(searchText)) &&
        (statusFilter === "ALL" || invoice.status === statusFilter) &&
        (customerFilter === "ALL" || customer === customerFilter) &&
        (currencyFilter === "ALL" || invoice.currency === currencyFilter) &&
        (!range.from || invoice.invoice_date.slice(0, 10) >= range.from) &&
        (!range.to || invoice.invoice_date.slice(0, 10) <= range.to) &&
        (minimum === null || (!Number.isNaN(minimum) && amount >= minimum)) &&
        (maximum === null || (!Number.isNaN(maximum) && amount <= maximum))
      );
    })
    .sort((a, b) =>
      b.invoice_date.localeCompare(a.invoice_date) || a.folio.localeCompare(b.folio, "es-MX"),
    );

  const activeInvoices = filteredInvoices.filter((invoice) => invoice.status === "REGISTERED");
  const cancelledInvoices = filteredInvoices.filter((invoice) => invoice.status === "CANCELLED");
  const paginatedInvoices = filteredInvoices.slice(page * rowsPerPage, (page + 1) * rowsPerPage);
  const periodLabel = {
    this_month: "Mes actual",
    previous_month: "Mes anterior",
    this_year: "Año actual",
    all: "Todo el historial",
    custom: "Rango personalizado",
  }[period];
  const totalsByCurrency = activeInvoices.reduce<Record<string, number>>((acc, invoice) => {
    acc[invoice.currency] = (acc[invoice.currency] ?? 0) + Number(invoice.total);
    return acc;
  }, {});

  const hasFilters = Boolean(
    period !== "this_month" || search || statusFilter !== "ALL" || customerFilter !== "ALL" ||
    currencyFilter !== "ALL" || dateFrom || dateTo || minAmount || maxAmount,
  );

  function clearFilters(): void {
    setSearch("");
    setPeriod("this_month");
    setStatusFilter("ALL");
    setCustomerFilter("ALL");
    setCurrencyFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setMinAmount("");
    setMaxAmount("");
  }

  async function handleRegister(data: RegisterInvoiceRequest, files: File[]): Promise<void> {
    if (!selectedOrder || !availableOrders.some((order) => order.id === selectedOrder.id)) {
      throw new Error("Selecciona una orden con saldo pendiente de facturar.");
    }

    const created = await registerOrderInvoice(selectedOrder.id, data);
    const newInvoice: OrderInvoice = {
      id: created.id,
      order_id: selectedOrder.id,
      folio: data.folio,
      invoice_date: data.invoice_date,
      total: data.total,
      currency: data.currency,
      status: "REGISTERED",
    };

    setUploadWarning(null);
    setReloadKey((value) => value + 1);

    const failedFiles: string[] = [];
    for (const file of files) {
      try {
        await uploadInvoiceDocument(selectedOrder.id, created.id, file);
      } catch {
        failedFiles.push(file.name);
      }
    }

    if (failedFiles.length > 0) {
      setUploadWarning({ invoice: newInvoice, failedFiles });
      setSuccess(null);
    } else {
      setSuccess(files.length ? "Factura y documentos registrados." : "Factura registrada correctamente.");
    }
  }

  async function handleCancel(): Promise<void> {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    setActionError(null);

    try {
      await cancelOrderInvoice(cancelTarget.id);
      setCancelTarget(null);
      setReloadKey((value) => value + 1);
      setSuccess("Factura cancelada; se conserva en el historial.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No se pudo cancelar la factura.");
    } finally {
      setCancelling(false);
    }
  }

  const selectedDocOrder = documentsTarget ? ordersById[documentsTarget.order_id] : null;
  const canUploadDocuments = Boolean(
    canEdit && documentsTarget?.status === "REGISTERED" && selectedDocOrder?.status !== "CANCELLED",
  );

  return (
    <Box sx={{ width: "100%" }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between", mb: 3 }}>
        <Box>
          <Typography variant="h1">Facturas</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Facturación general de Troqueles Spíndola
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap" }}>
          {canEdit && (
            <Button
              variant="contained"
              startIcon={<AddOutlined />}
              disabled={loading || Boolean(error)}
              onClick={() => {
                setSelectedOrderId("");
                setRegisterOpen(true);
              }}
            >
              Registrar factura
            </Button>
          )}
          <Button variant="outlined" onClick={() => navigate("/orders")}>
            Ver órdenes
          </Button>
        </Stack>
      </Stack>

      <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 2 }}>
          <Typography variant="h2">Resumen de facturación</Typography>
          <Chip size="small" variant="outlined" label={periodLabel} />
        </Stack>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          <Box>
            <Typography variant="body2" color="text.secondary">Facturas vigentes</Typography>
            <Typography variant="h5">{activeInvoices.length}</Typography>
          </Box>
          <Box>
            <Typography variant="body2" color="text.secondary">Facturas canceladas</Typography>
            <Typography variant="h5">{cancelledInvoices.length}</Typography>
          </Box>
          <Box>
            <Typography variant="body2" color="text.secondary">Total facturado vigente, por moneda</Typography>
            {Object.keys(totalsByCurrency).length === 0 ? (
              <Typography variant="h6">Sin facturas vigentes</Typography>
            ) : (
              Object.entries(totalsByCurrency).sort(([a], [b]) => a.localeCompare(b)).map(([currency, amount]) => (
                <Typography key={currency} variant="h6">{formatMoney(amount, currency)}</Typography>
              ))
            )}
          </Box>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>
          Importes y conteos calculados para el periodo y los filtros seleccionados, según la fecha de emisión de la factura.
        </Typography>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
        <Typography variant="h2" sx={{ mb: 2 }}>Filtros de búsqueda</Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 2 }}>
          <TextField select size="small" label="Periodo" value={period} onChange={(event) => setPeriod(event.target.value as PeriodFilter)}>
            <MenuItem value="this_month">Mes actual</MenuItem>
            <MenuItem value="previous_month">Mes anterior</MenuItem>
            <MenuItem value="this_year">Año actual</MenuItem>
            <MenuItem value="all">Todo el historial</MenuItem>
            <MenuItem value="custom">Personalizado</MenuItem>
          </TextField>
          <TextField size="small" label="Buscar folio, orden o cliente" value={search} onChange={(event) => setSearch(event.target.value)} />
          <TextField select size="small" label="Cliente" value={customerFilter} onChange={(event) => setCustomerFilter(event.target.value)}>
            <MenuItem value="ALL">Todos los clientes</MenuItem>
            {customers.map((id) => (
              <MenuItem key={id} value={id}>{customerNames[id] ?? id.slice(0, 8)}</MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="Estado" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <MenuItem value="ALL">Todos</MenuItem>
            <MenuItem value="REGISTERED">Vigentes</MenuItem>
            <MenuItem value="CANCELLED">Canceladas</MenuItem>
          </TextField>
          <TextField select size="small" label="Moneda" value={currencyFilter} onChange={(event) => setCurrencyFilter(event.target.value)}>
            <MenuItem value="ALL">Todas</MenuItem>
            {currencies.map((currency) => <MenuItem key={currency} value={currency}>{currency}</MenuItem>)}
          </TextField>
          {period === "custom" && (
            <>
              <TextField size="small" label="Desde" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
              <TextField size="small" label="Hasta" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
            </>
          )}
          <TextField size="small" label="Importe mínimo" type="number" value={minAmount} onChange={(event) => setMinAmount(event.target.value)} slotProps={{ htmlInput: { min: 0, step: 0.01 } }} />
          <TextField size="small" label="Importe máximo" type="number" value={maxAmount} onChange={(event) => setMaxAmount(event.target.value)} slotProps={{ htmlInput: { min: 0, step: 0.01 } }} />
        </Box>
        <Stack direction="row" spacing={2} sx={{ alignItems: "center", justifyContent: "space-between", mt: 2 }}>
          <Typography variant="body2" color="text.secondary">{filteredInvoices.length} facturas</Typography>
          <Button color="inherit" size="small" startIcon={<RestartAltOutlined />} disabled={!hasFilters} onClick={clearFilters}>
            Limpiar filtros
          </Button>
        </Stack>
      </Paper>

      {error && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => setReloadKey((value) => value + 1)}>Reintentar</Button>}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", p: 5 }}><CircularProgress /></Box>
      ) : !error && (
        <Paper variant="outlined">
          <TableContainer>
            <Table sx={{ minWidth: 850 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Folio / Cliente</TableCell>
                  <TableCell>Orden</TableCell>
                  <TableCell>Fecha</TableCell>
                  <TableCell>Estado</TableCell>
                  <TableCell align="right">Importe</TableCell>
                  <TableCell align="center">Documentos</TableCell>
                  <TableCell align="center">Historial</TableCell>
                  {canEdit && <TableCell align="center">Acciones</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedInvoices.map((invoice) => {
                  const order = ordersById[invoice.order_id];
                  const canChange = canEdit && order?.status !== "CANCELLED";
                  return (
                    <TableRow hover key={invoice.id}>
                      <TableCell>
                        <Typography sx={{ fontWeight: 600, textDecoration: invoice.status === "CANCELLED" ? "line-through" : "none" }}>{invoice.folio}</Typography>
                        <Typography variant="body2" color="text.secondary">{order ? customerNames[order.customer_id] ?? order.customer_id.slice(0, 8) : "Orden no disponible"}</Typography>
                      </TableCell>
                      <TableCell>
                        <Button size="small" endIcon={<OpenInNewOutlined />} onClick={() => navigate(`/orders/${invoice.order_id}`)}>
                          {invoice.order_id.slice(0, 8)}
                        </Button>
                      </TableCell>
                      <TableCell>{formatDate(invoice.invoice_date)}</TableCell>
                      <TableCell><Chip size="small" variant="outlined" color={invoice.status === "REGISTERED" ? "success" : "default"} label={invoice.status === "REGISTERED" ? "Vigente" : "Cancelada"} /></TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{formatMoney(Number(invoice.total), invoice.currency)}</TableCell>
                      <TableCell align="center"><Button size="small" startIcon={<AttachFileOutlined />} onClick={() => setDocumentsTarget(invoice)}>Ver archivos</Button></TableCell>
                      <TableCell align="center">
                        <Button size="small" startIcon={<HistoryOutlined />} onClick={() => setHistoryTarget(invoice)}>
                          Historial
                        </Button>
                      </TableCell>
                      {canEdit && (
                        <TableCell align="center">
                          {invoice.status === "REGISTERED" && canChange && (
                            <Stack direction="row" spacing={1} sx={{ justifyContent: "center" }}>
                              <Button size="small" startIcon={<EditOutlined />} onClick={() => setCorrectionTarget(invoice)}>
                                Corregir
                              </Button>
                              <Button color="error" size="small" onClick={() => { setActionError(null); setCancelTarget(invoice); }}>
                                Cancelar
                              </Button>
                            </Stack>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          {filteredInvoices.length === 0 && <Typography color="text.secondary" sx={{ p: 3 }}>No hay facturas para los filtros seleccionados.</Typography>}
          <TablePagination
            component="div"
            count={filteredInvoices.length}
            page={page}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[10, 25, 50]}
            onPageChange={(_event, newPage) => setPage(newPage)}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(0);
            }}
            labelRowsPerPage="Facturas por página"
            labelDisplayedRows={({ from, to, count }) => `${from}-${to} de ${count}`}
          />
        </Paper>
      )}

      {uploadWarning && (
        <Alert severity="warning" sx={{ mt: 2 }} action={<Button color="inherit" size="small" onClick={() => setDocumentsTarget(uploadWarning.invoice)}>Revisar archivos</Button>} onClose={() => setUploadWarning(null)}>
          La factura «{uploadWarning.invoice.folio}» se registró, pero no se pudo confirmar la subida de: {uploadWarning.failedFiles.join(", ")}. No vuelvas a registrarla; revisa los documentos antes de adjuntarlos de nuevo.
        </Alert>
      )}

      <RegisterInvoiceDialog
        open={registerOpen}
        currency={selectedOrder?.currency ?? "MXN"}
        onClose={() => {
          setRegisterOpen(false);
          setSelectedOrderId("");
        }}
        onConfirm={handleRegister}
        orderSelection={{
          orders: availableOrders,
          invoices,
          customerNames,
          selectedOrderId,
          onSelectOrder: setSelectedOrderId,
        }}
      />

      <CorrectInvoiceDialog
        open={Boolean(correctionTarget)}
        invoice={correctionTarget}
        isOrderPaid={Boolean(correctionTarget && ordersById[correctionTarget.order_id]?.billing_status === "PAID")}
        onClose={() => setCorrectionTarget(null)}
        onSaved={() => {
          setReloadKey((value) => value + 1);
          setSuccess("Corrección registrada correctamente.");
        }}
      />

      <InvoiceCorrectionsDialog
        open={Boolean(historyTarget)}
        invoiceId={historyTarget?.id ?? null}
        invoiceFolio={historyTarget?.folio ?? ""}
        onClose={() => setHistoryTarget(null)}
      />

      <InvoiceDocumentsDialog
        open={Boolean(documentsTarget)}
        orderId={documentsTarget?.order_id ?? ""}
        invoiceId={documentsTarget?.id ?? null}
        invoiceFolio={documentsTarget?.folio ?? ""}
        canUpload={canUploadDocuments}
        onClose={() => setDocumentsTarget(null)}
      />

      <Dialog open={Boolean(cancelTarget)} onClose={() => { if (!cancelling) setCancelTarget(null); }} fullWidth maxWidth="xs">
        <DialogTitle>Cancelar factura</DialogTitle>
        <DialogContent>
          <DialogContentText>¿Deseas cancelar la factura «{cancelTarget?.folio}»? Permanecerá visible en el historial.</DialogContentText>
          {actionError && <Alert severity="error" sx={{ mt: 2 }}>{actionError}</Alert>}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button color="inherit" disabled={cancelling} onClick={() => setCancelTarget(null)}>Volver</Button>
          <Button variant="contained" color="error" disabled={cancelling} onClick={() => void handleCancel()}>{cancelling ? "Cancelando..." : "Confirmar cancelación"}</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(success)} autoHideDuration={3500} onClose={() => setSuccess(null)} message={success} />
    </Box>
  );
}
