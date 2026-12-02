import { useEffect, useState } from "react";

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from "@mui/material";

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}

export default function RejectQuotationDialog({
  open,
  onClose,
  onConfirm,
}: Props) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason("");
      setError(null);
    }
  }, [open]);

  async function handleSubmit() {
    const cleanReason = reason.trim();

    if (!cleanReason) {
      setError(
        "Debes indicar el motivo del rechazo.",
      );
      return;
    }

    if (cleanReason.length > 1000) {
      setError(
        "El motivo no puede superar los 1000 caracteres.",
      );
      return;
    }

    if (saving) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await onConfirm(cleanReason);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo registrar el rechazo.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!saving) {
          onClose();
        }
      }}
      fullWidth
      maxWidth="sm"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <DialogTitle>
          Rechazar cotización
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <DialogContentText>
              Indica por qué el cliente rechazó
              esta cotización. El motivo quedará
              guardado en su historial.
            </DialogContentText>

            {error && (
              <Alert severity="error">
                {error}
              </Alert>
            )}

            <TextField
              label="Motivo del rechazo"
              value={reason}
              onChange={(event) =>
                setReason(event.target.value)
              }
              multiline
              minRows={4}
              required
              fullWidth
              disabled={saving}
              placeholder="Ej. El cliente solicitó modificar las dimensiones del troquel."
              slotProps={{
                htmlInput: {
                  maxLength: 1000,
                },
              }}
              helperText={`${reason.length}/1000 caracteres`}
            />
          </Stack>
        </DialogContent>

        <DialogActions
          sx={{
            p: 3,
            pt: 1,
          }}
        >
          <Button
            onClick={onClose}
            color="inherit"
            disabled={saving}
          >
            Volver
          </Button>

          <Button
            type="submit"
            variant="contained"
            color="error"
            disabled={saving || !reason.trim()}
          >
            {saving
              ? "Registrando..."
              : "Confirmar rechazo"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}