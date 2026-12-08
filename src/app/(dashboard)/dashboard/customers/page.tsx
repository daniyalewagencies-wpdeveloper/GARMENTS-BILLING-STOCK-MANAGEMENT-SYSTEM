import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { archiveCustomer, saveCustomer } from "@/app/actions/master-data";

export default async function CustomersPage({searchParams}:{searchParams:Promise<{q?:string}>}) {
  await connection();
  const {supabase,user}=await requireOwner();
  const {q=""}=await searchParams;
  let query=supabase.from("customers").select("*").eq("owner_id",user.id).order("name");
  if(q.trim()) query=query.or(`name.ilike.%${q.trim()}%,company_name.ilike.%${q.trim()}%,phone.ilike.%${q.trim()}%`);
  const {data:customers,error}=await query;
  return <div>
    <div className="mb-6 flex items-end justify-between gap-4"><div><p className="text-sm font-medium text-blue-700">Master data</p><h1 className="mt-1 text-2xl font-semibold">Customers</h1></div></div>
    {error?<div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load customers. Apply the database migrations first.</div>:null}
    <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
      <section className="border border-slate-200 bg-white p-5"><h2 className="text-base font-semibold">Add customer</h2><form action={saveCustomer} className="mt-4 space-y-3">
        <input name="name" required placeholder="Customer name" className="h-10 w-full border border-slate-300 px-3 text-sm" />
        <input name="companyName" placeholder="Company name" className="h-10 w-full border border-slate-300 px-3 text-sm" />
        <input name="phone" placeholder="Phone number" className="h-10 w-full border border-slate-300 px-3 text-sm" />
        <input name="email" type="email" placeholder="Email (optional)" className="h-10 w-full border border-slate-300 px-3 text-sm" />
        <textarea name="address" placeholder="Address" className="min-h-20 w-full border border-slate-300 px-3 py-2 text-sm" />
        <input name="openingBalance" type="number" min="0" step="0.01" defaultValue="0" placeholder="Opening balance" className="h-10 w-full border border-slate-300 px-3 text-sm" />
        <input name="openingBalanceDate" type="date" className="h-10 w-full border border-slate-300 px-3 text-sm" />
        <textarea name="notes" placeholder="Notes" className="min-h-16 w-full border border-slate-300 px-3 py-2 text-sm" />
        <button className="h-10 w-full bg-blue-700 text-sm font-semibold text-white" type="submit">Save customer</button>
      </form></section>
      <section className="border border-slate-200 bg-white"><div className="border-b border-slate-200 p-4"><form><input name="q" defaultValue={q} placeholder="Search customers" className="h-10 w-full max-w-sm border border-slate-300 px-3 text-sm" /></form></div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Customer</th><th className="p-3">Phone</th><th className="p-3">Opening balance</th><th className="p-3">Status</th><th className="p-3"></th></tr></thead><tbody>
          {(customers||[]).map((customer)=>{const c=customer as {id:string;name:string;company_name:string|null;phone:string|null;opening_balance:number|string;is_active:boolean}; return <tr key={c.id} className="border-t border-slate-100"><td className="p-3"><p className="font-medium">{c.name}</p>{c.company_name?<p className="text-xs text-slate-500">{c.company_name}</p>:null}</td><td className="p-3">{c.phone||"-"}</td><td className="p-3">Rs. {Number(c.opening_balance).toLocaleString("en-PK")}</td><td className="p-3">{c.is_active?"Active":"Archived"}</td><td className="p-3">{c.is_active?<form action={archiveCustomer}><input type="hidden" name="id" value={c.id}/><button className="text-sm text-red-700" type="submit">Archive</button></form>:null}</td></tr>;})}
          {!customers?.length?<tr><td colSpan={5} className="p-8 text-center text-slate-500">No customers found.</td></tr>:null}
        </tbody></table></div>
      </section>
    </div>
  </div>;
}
