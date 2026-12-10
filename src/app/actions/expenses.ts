"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth/owner";
import { parseMoneyMinor } from "@/lib/calculations/money";

function validAmount(formData: FormData): string {
  const value = formData.get("amount")?.toString().trim();
  if (!value || !/^\d+(?:\.\d{1,2})?$/.test(value)) {
    throw new Error("Amount must have no more than two decimal places.");
  }
  parseMoneyMinor(value);
  return value;
}

export async function saveExpenseCategory(formData: FormData) {
  const { supabase } = await requireOwner();
  const name = formData.get("name")?.toString();
  const categoryId = formData.get("categoryId")?.toString() || null;
  const isActive = formData.get("isActive")?.toString() !== "0";
  if (!name) throw new Error("Category name is required.");
  const { error } = await supabase.rpc("save_expense_category", {
    p_category_id: categoryId,
    p_name: name,
    p_is_active: isActive,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/expenses");
}

export async function recordExpense(formData: FormData) {
  const { supabase } = await requireOwner();
  const categoryId = formData.get("categoryId")?.toString();
  const expenseDate = formData.get("expenseDate")?.toString();
  const description = formData.get("description")?.toString();
  const paymentMethod = formData.get("paymentMethod")?.toString();
  if (!categoryId || !expenseDate || !description || !paymentMethod) {
    throw new Error("Category, date, description, and payment method are required.");
  }
  const amount = validAmount(formData);
  const idempotencyKey = formData.get("idempotencyKey")?.toString() ||
    `expense:${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`;

  const { error } = await supabase.rpc("record_expense", {
    p_category_id: categoryId,
    p_expense_date: expenseDate,
    p_description: description,
    p_amount: amount,
    p_payment_method: paymentMethod,
    p_reference: formData.get("reference")?.toString() || null,
    p_customer_id: formData.get("customerId")?.toString() || null,
    p_stock_lot_id: formData.get("stockLotId")?.toString() || null,
    p_idempotency_key: idempotencyKey,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/expenses");
  revalidatePath("/dashboard/salaries");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard");
}

export async function reverseExpense(formData: FormData) {
  const { supabase } = await requireOwner();
  const expenseId = formData.get("expenseId")?.toString();
  const reason = formData.get("reason")?.toString();
  if (!expenseId || !reason) throw new Error("Expense and reversal reason are required.");
  const { error } = await supabase.rpc("reverse_expense", {
    p_expense_id: expenseId,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/expenses");
  revalidatePath("/dashboard/salaries");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard");
}
