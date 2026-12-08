"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth/owner";
import { parseQuantityUnits, parseRateUnits } from "@/lib/calculations/money";

type BillingRow = {
  serviceId: string;
  quantity: string;
  rate: string;
  rateSource: "customer" | "default" | "override";
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rowsFromForm(formData: FormData): BillingRow[] {
  const raw = formData.get("rows")?.toString();
  if (!raw) throw new Error("Add at least one service row.");
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Add at least one service row.");
  return parsed.map((row) => {
    if (!isRecord(row)) throw new Error("Invalid service row.");
    const serviceId = row.serviceId;
    const quantity = row.quantity;
    const rate = row.rate;
    const rateSource = row.rateSource;
    if (typeof serviceId !== "string" || !serviceId) throw new Error("Service is required.");
    if (typeof quantity !== "string" || parseQuantityUnits(quantity) <= BigInt(0)) {
      throw new Error("Quantity must be positive and have no more than four decimal places.");
    }
    if (typeof rate !== "string") throw new Error("Rate is required.");
    parseRateUnits(rate);
    if (rateSource !== "customer" && rateSource !== "default" && rateSource !== "override") {
      throw new Error("Invalid rate source.");
    }
    return { serviceId, quantity, rate, rateSource };
  });
}

function rpcItems(rows: BillingRow[]) {
  return rows.map((row) => ({
    service_id: row.serviceId,
    quantity: row.quantity,
    rate_source: row.rateSource,
    override_rate: row.rateSource === "override" ? row.rate : null,
  }));
}

export async function saveDailyEntry(formData: FormData) {
  const { supabase } = await requireOwner();
  const customerId = formData.get("customerId")?.toString();
  const brandId = formData.get("brandId")?.toString();
  const entryDate = formData.get("entryDate")?.toString();
  if (!customerId || !brandId || !entryDate) throw new Error("Customer, brand, and entry date are required.");
  const rows = rowsFromForm(formData);
  const { error } = await supabase.rpc("create_daily_entry", {
    p_entry: {
      customer_id: customerId,
      brand_id: brandId,
      entry_date: entryDate,
      stock_lot_id: formData.get("stockLotId")?.toString() || null,
      style_number: formData.get("styleNumber")?.toString() || null,
      external_lot_number: formData.get("externalLotNumber")?.toString() || null,
      notes: formData.get("notes")?.toString() || null,
    },
    p_items: rpcItems(rows),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/daily-entries");
}

export async function saveDraftInvoice(formData: FormData) {
  const { supabase } = await requireOwner();
  const rows = rowsFromForm(formData);
  const { data: invoiceId, error } = await supabase.rpc("save_draft_invoice", {
    p_invoice: {
      customer_id: formData.get("customerId")?.toString() || null,
      brand_id: formData.get("brandId")?.toString() || null,
      invoice_date: formData.get("invoiceDate")?.toString() || new Date().toISOString().slice(0, 10),
      due_date: formData.get("dueDate")?.toString() || null,
      stock_lot_id: formData.get("stockLotId")?.toString() || null,
      style_number: formData.get("styleNumber")?.toString() || null,
      external_lot_number: formData.get("externalLotNumber")?.toString() || null,
      notes: formData.get("notes")?.toString() || null,
    },
    p_items: rpcItems(rows),
    p_daily_entry_ids: null,
    p_duplicate_of: null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/invoices");
  return invoiceId;
}

export async function saveConsolidatedDraft(formData: FormData) {
  const { supabase } = await requireOwner();
  const customerId = formData.get("customerId")?.toString();
  const brandId = formData.get("brandId")?.toString();
  const invoiceDate = formData.get("invoiceDate")?.toString();
  const entryIdsRaw = formData.get("entryIds")?.toString();
  if (!customerId || !brandId || !invoiceDate || !entryIdsRaw) {
    throw new Error("Customer, brand, invoice date, and at least one entry are required.");
  }
  const entryIds = JSON.parse(entryIdsRaw) as string[];
  if (!entryIds.length) throw new Error("Select at least one daily entry.");

  const { data: invoiceId, error } = await supabase.rpc("save_draft_invoice", {
    p_invoice: {
      customer_id: customerId,
      brand_id: brandId,
      invoice_date: invoiceDate,
      stock_lot_id: formData.get("stockLotId")?.toString() || null,
      style_number: formData.get("styleNumber")?.toString() || null,
      external_lot_number: formData.get("externalLotNumber")?.toString() || null,
      notes: formData.get("notes")?.toString() || null,
    },
    p_items: null,
    p_daily_entry_ids: entryIds,
    p_duplicate_of: null,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard/daily-entries");
  return invoiceId;
}

export async function cancelDailyEntry(formData: FormData) {
  const { supabase } = await requireOwner();
  const id=formData.get("entryId")?.toString();
  if(!id) throw new Error("Daily entry ID is required.");
  const {error}=await supabase.rpc("cancel_daily_entry",{p_entry_id:id});
  if(error) throw new Error(error.message);
  revalidatePath("/dashboard/daily-entries");
}

export async function duplicateInvoiceAsDraft(formData: FormData) {
  const { supabase } = await requireOwner();
  const id=formData.get("invoiceId")?.toString();
  if(!id) throw new Error("Invoice ID is required.");
  const {error}=await supabase.rpc("save_draft_invoice",{
    p_invoice:null,p_items:null,p_daily_entry_ids:null,p_duplicate_of:id,
  });
  if(error) throw new Error(error.message);
  revalidatePath("/dashboard/invoices");
}

export async function finalizeInvoice(formData: FormData) {
  const { supabase } = await requireOwner();
  const id=formData.get("invoiceId")?.toString();
  if(!id) throw new Error("Invoice ID is required.");
  const {error}=await supabase.rpc("finalize_invoice",{p_invoice_id:id});
  if(error) throw new Error(error.message);
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard/daily-entries");
}

export async function cancelInvoice(formData: FormData) {
  const { supabase } = await requireOwner();
  const id=formData.get("invoiceId")?.toString();
  const reason=formData.get("reason")?.toString();
  if(!id||!reason) throw new Error("Invoice and cancellation reason are required.");
  const {error}=await supabase.rpc("cancel_invoice",{p_invoice_id:id,p_reason:reason});
  if(error) throw new Error(error.message);
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard/daily-entries");
}
