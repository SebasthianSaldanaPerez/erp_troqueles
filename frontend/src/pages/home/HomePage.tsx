import { useEffect, useState } from "react";

import {
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";

import RequestQuoteOutlined from "@mui/icons-material/RequestQuoteOutlined";
import Inventory2Outlined from "@mui/icons-material/Inventory2Outlined";
import AttachMoneyOutlined from "@mui/icons-material/AttachMoneyOutlined";
import ReceiptLongOutlined from "@mui/icons-material/ReceiptLongOutlined";

import { useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthContext";

const TIME_ZONE = "America/Mexico_City";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrador",
  OPERATOR: "Operador",
  VIEWER: "Consulta",
};

const quickLinks = [
  {
    label: "Cotizaciones",
    path: "/quotations",
    icon: <RequestQuoteOutlined />,
  },
  {
    label: "Órdenes",
    path: "/orders",
    icon: <Inventory2Outlined />,
  },
  {
    label: "Gastos",
    path: "/expenses",
    icon: <AttachMoneyOutlined />,
  },
  {
    label: "Facturas",
    path: "/invoices",
    icon: <ReceiptLongOutlined />,
  },
];

function getGreeting(date: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat("es-MX", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: TIME_ZONE,
    }).format(date),
  );

  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";

  return "Buenas noches";
}

export default function HomePage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [now, setNow] = useState(new Date());
  const [showLogo, setShowLogo] = useState(true);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 60000);

    return () => window.clearInterval(interval);
  }, []);

  const formattedDate = new Intl.DateTimeFormat("es-MX", {
    dateStyle: "full",
    timeZone: TIME_ZONE,
  }).format(now);

  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          py: 5,
        }}
      >
        <CircularProgress size={30} />
      </Box>
    );
  }

  if (!user) return null;

  return (
    <Stack spacing={3}>
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 3, md: 4 },
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 3,
          }}
        >
          <Box sx={{ flex: 1 }}>
            <Typography
              color="text.secondary"
              sx={{ mb: 1, textTransform: "capitalize" }}
            >
              {formattedDate}
            </Typography>

            <Typography variant="h1" sx={{ mb: 1 }}>
              {getGreeting(now)}, {user.name}
            </Typography>

            <Typography color="text.secondary">
              Troqueles Spíndola
            </Typography>

            <Box sx={{ mt: 4 }}>
              <Typography
                variant="body2"
                color="text.secondary"
              >
                Rol de acceso
              </Typography>

              <Typography sx={{ fontWeight: 600 }}>
                {ROLE_LABELS[user.role] ?? user.role}
              </Typography>
            </Box>
          </Box>

          {showLogo && (
            <Box
              component="img"
              src={`${import.meta.env.BASE_URL}logo_spindola.png`}
              alt="Troqueles Spíndola"
              onError={() => setShowLogo(false)}
              sx={{
                width: { xs: 150, md: 220 },
                maxHeight: 120,
                objectFit: "contain",
              }}
            />
          )}
        </Box>
      </Paper>

      <Box>
        <Typography variant="h2" sx={{ mb: 2 }}>
          Accesos rápidos
        </Typography>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, 1fr)",
              lg: "repeat(4, 1fr)",
            },
            gap: 2,
          }}
        >
          {quickLinks.map((item) => (
            <Button
              key={item.path}
              variant="outlined"
              startIcon={item.icon}
              onClick={() => navigate(item.path)}
              sx={{
                p: 2.5,
                justifyContent: "flex-start",
                textTransform: "none",
                color: "text.primary",
                borderColor: "divider",
              }}
            >
              {item.label}
            </Button>
          ))}
        </Box>
      </Box>
    </Stack>
  );
}