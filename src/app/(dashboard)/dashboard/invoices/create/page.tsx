import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { DirectInvoiceForm } from "@/components/billing/direct-invoice-form";

export default async function CreateInvoicePage(){
  await connection();
  const {supabase,user}=await requireOwner();
  const [customers,brands,links,services,rates]=await Promise.all([
    supabase.from("customers").select("id,name").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("brands").select("id,name").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("customer_brands").select("customer_id,brand_id").eq("owner_id",user.id),
    supabase.from("services").select("id,name,billing_unit,default_rate").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("customer_service_rates").select("customer_id,service_id,rate").eq("owner_id",user.id).eq("is_active",true),
  ]);
  const error=customers.error||brands.error||links.error||services.error||rates.error;
  return <div><div className="mb-6"><p className="text-sm font-medium text-blue-700">Invoices</p><h1 className="mt-1 text-2xl font-semibold">Create Direct Invoice</h1></div>{error?<div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load invoice prerequisites. Apply the database migrations first.</div>:null}<section className="border border-slate-200 bg-white p-4 sm:p-6"><DirectInvoiceForm customers={(customers.data||[]) as Array<{id:string;name:string}>} brands={(brands.data||[]) as Array<{id:string;name:string}>} services={(services.data||[]) as Array<{id:string;name:string;billing_unit:string;default_rate:number|string}>} customerBrands={(links.data||[]) as Array<{customer_id:string;brand_id:string}>} customerRates={(rates.data||[]) as Array<{customer_id:string;service_id:string;rate:number|string}>}/></section></div>;
}
