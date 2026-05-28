import { apiClient } from "./client";

export async function getInvoices(params = {}) {
  const { data } = await apiClient.get("/api/v1/invoices", { params });
  return data;
}

export async function getQuarterReport(year, quarter) {
  const { data } = await apiClient.get("/api/v1/reports/quarter", {
    params: { year, quarter },
  });
  return data;
}

export async function updateInvoice(invoiceId, payload) {
  const { data } = await apiClient.patch(`/api/v1/invoices/${invoiceId}`, payload);
  return data;
}
