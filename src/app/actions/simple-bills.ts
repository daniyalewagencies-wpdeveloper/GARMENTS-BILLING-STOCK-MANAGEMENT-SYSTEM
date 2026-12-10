"use server";
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth/owner";
import { validateJobs } from "@/lib/billing/simple-bill";

export async function saveSimpleBill(input: {id:string;date:string;jobs:unknown}) {
  const {supabase,user}=await requireOwner();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.id)) throw new Error("Invalid bill ID.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error("Enter a valid date.");
  const validated=validateJobs(input.jobs);
  const customerIds=[...new Set(validated.flatMap(j=>j.customerId?[j.customerId]:[]))];
  const customers=customerIds.length?await supabase.from("customers").select("id,name").eq("owner_id",user.id).in("id",customerIds):null;
  if(customers?.error || (customers && customers.data?.length!==customerIds.length))throw new Error("One or more selected customers are unavailable.");
  const jobs=validated.map(j=>({...j,customerName:j.customerId?customers?.data?.find(c=>c.id===j.customerId)?.name:undefined}));
  const {data:settings,error:settingsError}=await supabase.from("business_settings").select("business_name").eq("owner_id",user.id).maybeSingle();
  if (settingsError) throw new Error("Business settings could not be loaded.");
  const record={id:input.id,owner_id:user.id,bill_date:input.date,business_name:settings?.business_name?.trim()||"Rashid Press",jobs};
  // One atomic immutable insert. A repeat of the same ID is safe after a lost response.
  const {error}=await supabase.from("simple_bills").insert(record);
  if (error) {
    if(error.code!=="23505") throw new Error(error.code==="PGRST205"?"Quick billing database setup is pending (migration 009).":error.message);
    const existing=await supabase.from("simple_bills").select("id,bill_date,jobs").eq("owner_id",user.id).eq("id",input.id).maybeSingle();
    if(existing.error || !existing.data || existing.data.bill_date!==input.date || JSON.stringify(validateJobs(existing.data.jobs).map(j=>({...j,customerName:undefined})))!==JSON.stringify(validated.map(j=>({...j,customerName:undefined})))) throw new Error("This bill ID already exists with different details.");
  }
  revalidatePath("/dashboard/simple-bills");
  revalidatePath("/dashboard");
  return input.id;
}

export async function voidSimpleBill(formData:FormData) {
  const {supabase,user}=await requireOwner();
  const id=String(formData.get("id")||"");
  const reason=String(formData.get("reason")||"").trim();
  if(!reason||reason.length>500)throw new Error("Enter a reason for voiding this bill (max 500 characters).");
  const {error}=await supabase.from("simple_bills").update({status:"Voided",void_reason:reason,voided_at:new Date().toISOString()}).eq("owner_id",user.id).eq("id",id).eq("status","Active").select("id").single();
  if(error)throw new Error("Unable to void bill. It may already be voided or unavailable.");
  revalidatePath("/dashboard/simple-bills");revalidatePath(`/dashboard/simple-bills/${id}`);revalidatePath("/dashboard");revalidatePath("/dashboard/reports");
}
