import Link from "next/link";
import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";

export default async function StockLotsPage(){
  await connection();
  const {supabase,user}=await requireOwner();
  const lots=await supabase.from("stock_lots").select("id,lot_code,receiving_reference,receiving_date,external_lot_number,style_number,received_quantity,used_quantity,status").eq("owner_id",user.id).order("receiving_date",{ascending:false});
  return <div><div className="mb-6 flex justify-between"><div><p className="text-sm font-medium text-blue-700">Stock Management</p><h1 className="mt-1 text-2xl font-semibold">Stock Lots</h1></div><Link href="/dashboard/stock/receive" className="h-10 px-4 grid place-items-center bg-blue-700 text-sm font-semibold text-white">Receive stock</Link></div>
  {lots.error?<div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load stock lots. Apply the migrations first.</div>:null}
  <section className="border border-slate-200 bg-white overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Lot</th><th className="p-3">Reference</th><th className="p-3">Date</th><th className="p-3">External lot</th><th className="p-3">Style</th><th className="p-3">Received</th><th className="p-3">Used</th><th className="p-3">Available</th><th className="p-3">Status</th></tr></thead><tbody>{((lots.data||[]) as Array<{id:string;lot_code:string;receiving_reference:string;receiving_date:string;external_lot_number:string|null;style_number:string|null;received_quantity:number;used_quantity:number;status:string}>).map(l=>{const available=Number(l.received_quantity)-Number(l.used_quantity);return <tr key={l.id} className="border-t border-slate-100"><td className="p-3 font-medium">{l.lot_code}</td><td className="p-3">{l.receiving_reference}</td><td className="p-3">{l.receiving_date}</td><td className="p-3">{l.external_lot_number||'-'}</td><td className="p-3">{l.style_number||'-'}</td><td className="p-3">{l.received_quantity}</td><td className="p-3">{l.used_quantity}</td><td className="p-3">{available}</td><td className="p-3">{l.status}</td></tr>;})}{!(lots.data||[]).length?<tr><td colSpan={9} className="p-8 text-center text-slate-500">No stock lots found.</td></tr>:null}</tbody></table></section></div>;
}
