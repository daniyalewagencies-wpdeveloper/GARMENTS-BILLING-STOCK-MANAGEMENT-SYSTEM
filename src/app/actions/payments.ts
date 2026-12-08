"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth/owner";
import { parseMoneyMinor } from "@/lib/calculations/money";

function decimalText(formData: FormData, key: string): string {
  const value = formData.get(key)?.toString().trim();
  if (!value) throw new Error("Amount is required.");
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    throw new Error("Amount must have no more than two decimal places.");
  }
  parseMoneyMinor(value);
  return value;
}

export async function postCustomerPayment(formData: FormData) {
  const { supabase } = await requireOwner();
  const customerId = formData.get("customerId")?.toString();
  const amount = decimalText(formData, "amount");
  const paymentDate = formData.get("paymentDate")?.toString();
  const paymentMethod = formData.get("paymentMethod")?.toString();
  const reference = formData.get("reference")?.toString() || null;
  const invoiceId = formData.get("invoiceId")?.toString() || null;
  const idempotencyKey = formData.get("idempotencyKey")?.toString() ||
    `payment:${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`;

  if (!customerId || !paymentDate || !paymentMethod) {
    throw new Error("Customer, date, amount, and payment method are required.");
  }

  const { error } = await supabase.rpc("record_customer_payment", {
    p_customer_id: customerId,
    p_amount: amount,
    p_payment_date: paymentDate,
    p_payment_method: paymentMethod,
    p_reference: reference,
    p_invoice_id: invoiceId,
    p_idempotency_key: idempotencyKey,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/ledger");
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard");
}

export async function applyCustomerCredit(formData: FormData) {
  const { supabase } = await requireOwner();
  const customerId = formData.get("customerId")?.toString();
  const invoiceId = formData.get("invoiceId")?.toString();
  const amount = decimalText(formData, "amount");
  const idempotencyKey = formData.get("idempotencyKey")?.toString() ||
    `credit:${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`;
  if (!customerId || !invoiceId) throw new Error("Customer and invoice are required.");

  const { error } = await supabase.rpc("apply_customer_credit", {
    p_customer_id: customerId,
    p_invoice_id: invoiceId,
    p_amount: amount,
    p_idempotency_key: idempotencyKey,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/ledger");
  revalidatePath("/dashboard/invoices");
}

export async function reverseCustomerPayment(formData: FormData) {
  const { supabase } = await requireOwner();
  const paymentId = formData.get("paymentId")?.toString();
  const reason = formData.get("reason")?.toString();
  if (!paymentId || !reason) throw new Error("Payment and reversal reason are required.");
  const { error } = await supabase.rpc("reverse_customer_payment", {
    p_payment_id: paymentId,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/ledger");
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard");
}

export async function postCustomerOpeningBalance(formData: FormData) {
  const { supabase } = await requireOwner();
  const customerId = formData.get("customerId")?.toString();
  const amount = decimalText(formData, "amount");
  const entryDate = formData.get("entryDate")?.toString();
  if (!customerId || !entryDate) throw new Error("Customer and opening balance date are required.");
  const { error } = await supabase.rpc("post_customer_opening_balance", {
    p_customer_id: customerId,
    p_amount: amount,
    p_entry_date: entryDate,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/ledger");
  revalidatePath("/dashboard/customers");
  revalidatePath("/dashboard");
}
