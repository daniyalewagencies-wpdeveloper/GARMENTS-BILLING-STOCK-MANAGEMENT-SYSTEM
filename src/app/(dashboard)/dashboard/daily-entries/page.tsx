import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { DailyEntryForm } from "@/components/billing/daily-entry-form";
import { cancelDailyEntry } from "@/app/actions/billing";

export default async function DailyEntriesPage(){
  await connection();
  const {supabase,user}=await requireOwner();
  const [entries,customers,brands,links,services,rates]=await Promise.all([
    supabase.from("daily_entries").select("*,daily_entry_items(*)").eq("owner_id",user.id).order("entry_date",{ascending:false}),
    supabase.from("customers").select("id,name").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("brands").select("id,name").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("customer_brands").select("customer_id,brand_id").eq("owner_id",user.id),
    supabase.from("services").select("id,name,billing_unit,default_rate").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("customer_service_rates").select("customer_id,service_id,rate").eq("owner_id",user.id).eq("is_active",true),
  ]);
  const error=entries.error||customers.error||brands.error||links.error||services.error||rates.error;
  return <div><div className="mb-6"><p className="text-sm font-medium text-blue-700">Billing</p><h1 className="mt-1 text-2xl font-semibold">Daily Billing Entries</h1></div>{error?<div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load daily entry data. Apply the database migrations first.</div>:null}
  <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]"><section className="border border-slate-200 bg-white p-5"><h2 className="mb-4 font-semibold">Add daily entry</h2><DailyEntryForm customers={(customers.data||[]) as Array<{id:string;name:string}>} brands={(brands.data||[]) as Array<{id:string;name:string}>} services={(services.data||[]) as Array<{id:string;name:string;billing_unit:string;default_rate:number|string}>} links={(links.data||[]) as Array<{customer_id:string;brand_id:string}>} rates={(rates.data||[]) as Array<{customer_id:string;service_id:string;rate:number|string}>}/></section>
  <section className="border border-slate-200 bg-white overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Reference</th><th className="p-3">Date</th><th className="p-3">Status</th><th className="p-3">Subtotal</th><th className="p-3">Rows</th></tr></thead><tbody>{((entries.data||[]) as Array<{id:string;entry_reference:string;entry_date:string;status:string;subtotal:number|string;daily_entry_items:Array<unknown>}>).map(e=><tr key={e.id} className="border-t border-slate-100"><td className="p-3 font-medium">{e.entry_reference}</td><td className="p-3">{e.entry_date}</td><td className="p-3">{e.status}{e.status==='Unbilled'?<form action={cancelDailyEntry} className="mt-1"><input type="hidden" name="entryId" value={e.id}/><button type="submit" className="text-xs text-red-700">Cancel</button></form>:null}</td><td className="p-3">Rs. {Number(e.subtotal).toLocaleString('en-PK',{minimumFractionDigits:2})}</td><td className="p-3">{e.daily_entry_items?.length||0}</td></tr>)}{!(entries.data||[]).length?<tr><td colSpan={5} className="p-8 text-center text-slate-500">No daily entries found.</td></tr>:null}</tbody></table></section></div></div>;
}
