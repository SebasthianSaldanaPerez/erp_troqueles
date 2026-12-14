import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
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
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import AttachFileOutlined from "@mui/icons-material/AttachFileOutlined";

import { useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthContext";
import { getUserDisplay } from "../../api/usersApi";
import { getSuppliers } from "../suppliers/suppliersApi";
import type { Supplier } from "../suppliers/types";
import {
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
  type ExpenseStatus,
  type RegisterExpenseRequest,
  cancelOrderExpense,
} from "../orders/expensesApi";
import {
  getCompanyExpenses,
  registerGeneralExpense,
  type CompanyExpensesPage,
} from "./expensesApi";
import RegisterGeneralExpenseDialog from "./RegisterGeneralExpenseDialog";
import CorrectExpenseDialog from "../orders/CorrectExpenseDialog";
import ExpenseCorrectionsDialog from "../orders/ExpenseCorrectionsDialog";
import type { CompanyExpense } from "./expensesApi";
import ExpenseDocumentsDialog from "../orders/ExpenseDocumentsDialog";
import { uploadExpenseReceipt } from "../orders/documentsApi";

type DocumentTarget = Pick<CompanyExpense, "id" | "description" | "order_id" | "status">;

type UploadWarning = {
  target: DocumentTarget;
  message: string;
};

type ScopeFilter = "ALL" | "ORDER" | "GENERAL";
type PeriodFilter = "MONTH" | "ALL" | "CUSTOM";

function getMonthBounds(): { from: string; to: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = Number(parts.find((x) => x.type === "year")?.value);
  const month = Number(parts.find((x) => x.type === "month")?.value);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    from: `${year}-${String(month).padStart(2, "0")}-01`,
    to: `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
  };
}

function formatMoney(amount: string | number, currency: string): string {
  return `${currency} ${Number(amount).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string): string {
  const parts = value.slice(0, 10).split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("es-MX", {
    timeZone: "America/Mexico_City",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ExpensesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "OPERATOR";
  const [data, setData] = useState<CompanyExpensesPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierError, setSupplierError] = useState<string | null>(null);
  const [userNames, setUserNames] = useState<Record<string, string>>({});

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [scope, setScope] = useState<ScopeFilter>("ALL");
  const [period, setPeriod] = useState<PeriodFilter>("MONTH");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ExpenseStatus | "ALL">("ALL");
  const [category, setCategory] = useState<ExpenseCategory | "ALL">("ALL");
  const [supplierFilter, setSupplierFilter] = useState("");

  const [registerOpen, setRegisterOpen] = useState(false);
  const [expenseForDocuments, setExpenseForDocuments] = useState<DocumentTarget | null>(null);
  const [uploadWarning, setUploadWarning] = useState<UploadWarning | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [expenseToCorrect, setExpenseToCorrect] = useState<CompanyExpense | null>(null);
  const [expenseForHistory, setExpenseForHistory] = useState<CompanyExpense | null>(null);
  const [expenseToCancel, setExpenseToCancel] = useState<CompanyExpense | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadSuppliers(): Promise<void> {
      try {
        const items = await getSuppliers();
        if (active) {
          setSuppliers(items);
          setSupplierError(null);
        }
      } catch {
        if (active) setSupplierError("No se pudieron cargar los proveedores.");
      }
    }
    void loadSuppliers();
    return () => { active = false; };
  }, []);

  const bounds = period === "MONTH"
    ? getMonthBounds()
    : period === "CUSTOM"
      ? { from: dateFrom, to: dateTo }
      : { from: "", to: "" };

  useEffect(() => {
    let active = true;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);

      try {
        const result = await getCompanyExpenses({
          page: page + 1,
          page_size: pageSize,
          scope,
          search,
          date_from: bounds.from,
          date_to: bounds.to,
          status,
          category,
          supplier_id: supplierFilter,
        });

        if (!active) return;

        setData(result);
        const ids = Array.from(new Set(
          result.items.map((expense) => expense.created_by).filter(
            (id): id is string => Boolean(id),
          ),
        ));

        const people = await Promise.all(ids.map(async (id) => {
          try {
            const person = await getUserDisplay(id);
            return { id, name: person.name };
          } catch {
            return { id, name: "Usuario no disponible" };
          }
        }));

        if (!active) return;
        setUserNames(Object.fromEntries(people.map(({ id, name }) => [id, name])));
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "No se pudieron cargar los gastos.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, [page, pageSize, scope, search, bounds.from, bounds.to, status, category, supplierFilter, reloadKey]);

  const supplierNames = Object.fromEntries(
    suppliers.map((supplier) => [supplier.id, supplier.name]),
  );

  async function handleRegister(values: RegisterExpenseRequest, file: File | null): Promise<void> {
    const created = await registerGeneralExpense(values);
    const target: DocumentTarget = {
      id: created.id,
      description: values.description,
      order_id: null,
      status: "REGISTERED",
    };

    if (file) {
      try {
        await uploadExpenseReceipt(created.id, file);
        setSuccess("Gasto general y comprobante registrados correctamente.");
      } catch (err) {
        setUploadWarning({
          target,
          message: err instanceof Error ? err.message : "No se pudo subir el comprobante.",
        });
        setSuccess(null);
      }
    } else {
      setSuccess("Gasto general registrado correctamente.");
    }

    setPage(0);
    setReloadKey((value) => value + 1);
  }

  async function handleCancel(): Promise<void> {
    if (!expenseToCancel || cancelling || expenseToCancel.order_id !== null) return;

    setCancelling(true);
    setCancelError(null);

    try {
      await cancelOrderExpense(expenseToCancel.id);
      setExpenseToCancel(null);
      setPage(0);
      setReloadKey((value) => value + 1);
      setSuccess("Gasto general cancelado correctamente.");
    } catch (err) {
      setCancelError(
        err instanceof Error ? err.message : "No se pudo cancelar el gasto.",
      );
    } finally {
      setCancelling(false);
    }
  }

  function resetPage(): void {
    setPage(0);
  }

  const totals = data?.totals ?? [];

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
        <Box>
          <Typography variant="h1">Gastos</Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
            Consulta gastos de órdenes y gastos operativos de toda la empresa.
          </Typography>
        </Box>
        {canEdit && (
          <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setRegisterOpen(true)}>
            Registrar gasto general
          </Button>
        )}
      </Box>

      {uploadWarning && (
        <Alert
          severity="warning"
          onClose={() => setUploadWarning(null)}
          action={(
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                const current = data?.items.find((item) => item.id === uploadWarning.target.id);
                setExpenseForDocuments(current ?? uploadWarning.target);
                setUploadWarning(null);
              }}
            >
              Ver archivos
            </Button>
          )}
        >
          El gasto «{uploadWarning.target.description}» ya quedó registrado, pero no se confirmó la subida del comprobante. No lo registres otra vez. Consulta sus archivos y, si no aparece, vuelve a adjuntarlo. {uploadWarning.message}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography variant="h2" sx={{ mb: 2 }}>Resumen de gastos vigentes</Typography>
        {totals.length === 0 ? (
          <Typography color="text.secondary" variant="body2">No hay gastos vigentes en el periodo filtrado.</Typography>
        ) : (
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ flexWrap: "wrap" }}>
            {totals.map((total) => (
              <Box key={`${total.scope}-${total.currency}`} sx={{ p: 2, borderRadius: 2, bgcolor: "action.hover", minWidth: 180 }}>
                <Typography color="text.secondary" variant="body2">
                  {total.scope === "GENERAL" ? "Gastos generales" : "Gastos por orden"} · {total.currency}
                </Typography>
                <Typography sx={{ fontSize: 21, fontWeight: 700 }}>
                  {formatMoney(total.amount, total.currency)}
                </Typography>
              </Box>
            ))}
          </Stack>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography variant="h2" sx={{ mb: 2 }}>Filtros</Typography>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
          <TextField
            label="Buscar descripción" value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") { setSearch(searchInput); resetPage(); }
            }}
            fullWidth
          />
          <Button variant="outlined" onClick={() => { setSearch(searchInput); resetPage(); }}>
            Buscar
          </Button>
          <TextField select label="Periodo" value={period}
            onChange={(event) => { setPeriod(event.target.value as PeriodFilter); resetPage(); }}
            sx={{ minWidth: 190 }}>
            <MenuItem value="MONTH">Mes actual</MenuItem>
            <MenuItem value="ALL">Todo el historial</MenuItem>
            <MenuItem value="CUSTOM">Rango personalizado</MenuItem>
          </TextField>
          <TextField select label="Origen" value={scope}
            onChange={(event) => { setScope(event.target.value as ScopeFilter); resetPage(); }}
            sx={{ minWidth: 180 }}>
            <MenuItem value="ALL">Todos</MenuItem>
            <MenuItem value="ORDER">Por orden</MenuItem>
            <MenuItem value="GENERAL">Generales</MenuItem>
          </TextField>
        </Stack>
        {period === "CUSTOM" && (
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 2 }}>
            <TextField label="Desde" type="date" value={dateFrom}
              onChange={(event) => { setDateFrom(event.target.value); resetPage(); }}
              slotProps={{ inputLabel: { shrink: true } }} fullWidth />
            <TextField label="Hasta" type="date" value={dateTo}
              onChange={(event) => { setDateTo(event.target.value); resetPage(); }}
              slotProps={{ inputLabel: { shrink: true } }} fullWidth />
          </Stack>
        )}
        <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
          <TextField select label="Estado" value={status}
            onChange={(event) => { setStatus(event.target.value as ExpenseStatus | "ALL"); resetPage(); }} fullWidth>
            <MenuItem value="ALL">Todos</MenuItem>
            <MenuItem value="REGISTERED">Vigentes</MenuItem>
            <MenuItem value="CANCELLED">Cancelados</MenuItem>
          </TextField>
          <TextField select label="Categoría" value={category}
            onChange={(event) => { setCategory(event.target.value as ExpenseCategory | "ALL"); resetPage(); }} fullWidth>
            <MenuItem value="ALL">Todas</MenuItem>
            {Object.entries(EXPENSE_CATEGORY_LABELS).map(([value, label]) => (
              <MenuItem key={value} value={value}>{label}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Proveedor" value={supplierFilter}
            onChange={(event) => { setSupplierFilter(event.target.value); resetPage(); }} fullWidth>
            <MenuItem value="">Todos</MenuItem>
            {suppliers.map((supplier) => (
              <MenuItem value={supplier.id} key={supplier.id}>{supplier.name}</MenuItem>
            ))}
          </TextField>
        </Stack>
        {supplierError && <Alert severity="warning" sx={{ mt: 2 }}>{supplierError}</Alert>}
      </Paper>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography variant="h2" sx={{ mb: 2 }}>Movimientos registrados</Typography>
        <Divider sx={{ mb: 2 }} />
        {loading ? (
          <Box sx={{ textAlign: "center", py: 4 }}><CircularProgress size={28} /></Box>
        ) : error ? (
          <Alert severity="error" action={
            <Button size="small" color="inherit" onClick={() => setReloadKey((value) => value + 1)}>
              Reintentar
            </Button>
          }>{error}</Alert>
        ) : data?.items.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 3 }}>No hay gastos para los filtros seleccionados.</Typography>
        ) : (
          <TableContainer sx={{ overflowX: "auto" }}>
            <Table sx={{ minWidth: 1040 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Descripción y responsable</TableCell>
                  <TableCell>Fecha del gasto</TableCell>
                  <TableCell>Origen</TableCell>
                  <TableCell>Proveedor</TableCell>
                  <TableCell>Categoría</TableCell>
                  <TableCell>Estado</TableCell>
                  <TableCell align="right">Importe</TableCell>
                  <TableCell align="center">Acciones</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data?.items.map((expense) => (
                  <TableRow key={expense.id} hover>
                    <TableCell>
                      <Typography sx={{ fontWeight: 600 }}>{expense.description}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {expense.created_by ? userNames[expense.created_by] ?? "Consultando..." : "Responsable no registrado"}
                      </Typography>
                      {expense.created_at && (
                        <Typography color="text.secondary" variant="caption">
                          Registrado: {formatDateTime(expense.created_at)}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{formatDate(expense.expense_date)}</TableCell>
                    <TableCell>
                      {expense.order_id ? (
                        <Button size="small" endIcon={<OpenInNewOutlined />}
                          onClick={() => navigate(`/orders/${expense.order_id}`)}>
                          Orden {expense.order_id.slice(0, 8)}
                        </Button>
                      ) : <Chip label="General" size="small" variant="outlined" />}
                    </TableCell>
                    <TableCell>
                      {expense.supplier_id
                        ? supplierNames[expense.supplier_id] ?? "Proveedor no disponible"
                        : "Sin proveedor"}
                    </TableCell>
                    <TableCell>{EXPENSE_CATEGORY_LABELS[expense.category] ?? expense.category}</TableCell>
                    <TableCell>
                      <Chip size="small" variant="outlined"
                        color={expense.status === "CANCELLED" ? "default" : "success"}
                        label={expense.status === "CANCELLED" ? "Cancelado" : "Vigente"}/>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                      {formatMoney(expense.amount, expense.currency)}
                    </TableCell>
                    <TableCell align="center">
                      <Box sx={{ display: "flex", justifyContent: "center", gap: 1, flexWrap: "wrap" }}>
                        <Button
                          size="small"
                          startIcon={<AttachFileOutlined />}
                          onClick={() => setExpenseForDocuments(expense)}
                        >
                          Ver archivos
                        </Button>
                        <Button
                          size="small"
                          startIcon={<HistoryOutlined />}
                          onClick={() => setExpenseForHistory(expense)}
                        >
                          Historial
                        </Button>
                        {canEdit && expense.status === "REGISTERED" && (
                          <Button
                            size="small"
                            startIcon={<EditOutlined />}
                            onClick={() => setExpenseToCorrect(expense)}
                          >
                            Corregir
                          </Button>
                        )}
                        {canEdit && expense.order_id === null && expense.status === "REGISTERED" && (
                          <Button
                            size="small"
                            color="error"
                            onClick={() => {
                              setCancelError(null);
                              setExpenseToCancel(expense);
                            }}
                          >
                            Cancelar
                          </Button>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        <TablePagination
          component="div"
          count={data?.total ?? 0}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={pageSize}
          onRowsPerPageChange={(event) => {
            setPageSize(Number(event.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50]}
          labelRowsPerPage="Registros por página"
        />
      </Paper>

      <CorrectExpenseDialog
        open={Boolean(expenseToCorrect)}
        expense={expenseToCorrect}
        suppliers={suppliers}
        onClose={() => setExpenseToCorrect(null)}
        onSaved={() => {
          setExpenseToCorrect(null);
          setPage(0);
          setReloadKey((value) => value + 1);
          setSuccess("Gasto corregido correctamente.");
        }}
      />

      <ExpenseCorrectionsDialog
        open={Boolean(expenseForHistory)}
        expenseId={expenseForHistory?.id ?? null}
        expenseDescription={expenseForHistory?.description ?? ""}
        onClose={() => setExpenseForHistory(null)}
      />

      <ExpenseDocumentsDialog
        key={expenseForDocuments?.id ?? "no-expense"}
        open={Boolean(expenseForDocuments)}
        expenseId={expenseForDocuments?.id ?? null}
        expenseDescription={expenseForDocuments?.description ?? ""}
        canUpload={canEdit && expenseForDocuments?.order_id === null && expenseForDocuments?.status === "REGISTERED"}
        onClose={() => setExpenseForDocuments(null)}
      />

      <RegisterGeneralExpenseDialog
        open={registerOpen}
        suppliers={suppliers}
        onClose={() => setRegisterOpen(false)}
        onConfirm={handleRegister}
      />

      <Dialog
        open={Boolean(expenseToCancel)}
        onClose={() => {
          if (!cancelling) setExpenseToCancel(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Cancelar gasto general</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Deseas cancelar «{expenseToCancel?.description}»? El gasto continuará
            en el historial, pero dejará de formar parte de los totales vigentes.
          </DialogContentText>
          {cancelError && (
            <Alert severity="error" sx={{ mt: 2 }}>{cancelError}</Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            color="inherit"
            disabled={cancelling}
            onClick={() => setExpenseToCancel(null)}
          >
            Volver
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={cancelling}
            onClick={() => void handleCancel()}
          >
            {cancelling ? "Cancelando..." : "Confirmar cancelación"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(success)} autoHideDuration={3500}
        onClose={() => setSuccess(null)} message={success} />
    </Box>
  );
}
