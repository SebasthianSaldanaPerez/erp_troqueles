import { createBrowserRouter } from "react-router";

import AppLayout from "../layout/AppLayout";
import HomePage from "../pages/home/HomePage";
import LoginPage from "../pages/login/LoginPage";
import ProtectedRoute from "../auth/ProtectedRoute";
import AdminRoute from "../auth/AdminRoute";
import CustomersPage from "../pages/customers/CustomersPage";
import CustomerDetailPage
  from "../pages/customers/CustomerDetailPage";
import SuppliersPage
  from "../pages/suppliers/SuppliersPage";
import SupplierDetailPage
  from "../pages/suppliers/SupplierDetailPage";
import QuotationsPage
  from "../pages/quotations/QuotationsPage";
import QuotationDetailPage
  from "../pages/quotations/QuotationDetailPage";
import OrderDetailPage
  from "../pages/orders/OrderDetailPage";
import OrdersPage from "../pages/orders/OrdersPage";
import InvoicesPage from "../pages/invoices/InvoicesPage";
import ExpensesPage from "../pages/expenses/ExpensesPage";
import DocumentsPage from "../pages/documents/DocumentsPage";
import UsersPage from "../pages/users/UsersPage";
  

export const router = createBrowserRouter([
  {
    path: "/login",
    element: <LoginPage />,
  },

  {
    path: "/",
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
      ),
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: "customers",
        element: <CustomersPage />,
      },
      {
        path: "customers/:customerId",
        element: <CustomerDetailPage />,
      },
      {
        path: "suppliers",
        element: <SuppliersPage />,
      },
      {
        path: "suppliers/:supplierId",
        element: <SupplierDetailPage />,
      },
      {
        path: "quotations",
        element: <QuotationsPage />,
      },
      { 
        path: "quotations/:quotationId",
        element: <QuotationDetailPage />,
      },
      {
        path: "orders",
        element: <OrdersPage />,
      },
      {
        path: "orders/:orderId",
        element: <OrderDetailPage />,
      },
      {
        path: "expenses",
        element: <ExpensesPage />,
      },
      {
        path: "invoices",
        element: <InvoicesPage />,
      },
      {
        path: "documents",
        element: <DocumentsPage />,
      },
      {
        path: "users",
        element: (<AdminRoute>
          <UsersPage />
        </AdminRoute>),
      },
    ],
  },
]);