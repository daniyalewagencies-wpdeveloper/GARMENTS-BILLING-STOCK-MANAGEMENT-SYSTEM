"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth/owner";

export async function receiveStock(formData: FormData) {
  const { supabase } = await requireOwner();
  const customerId = formData.get("customerId")?.toString();
  const brandId = formData.get("brandId")?.toString();
  const receivingDate = formData.get("receivingDate")?.toString();
  const quantity = Number(formData.get("quantity"));
  if (!customerId || !brandId || !receivingDate) throw new Error("Customer, brand, and receiving date are required.");
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Received quantity must be a positive whole number.");

  const idempotencyKey = formData.get("idempotencyKey")?.toString() || crypto.randomUUID();
  const { error } = await supabase.rpc("receive_stock", {
    p_customer_id: customerId,
    p_brand_id: brandId,
    p_receiving_date: receivingDate,
    p_received_quantity: quantity,
    p_external_lot_number: formData.get("externalLotNumber")?.toString() || null,
    p_style_number: formData.get("styleNumber")?.toString() || null,
    p_clothing_description: formData.get("clothingDescription")?.toString() || null,
    p_notes: formData.get("notes")?.toString() || null,
    p_idempotency_key: idempotencyKey,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/stock");
  revalidatePath("/dashboard/stock/lots");
  revalidatePath("/dashboard/stock/history");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/reports");
}

export async function recordStockUsage(formData: FormData) {
  const { supabase } = await requireOwner();
  const lotId = formData.get("lotId")?.toString();
  const usageDate = formData.get("usageDate")?.toString();
  const quantity = Number(formData.get("quantity"));
  if (!lotId || !usageDate) throw new Error("Stock lot and usage date are required.");
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Used quantity must be a positive whole number.");

  const { error } = await supabase.rpc("record_stock_usage", {
    p_lot_id: lotId,
    p_usage_date: usageDate,
    p_quantity: quantity,
    p_notes: formData.get("notes")?.toString() || null,
    p_idempotency_key: crypto.randomUUID(),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/stock");
  revalidatePath("/dashboard/stock/lots");
  revalidatePath("/dashboard/stock/history");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/reports");
}
