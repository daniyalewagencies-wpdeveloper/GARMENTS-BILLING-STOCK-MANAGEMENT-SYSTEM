import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { receiveStock } from "@/app/actions/stock";

export default async function ReceiveStockPage(){
  await connection();
  const {supabase,user}=await requireOwner();
  const [customers,brands,links]=await Promise.all([
    supabase.from("customers").select("id,name").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("brands").select("id,name").eq("owner_id",user.id).eq("is_active",true).order("name"),
    supabase.from("customer_brands").select("customer_id,brand_id").eq("owner_id",user.id),
  ]);
  return <div><div className="mb-6"><p className="text-sm font-medium text-blue-700">Stock Management</p><h1 className="mt-1 text-2xl font-semibold">Receive Stock</h1></div>
  <section className="max-w-3xl border border-slate-200 bg-white p-5 sm:p-6"><form action={receiveStock} className="grid gap-4 sm:grid-cols-2">
    <div><label className="mb-2 block text-sm font-medium">Customer *</label><select name="customerId" required className="h-11 w-full border border-slate-300 px-3 text-sm"><option value="">Select customer</option>{(customers.data||[]).map((c)=>{const x=c as {id:string;name:string};return <option key={x.id} value={x.id}>{x.name}</option>;})}</select></div>
    <div><label className="mb-2 block text-sm font-medium">Garment brand *</label><select name="brandId" required className="h-11 w-full border border-slate-300 px-3 text-sm"><option value="">Select brand</option>{(brands.data||[]).map((b)=>{const x=b as {id:string;name:string};return <option key={x.id} value={x.id}>{x.name}</option>;})}</select></div>
    <div><label className="mb-2 block text-sm font-medium">Receiving date *</label><input name="receivingDate" type="date" required defaultValue={new Date().toISOString().slice(0,10)} className="h-11 w-full border border-slate-300 px-3 text-sm"/></div>
    <div><label className="mb-2 block text-sm font-medium">Boriyan received *</label><input name="quantity" type="number" min="1" step="1" required className="h-11 w-full border border-slate-300 px-3 text-sm"/></div>
    <input name="externalLotNumber" placeholder="External lot number" className="h-11 w-full border border-slate-300 px-3 text-sm"/><input name="styleNumber" placeholder="Style number" className="h-11 w-full border border-slate-300 px-3 text-sm"/><input name="clothingDescription" placeholder="Clothing description" className="h-11 w-full border border-slate-300 px-3 text-sm"/><input name="idempotencyKey" type="hidden" defaultValue={crypto.randomUUID()}/>
    <div className="sm:col-span-2"><label className="mb-2 block text-sm font-medium">Notes</label><textarea name="notes" className="min-h-20 w-full border border-slate-300 px-3 py-2 text-sm"/></div>
    {(customers.error||brands.error||links.error)?<p className="sm:col-span-2 text-sm text-red-700">Unable to load master data. Apply the migrations first.</p>:null}
    <div className="sm:col-span-2"><button type="submit" className="h-11 w-full bg-blue-700 text-sm font-semibold text-white sm:w-48">Save receiving</button></div>
  </form></section></div>;
}
