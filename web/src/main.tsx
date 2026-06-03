import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout.tsx";
import { CapabilitiesPage } from "./pages/CapabilitiesPage.tsx";
import { CustomersPage } from "./pages/CustomersPage.tsx";
import { CustomerDetail } from "./pages/CustomerDetail.tsx";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/customers" replace />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/customers/:id" element={<CustomerDetail />} />
          <Route path="/capabilities" element={<CapabilitiesPage />} />
          <Route path="*" element={<Navigate to="/customers" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  </StrictMode>,
);
