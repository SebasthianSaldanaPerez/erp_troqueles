import { useState } from "react";

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";

import { archiveDocument, type OrderDocument } from "./documentsApi";

interface Props {
  document: OrderDocument;
  onClose: () => void;
  onArchived: () => void;
}

export default function ArchiveDocumentDialog({
  document,
  onClose,
  onArchived,
}: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleArchive(): Promise<void> {
    if (saving || document.status !== "ACTIVE") return;

    setSaving(true);
    setError(null);

    try {
      await archiveDocument(document.id);
      onArchived();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo archivar el documento.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={() => { if (!saving) onClose(); }}
    >
      <DialogTitle>Archivar documento</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
            {document.filename}
          </Typography>
          <Typography>
            El archivo se marcará como archivado. No se eliminará y podrás seguir consultándolo y descargándolo.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button color="inherit" disabled={saving} onClick={onClose}>Cancelar</Button>
        <Button
          variant="contained"
          disabled={saving || document.status !== "ACTIVE"}
          onClick={() => void handleArchive()}
        >
          {saving ? "Archivando..." : "Archivar"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
