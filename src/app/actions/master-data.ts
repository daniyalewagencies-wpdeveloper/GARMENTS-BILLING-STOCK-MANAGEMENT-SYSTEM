"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth/owner";

function code(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export async function saveCustomer(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const id = formData.get("id")?.toString() || null;
  const openingBalance = Number(formData.get("openingBalance") || 0);
  const payload = {
    owner_id: user.id,
    name: formData.get("name")?.toString().trim(),
    company_name: formData.get("companyName")?.toString().trim() || null,
    phone: formData.get("phone")?.toString().trim() || null,
    email: formData.get("email")?.toString().trim() || null,
    address: formData.get("address")?.toString().trim() || null,
    opening_balance: Number.isFinite(openingBalance) && openingBalance >= 0 ? openingBalance : 0,
    opening_balance_date: formData.get("openingBalanceDate")?.toString() || null,
    notes: formData.get("notes")?.toString().trim() || null,
  };
  if (!payload.name) throw new Error("Customer name is required.");

  const result = id
    ? await supabase.from("customers").update(payload).eq("id", id).eq("owner_id", user.id).select().single()
    : await supabase.from("customers").insert({ ...payload, customer_code: code("CUS") }).select().single();
  if (result.error) throw new Error(result.error.message);
  revalidatePath("/dashboard/customers");
}

export async function archiveCustomer(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const id = formData.get("id")?.toString();
  if (!id) throw new Error("Customer ID is required.");
  const { error } = await supabase.from("customers").update({ is_active: false }).eq("id", id).eq("owner_id", user.id);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/customers");
}

export async function saveBrand(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const id = formData.get("id")?.toString() || null;
  const payload = {
    owner_id: user.id,
    name: formData.get("name")?.toString().trim(),
    description: formData.get("description")?.toString().trim() || null,
  };
  if (!payload.name) throw new Error("Brand name is required.");
  const result = id
    ? await supabase.from("brands").update(payload).eq("id", id).eq("owner_id", user.id).select().single()
    : await supabase.from("brands").insert({ ...payload, brand_code: code("BRD") }).select().single();
  if (result.error) throw new Error(result.error.message);
  revalidatePath("/dashboard/brands");
}

export async function saveCustomerBrand(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const customerId = formData.get("customerId")?.toString();
  const brandId = formData.get("brandId")?.toString();
  if (!customerId || !brandId) throw new Error("Customer and brand are required.");
  const { error } = await supabase.from("customer_brands").upsert({ owner_id: user.id, customer_id: customerId, brand_id: brandId }, { onConflict: "owner_id,customer_id,brand_id" });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/brands");
}

export async function saveService(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const id = formData.get("id")?.toString() || null;
  const defaultRate = Number(formData.get("defaultRate") || 0);
  const billingUnit = formData.get("billingUnit")?.toString() || "pieces";
  const payload = {
    owner_id: user.id,
    name: formData.get("name")?.toString().trim(),
    description: formData.get("description")?.toString().trim() || null,
    default_rate: Number.isFinite(defaultRate) && defaultRate >= 0 ? defaultRate : 0,
    billing_unit: billingUnit,
  };
  if (!payload.name) throw new Error("Service name is required.");
  const result = id
    ? await supabase.from("services").update(payload).eq("id", id).eq("owner_id", user.id).select().single()
    : await supabase.from("services").insert({ ...payload, service_code: code("SRV") }).select().single();
  if (result.error) throw new Error(result.error.message);
  revalidatePath("/dashboard/services");
}

export async function archiveBrand(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const id = formData.get("id")?.toString();
  if (!id) throw new Error("Brand ID is required.");
  const { error } = await supabase.from("brands").update({ is_active:false }).eq("id",id).eq("owner_id",user.id);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/brands");
}

export async function archiveService(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const id = formData.get("id")?.toString();
  if (!id) throw new Error("Service ID is required.");
  const { error } = await supabase.from("services").update({ is_active:false }).eq("id",id).eq("owner_id",user.id);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/services");
}

export async function saveCustomerRate(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const customerId = formData.get("customerId")?.toString();
  const serviceId = formData.get("serviceId")?.toString();
  const rate = Number(formData.get("rate") || 0);
  if (!customerId || !serviceId) throw new Error("Customer and service are required.");
  if (!Number.isFinite(rate) || rate < 0) throw new Error("Rate must be zero or greater.");
  const { error } = await supabase.from("customer_service_rates").upsert({ owner_id: user.id, customer_id: customerId, service_id: serviceId, rate, is_active: true }, { onConflict: "owner_id,customer_id,service_id" });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/services");
}
