import { useEffect, useState } from "react";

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
  Divider,
  Paper,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";

import AddOutlined from "@mui/icons-material/AddOutlined";
import AttachFileOutlined from "@mui/icons-material/AttachFileOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";

import { getUserDisplay } from "../../api/usersApi";
import { formatDateTime } from "../../utils/formatDateTime";
import { getSupplier, getSuppliers } from "../suppliers/suppliersApi";
import type { Supplier } from "../suppliers/types";

import {
  EXPENSE_CATEGORY_LABELS,
  cancelOrderExpense,
  getOrderExpenses,
  registerOrderExpense,
  type ExpenseCategory,
  type OrderExpense,
  type RegisterExpenseRequest,
} from "./expensesApi";

import RegisterExpenseDialog from "./RegisterExpenseDialog";
import ExpenseDocumentsDialog from "./ExpenseDocumentsDialog";
import { uploadExpenseDocument } from "./documentsApi";
import CorrectExpenseDialog from "./CorrectExpenseDialog";
import ExpenseCorrectionsDialog from "./ExpenseCorrectionsDialog";

interface Props {
  orderId: string;
  currency: string;
  canEdit: boolean;
  onChanged?: () => void;
}

function formatAmount(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatExpenseDate(value: string): string {
  const datePart = value.slice(0, 10);
  const parts = datePart.split("-");

  if (parts.length !== 3) return value;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

export default function OrderExpensesSection({
  orderId,
  currency,
  canEdit,
  onChanged,
}: Props) {
  const [expenses, setExpenses] = useState<OrderExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [suppliersLoading, setSuppliersLoading] = useState(true);
  const [suppliersError, setSuppliersError] = useState<string | null>(null);
  const [suppliersReloadKey, setSuppliersReloadKey] = useState(0);
  const [additionalSupplierNames, setAdditionalSupplierNames] =
    useState<Record<string, string>>({});
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [expenseForDocuments, setExpenseForDocuments] = useState<OrderExpense | null>(null);
  const [expenseToCorrect, setExpenseToCorrect] = useState<OrderExpense | null>(null);
  const [expenseForHistory, setExpenseForHistory] = useState<OrderExpense | null>(null);
  const [expenseToCancel, setExpenseToCancel] =
    useState<OrderExpense | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [registrationWarning, setRegistrationWarning] = useState<{
    expenseId: string;
    description: string;
    detail: string;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadExpenses() {
      setLoading(true);
      setError(null);

      try {
        const data = await getOrderExpenses(orderId);
        if (!active) return;

        setExpenses(
          [...data].sort((a, b) =>
            b.expense_date.localeCompare(a.expense_date),
          ),
        );
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar los gastos.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadExpenses();

    return () => {
      active = false;
    };
  }, [orderId, reloadKey]);

  useEffect(() => {
    let active = true;

    async function loadSuppliers() {
      setSuppliersLoading(true);
      setSuppliersError(null);

      try {
        const data = await getSuppliers();
        if (active) setSuppliers(data);
      } catch {
        if (active) {
          setSuppliersError("No se pudieron cargar los proveedores.");
          setSuppliers([]);
        }
      } finally {
        if (active) setSuppliersLoading(false);
      }
    }

    void loadSuppliers();

    return () => {
      active = false;
    };
  }, [suppliersReloadKey]);

  useEffect(() => {
    let active = true;

    const userIds = [
      ...new Set(
        expenses
          .map((expense) => expense.created_by)
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    async function loadUserNames() {
      const resolved = await Promise.all(
        userIds.map(async (id) => {
          try {
            const user = await getUserDisplay(id);
            return { id, name: user.name };
          } catch {
            return { id, name: "Usuario no disponible" };
          }
        }),
      );

      if (!active) return;

      setUserNames(
        Object.fromEntries(resolved.map(({ id, name }) => [id, name])),
      );
    }

    void loadUserNames();

    return () => {
      active = false;
    };
  }, [expenses]);

  useEffect(() => {
    if (suppliersLoading) return;

    let active = true;
    const knownIds = new Set(suppliers.map((supplier) => supplier.id));
    const missingIds = [
      ...new Set(
        expenses
          .map((expense) => expense.supplier_id)
          .filter(
            (id): id is string => Boolean(id) && !knownIds.has(id as string),
          ),
      ),
    ];

    async function loadMissingSuppliers() {
      const resolved = await Promise.all(
        missingIds.map(async (id) => {
          try {
            const supplier = await getSupplier(id);
            return { id, name: supplier.name };
          } catch {
            return { id, name: "Proveedor no disponible" };
          }
        }),
      );

      if (!active) return;

      setAdditionalSupplierNames(
        Object.fromEntries(resolved.map(({ id, name }) => [id, name])),
      );
    }

    void loadMissingSuppliers();

    return () => {
      active = false;
    };
  }, [expenses, suppliers, suppliersLoading]);

  const supplierNames: Record<string, string> = {
    ...additionalSupplierNames,
    ...Object.fromEntries(suppliers.map((supplier) => [supplier.id, supplier.name])),
  };

  const activeExpenses = expenses.filter(
    (expense) => expense.status !== "CANCELLED",
  );

  const activeInOrderCurrency = activeExpenses.filter(
    (expense) => expense.currency === currency,
  );

  const total = activeInOrderCurrency.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0,
  );

  const hasOtherCurrencies = activeExpenses.some(
    (expense) => expense.currency !== currency,
  );

  async function handleRegister(
    data: RegisterExpenseRequest,
    file: File | null,
  ): Promise<void> {
    const registered = await registerOrderExpense(orderId, data);
    setReloadKey((value) => value + 1);
    onChanged?.();
    setRegistrationWarning(null);

    if (!file) {
      setSuccessMessage("Gasto registrado correctamente.");
      return;
    }

    try {
      await uploadExpenseDocument(orderId, registered.id, file);
      setSuccessMessage("Gasto registrado y comprobante adjuntado correctamente.");
    } catch (err) {
      setSuccessMessage(null);
      setRegistrationWarning({
        expenseId: registered.id,
        description: data.description,
        detail: err instanceof Error ? err.message : "Error al subir el archivo",
      });
    }
  }

  async function handleCancel(): Promise<void> {
    if (!expenseToCancel || cancelling) return;

    setCancelling(true);
    setActionError(null);

    try {
      await cancelOrderExpense(expenseToCancel.id);
      setExpenseToCancel(null);
      setReloadKey((value) => value + 1);
      onChanged?.();
      setSuccessMessage("Gasto cancelado correctamente.");
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "No se pudo cancelar el gasto.",
      );
    } finally {
      setCancelling(false);
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 3, mt: 3, width: "100%" }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography variant="h2">Gastos de la orden</Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
            {activeExpenses.length} gastos vigentes de {expenses.length} registrados
          </Typography>
        </Box>

        {canEdit && (
          <Button
            startIcon={<AddOutlined />}
            variant="contained"
            onClick={() => setCreateOpen(true)}
          >
            Registrar gasto
          </Button>
        )}
      </Box>

      <Divider sx={{ my: 2 }} />

      {registrationWarning && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          onClose={() => setRegistrationWarning(null)}
          action={
            <Button
              size="small"
              color="inherit"
              disabled={!expenses.some((expense) => expense.id === registrationWarning.expenseId)}
              onClick={() => {
                const expense = expenses.find(
                  (item) => item.id === registrationWarning.expenseId,
                );
                if (expense) {
                  setExpenseForDocuments(expense);
                  setRegistrationWarning(null);
                }
              }}
            >
              Ver archivos
            </Button>
          }
        >
          El gasto «{registrationWarning.description}» se registró correctamente, pero su
          comprobante no pudo adjuntarse ({registrationWarning.detail}). No registres
          otra vez el mismo gasto: abre sus archivos para subir el comprobante.
        </Alert>
      )}

      {hasOtherCurrencies && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Hay gastos en otras monedas. El total mostrado solamente suma los
          gastos en {currency}; no se aplica conversión cambiaria.
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : error ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => setReloadKey((value) => value + 1)}
            >
              Reintentar
            </Button>
          }
        >
          {error}
        </Alert>
      ) : expenses.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 2 }}>
          Esta orden todavía no tiene gastos registrados.
        </Typography>
      ) : (
        <TableContainer sx={{ overflowX: "auto" }}>
          <Table sx={{ minWidth: 1040 }}>
            <TableHead>
              <TableRow>
                <TableCell>Descripción</TableCell>
                <TableCell>Proveedor</TableCell>
                <TableCell>Categoría</TableCell>
                <TableCell>Fecha del gasto</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell align="right">Importe</TableCell>
                <TableCell align="center">Comprobantes</TableCell>
                <TableCell align="center">Acciones</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {expenses.map((expense) => (
                <TableRow key={expense.id} hover>
                  <TableCell sx={{ minWidth: 230 }}>
                    <Typography
                      sx={{
                        fontWeight: expense.status === "CANCELLED" ? 400 : 500,
                        textDecoration:
                          expense.status === "CANCELLED"
                            ? "line-through"
                            : "none",
                      }}
                    >
                      {expense.description}
                    </Typography>

                    {expense.notes && (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 0.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                      >
                        {expense.notes}
                      </Typography>
                    )}

                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mt: 1 }}
                    >
                      Registrado por: {expense.created_by
                        ? userNames[expense.created_by] ?? "Consultando..."
                        : "No registrado"}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Fecha de registro: {formatDateTime(expense.created_at)}
                    </Typography>
                  </TableCell>

                  <TableCell sx={{ minWidth: 160 }}>
                    {expense.supplier_id
                      ? supplierNames[expense.supplier_id] ??
                        (suppliersLoading ? "Consultando..." : "Proveedor no disponible")
                      : "Sin proveedor"}
                  </TableCell>

                  <TableCell>
                    {EXPENSE_CATEGORY_LABELS[expense.category as ExpenseCategory] ??
                      expense.category}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {formatExpenseDate(expense.expense_date)}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant="outlined"
                      label={expense.status === "CANCELLED" ? "Cancelado" : "Vigente"}
                      color={expense.status === "CANCELLED" ? "default" : "success"}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {formatAmount(Number(expense.amount), expense.currency)}
                  </TableCell>
                  <TableCell align="center">
                    <Button
                      size="small"
                      startIcon={<AttachFileOutlined />}
                      onClick={() => setExpenseForDocuments(expense)}
                    >
                      Ver archivos
                    </Button>
                  </TableCell>
                  <TableCell align="center">
                    <Box sx={{ display: "flex", justifyContent: "center", gap: 1, flexWrap: "wrap" }}>
                      <Button
                        size="small"
                        startIcon={<HistoryOutlined />}
                        onClick={() => setExpenseForHistory(expense)}
                      >
                        Historial
                      </Button>
                      {canEdit && expense.status === "REGISTERED" && (
                        <>
                          <Button
                            size="small"
                            startIcon={<EditOutlined />}
                            onClick={() => setExpenseToCorrect(expense)}
                          >
                            Corregir
                          </Button>
                          <Button
                            size="small"
                            color="error"
                            onClick={() => {
                              setActionError(null);
                              setExpenseToCancel(expense);
                            }}
                          >
                            Cancelar
                          </Button>
                        </>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Divider sx={{ my: 2 }} />

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Typography sx={{ fontWeight: 600 }}>Total de gastos vigentes</Typography>
        <Typography sx={{ fontWeight: 700, fontSize: 20 }}>
          {formatAmount(total, currency)}
        </Typography>
      </Box>

      <CorrectExpenseDialog
        open={Boolean(expenseToCorrect)}
        expense={expenseToCorrect}
        suppliers={suppliers}
        onClose={() => setExpenseToCorrect(null)}
        onSaved={() => {
          setExpenseToCorrect(null);
          setReloadKey((value) => value + 1);
          onChanged?.();
          setSuccessMessage("Gasto corregido correctamente.");
        }}
      />

      <ExpenseCorrectionsDialog
        open={Boolean(expenseForHistory)}
        expenseId={expenseForHistory?.id ?? null}
        expenseDescription={expenseForHistory?.description ?? ""}
        onClose={() => setExpenseForHistory(null)}
      />

      <ExpenseDocumentsDialog
        open={Boolean(expenseForDocuments)}
        orderId={orderId}
        expenseId={expenseForDocuments?.id ?? null}
        expenseDescription={expenseForDocuments?.description ?? ""}
        canUpload={canEdit && expenseForDocuments?.status === "REGISTERED"}
        onClose={() => setExpenseForDocuments(null)}
      />

      <RegisterExpenseDialog
        open={createOpen}
        currency={currency}
        suppliers={suppliers}
        suppliersLoading={suppliersLoading}
        suppliersError={suppliersError}
        onRetrySuppliers={() => setSuppliersReloadKey((value) => value + 1)}
        onClose={() => setCreateOpen(false)}
        onConfirm={handleRegister}
      />

      <Dialog
        open={Boolean(expenseToCancel)}
        onClose={() => {
          if (!cancelling) setExpenseToCancel(null);
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Cancelar gasto</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Quieres cancelar el gasto «{expenseToCancel?.description}»?
            Permanecerá visible en el historial, pero dejará de sumarse al total.
          </DialogContentText>
          {actionError && <Alert severity="error" sx={{ mt: 2 }}>{actionError}</Alert>}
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

      <Snackbar
        open={Boolean(successMessage)}
        autoHideDuration={3500}
        onClose={() => setSuccessMessage(null)}
        message={successMessage}
      />
    </Paper>
  );
}
