import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { Layout } from "./components/Layout.tsx";
import { CapabilitiesPage } from "./pages/CapabilitiesPage.tsx";
import { UseCasesPage } from "./pages/UseCasesPage.tsx";
import { CustomersPage } from "./pages/CustomersPage.tsx";
import { CustomerWorkspace } from "./pages/CustomerWorkspace.tsx";
import { CrossCustomerPage } from "./pages/CrossCustomerPage.tsx";
import { EmbeddingsPage } from "./pages/EmbeddingsPage.tsx";
import "./index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Navigate to="/customers" replace />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/customers/:id" element={<CustomerWorkspace />} />
            <Route path="/use-cases" element={<UseCasesPage />} />
            <Route path="/capabilities" element={<CapabilitiesPage />} />
            <Route path="/cross-customer" element={<CrossCustomerPage />} />
            <Route path="/embeddings" element={<EmbeddingsPage />} />
            <Route path="*" element={<Navigate to="/customers" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
      <Toaster />
    </QueryClientProvider>
  </StrictMode>,
);
