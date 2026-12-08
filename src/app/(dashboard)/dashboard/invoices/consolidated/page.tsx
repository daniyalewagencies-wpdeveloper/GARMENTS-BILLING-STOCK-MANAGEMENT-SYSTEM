import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { ConsolidatedInvoiceForm } from "@/components/billing/consolidated-invoice-form";

export default async function ConsolidatedInvoicePage(){
  await connection();
  const {supabase,user}=await requireOwner();
  const [customers,brands,links,entries]=await Promise.all([
    supabase.from("customers").select("id,name").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("brands").select("id,name").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("customer_brands").select("customer_id,brand_id").eq("owner_id",user.id),
    supabase.from("daily_entries").select("id,entry_reference,entry_date,subtotal,customer_id,brand_id").eq("owner_id",user.id).eq("status","Unbilled").order("entry_date",{ascending:false}),
  ]);
  const error=customers.error||brands.error||links.error||entries.error;
  return <div><div className="mb-6"><p className="text-sm font-medium text-blue-700">Invoices</p><h1 className="mt-1 text-2xl font-semibold">Create Consolidated Invoice</h1></div>{error?<div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load consolidated invoice data. Apply the database migrations first.</div>:null}<section className="border border-slate-200 bg-white p-4 sm:p-6"><ConsolidatedInvoiceForm customers={(customers.data||[]) as Array<{id:string;name:string}>} brands={(brands.data||[]) as Array<{id:string;name:string}>} links={(links.data||[]) as Array<{customer_id:string;brand_id:string}>} entries={(entries.data||[]) as Array<{id:string;entry_reference:string;entry_date:string;subtotal:number|string;customer_id:string;brand_id:string}>}/></section></div>;
}
