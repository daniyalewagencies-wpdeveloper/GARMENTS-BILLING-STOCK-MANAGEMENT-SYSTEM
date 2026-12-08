import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { archiveService,saveService,saveCustomerRate } from "@/app/actions/master-data";

export default async function ServicesPage({searchParams}:{searchParams:Promise<{q?:string}>}) {
  await connection();
  const {supabase,user}=await requireOwner();
  const {q=""}=await searchParams;
  let query=supabase.from("services").select("*").eq("owner_id",user.id).order("name");
  if(q.trim()) query=query.ilike("name",`%${q.trim()}%`);
  const [services,customers,rates]=await Promise.all([
    query,
    supabase.from("customers").select("id,name").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("customer_service_rates").select("customer_id,service_id,rate").eq("owner_id",user.id).eq("is_active",true),
  ]);
  return <div>
    <div className="mb-6"><p className="text-sm font-medium text-blue-700">Master data</p><h1 className="mt-1 text-2xl font-semibold">Services &amp; Rates</h1></div>
    {(services.error||customers.error||rates.error)?<div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load services. Apply the database migrations first.</div>:null}
    <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
      <div className="space-y-6"><section className="border border-slate-200 bg-white p-5"><h2 className="font-semibold">Add service</h2><form action={saveService} className="mt-4 space-y-3"><input name="name" required placeholder="Service name" className="h-10 w-full border border-slate-300 px-3 text-sm"/><textarea name="description" placeholder="Description" className="min-h-16 w-full border border-slate-300 px-3 py-2 text-sm"/><input name="defaultRate" type="number" min="0" step="0.01" required placeholder="Default rate (Rs.)" className="h-10 w-full border border-slate-300 px-3 text-sm"/><select name="billingUnit" className="h-10 w-full border border-slate-300 px-3 text-sm"><option value="pieces">Pieces</option><option value="boriyan">Boriyan</option><option value="pairs">Pairs</option><option value="sets">Sets</option><option value="hours">Hours</option><option value="other">Other</option></select><button type="submit" className="h-10 w-full bg-blue-700 text-sm font-semibold text-white">Save service</button></form></section>
      <section className="border border-slate-200 bg-white p-5"><h2 className="font-semibold">Customer-specific rate</h2><form action={saveCustomerRate} className="mt-4 space-y-3"><select name="customerId" required className="h-10 w-full border border-slate-300 px-3 text-sm"><option value="">Select customer</option>{(customers.data||[]).map((c)=>{const x=c as {id:string;name:string};return <option key={x.id} value={x.id}>{x.name}</option>;})}</select><select name="serviceId" required className="h-10 w-full border border-slate-300 px-3 text-sm"><option value="">Select service</option>{(services.data||[]).map((s)=>{const x=s as {id:string;name:string};return <option key={x.id} value={x.id}>{x.name}</option>;})}</select><input name="rate" type="number" min="0" step="0.01" required placeholder="Customer rate (Rs.)" className="h-10 w-full border border-slate-300 px-3 text-sm"/><button type="submit" className="h-10 w-full border border-blue-700 text-sm font-semibold text-blue-700">Save rate</button></form></section></div>
      <section className="border border-slate-200 bg-white"><div className="border-b border-slate-200 p-4"><form><input name="q" defaultValue={q} placeholder="Search services" className="h-10 w-full max-w-sm border border-slate-300 px-3 text-sm"/></form></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Service</th><th className="p-3">Default rate</th><th className="p-3">Billing unit</th><th className="p-3">Status</th></tr></thead><tbody>{(services.data||[]).map((s)=>{const x=s as {id:string;name:string;description:string|null;default_rate:number|string;billing_unit:string;is_active:boolean};return <tr key={x.id} className="border-t border-slate-100"><td className="p-3"><p className="font-medium">{x.name}</p>{x.description?<p className="text-xs text-slate-500">{x.description}</p>:null}</td><td className="p-3">Rs. {Number(x.default_rate).toLocaleString("en-PK")}</td><td className="p-3">{x.billing_unit}</td><td className="p-3">{x.is_active?<div className="flex items-center gap-3"><span>Active</span><form action={archiveService}><input type="hidden" name="id" value={x.id}/><button type="submit" className="text-red-700">Archive</button></form></div>:"Archived"}</td></tr>;})}{!(services.data||[]).length?<tr><td colSpan={4} className="p-8 text-center text-slate-500">No services found.</td></tr>:null}</tbody></table></div></section>
    </div>
  </div>;
}
