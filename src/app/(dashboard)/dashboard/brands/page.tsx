import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { archiveBrand,saveBrand,saveCustomerBrand } from "@/app/actions/master-data";

export default async function BrandsPage({searchParams}:{searchParams:Promise<{q?:string}>}) {
  await connection();
  const {supabase,user}=await requireOwner();
  const {q=""}=await searchParams;
  let brandsQuery=supabase.from("brands").select("*").eq("owner_id",user.id).order("name");
  if(q.trim()) brandsQuery=brandsQuery.ilike("name",`%${q.trim()}%`);
  const [brandsResult,customersResult,linksResult]=await Promise.all([
    brandsQuery,
    supabase.from("customers").select("id,name").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("customer_brands").select("customer_id,brand_id").eq("owner_id",user.id),
  ]);
  return <div>
    <div className="mb-6"><p className="text-sm font-medium text-blue-700">Master data</p><h1 className="mt-1 text-2xl font-semibold">Brands</h1></div>
    {(brandsResult.error||customersResult.error||linksResult.error)?<div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load brand data. Apply the database migrations first.</div>:null}
    <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
      <div className="space-y-6"><section className="border border-slate-200 bg-white p-5"><h2 className="font-semibold">Add brand</h2><form action={saveBrand} className="mt-4 space-y-3"><input name="name" required placeholder="Brand name" className="h-10 w-full border border-slate-300 px-3 text-sm"/><textarea name="description" placeholder="Description" className="min-h-20 w-full border border-slate-300 px-3 py-2 text-sm"/><button type="submit" className="h-10 w-full bg-blue-700 text-sm font-semibold text-white">Save brand</button></form></section>
      <section className="border border-slate-200 bg-white p-5"><h2 className="font-semibold">Associate brand</h2><form action={saveCustomerBrand} className="mt-4 space-y-3"><select name="customerId" required className="h-10 w-full border border-slate-300 px-3 text-sm"><option value="">Select customer</option>{(customersResult.data||[]).map((c)=>{const x=c as {id:string;name:string};return <option value={x.id} key={x.id}>{x.name}</option>;})}</select><select name="brandId" required className="h-10 w-full border border-slate-300 px-3 text-sm"><option value="">Select brand</option>{(brandsResult.data||[]).map((b)=>{const x=b as {id:string;name:string};return <option value={x.id} key={x.id}>{x.name}</option>;})}</select><button type="submit" className="h-10 w-full border border-blue-700 text-sm font-semibold text-blue-700">Associate</button></form></section></div>
      <section className="border border-slate-200 bg-white"><div className="border-b border-slate-200 p-4"><form><input name="q" defaultValue={q} placeholder="Search brands" className="h-10 w-full max-w-sm border border-slate-300 px-3 text-sm"/></form></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Brand</th><th className="p-3">Description</th><th className="p-3">Status</th></tr></thead><tbody>{(brandsResult.data||[]).map((b)=>{const x=b as {id:string;name:string;description:string|null;is_active:boolean};return <tr key={x.id} className="border-t border-slate-100"><td className="p-3 font-medium">{x.name}</td><td className="p-3">{x.description||"-"}</td><td className="p-3">{x.is_active?<div className="flex items-center gap-3"><span>Active</span><form action={archiveBrand}><input type="hidden" name="id" value={x.id}/><button type="submit" className="text-red-700">Archive</button></form></div>:"Archived"}</td></tr>;})}{!(brandsResult.data||[]).length?<tr><td colSpan={3} className="p-8 text-center text-slate-500">No brands found.</td></tr>:null}</tbody></table></div></section>
    </div>
  </div>;
}
