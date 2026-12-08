import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { recordStockUsage } from "@/app/actions/stock";

export default async function StockUsagePage(){
  await connection();
  const {supabase,user}=await requireOwner();
  const lots=await supabase.from("stock_lots").select("id,lot_code,received_quantity,used_quantity,status").eq("owner_id",user.id).neq("status","Cancelled").order("receiving_date",{ascending:false});
  return <div><div className="mb-6"><p className="text-sm font-medium text-blue-700">Stock Management</p><h1 className="mt-1 text-2xl font-semibold">Record Stock Usage</h1></div><section className="max-w-3xl border border-slate-200 bg-white p-5 sm:p-6"><form action={recordStockUsage} className="grid gap-4 sm:grid-cols-2">
  <div className="sm:col-span-2"><label className="mb-2 block text-sm font-medium">Stock lot *</label><select name="lotId" required className="h-11 w-full border border-slate-300 px-3 text-sm"><option value="">Select available lot</option>{((lots.data||[]) as Array<{id:string;lot_code:string;received_quantity:number;used_quantity:number;status:string}>).filter(l=>Number(l.received_quantity)-Number(l.used_quantity)>0).map(l=>{const available=Number(l.received_quantity)-Number(l.used_quantity);return <option key={l.id} value={l.id}>{l.lot_code} - {available} available</option>;})}</select></div>
  <div><label className="mb-2 block text-sm font-medium">Usage date *</label><input name="usageDate" type="date" required defaultValue={new Date().toISOString().slice(0,10)} className="h-11 w-full border border-slate-300 px-3 text-sm"/></div>
  <div><label className="mb-2 block text-sm font-medium">Boriyan used *</label><input name="quantity" type="number" min="1" step="1" required className="h-11 w-full border border-slate-300 px-3 text-sm"/></div>
  <div className="sm:col-span-2"><label className="mb-2 block text-sm font-medium">Notes</label><textarea name="notes" className="min-h-20 w-full border border-slate-300 px-3 py-2 text-sm"/></div>
  {lots.error?<p className="sm:col-span-2 text-sm text-red-700">Unable to load stock lots. Apply the database migrations first.</p>:null}
  <div className="sm:col-span-2"><button type="submit" className="h-11 w-full bg-blue-700 text-sm font-semibold text-white sm:w-48">Record usage</button></div>
  </form></section></div>;
}
