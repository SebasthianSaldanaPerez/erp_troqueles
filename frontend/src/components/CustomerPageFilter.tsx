import { useEffect, useState } from "react";
import { Autocomplete, TextField } from "@mui/material";

import { getListPage, type CustomerListItem } from "../api/paginatedListsApi";

interface Props {
  customerId: string;
  onChange: (customerId: string) => void;
}

export default function CustomerPageFilter({ customerId, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<CustomerListItem | null>(null);
  const [options, setOptions] = useState<CustomerListItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!customerId) {
      setSelected(null);
      setSearch("");
    }
  }, [customerId]);

  useEffect(() => {
    if (!open) return;

    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setOptions([]);
    setError(false);

    const timeout = window.setTimeout(async () => {
      try {
        const data = await getListPage<CustomerListItem>(
          "/customers/page", 1, 25, { search }, controller.signal,
        );
        if (active) setOptions(data.items);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [open, search]);

  const value = selected?.id === customerId ? selected : null;
  const visibleOptions = value && !options.some((option) => option.id === value.id)
    ? [value, ...options]
    : options;

  return (
    <Autocomplete
      open={open}
      onOpen={() => { setSearch(""); setOpen(true); }}
      onClose={() => setOpen(false)}
      options={visibleOptions}
      value={value}
      loading={loading}
      filterOptions={(items) => items}
      isOptionEqualToValue={(option, current) => option.id === current.id}
      getOptionLabel={(option) => option.business_name}
      onChange={(_, option) => {
        setSelected(option);
        onChange(option?.id ?? "");
        setSearch("");
      }}
      onInputChange={(_, text, reason) => {
        if (reason === "input" || reason === "clear") setSearch(text.slice(0, 255));
      }}
      noOptionsText={error ? "No se pudieron cargar los clientes" : "No se encontraron clientes"}
      loadingText="Consultando clientes..."
      renderInput={(params) => (
        <TextField
          {...params}
          label="Cliente"
          placeholder="Buscar cliente"
          size="small"
          error={error}
          helperText="Escribe el nombre o RFC para buscar."
        />
      )}
    />
  );
}
