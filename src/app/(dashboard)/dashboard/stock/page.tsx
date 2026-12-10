import Link from "next/link";
import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";

export default async function StockPage(){
  await connection();
  const {supabase,user}=await requireOwner();
  const [lots,movements]=await Promise.all([
    supabase.from("stock_lots").select("id,lot_code,received_quantity,used_quantity,status,receiving_date,customer_id,brand_id").eq("owner_id",user.id).order("receiving_date",{ascending:false}),
    supabase.from("stock_movements").select("id,movement_type,movement_date,quantity,remaining_quantity,lot_id").eq("owner_id",user.id).order("movement_date",{ascending:false}).limit(12),
  ]);
  const data=(lots.data||[]) as Array<{id:string;lot_code:string;received_quantity:number;used_quantity:number;status:string;receiving_date:string}>;
  const received=data.reduce((sum,l)=>sum+Number(l.received_quantity),0);
  const used=data.reduce((sum,l)=>sum+Number(l.used_quantity),0);
  const fullyUsed=data.filter(l=>l.status==='Fully Used').length;
  const cards=[['Total received',received],['Total used',used],['Available',received-used],['Active lots',data.filter(l=>l.status!=='Cancelled').length],['Fully used lots',fullyUsed]];
  return <div>
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-blue-700">Inventory</p><h1 className="mt-1 text-2xl font-semibold">Stock Overview</h1></div><div className="flex flex-wrap gap-2"><Link href="/dashboard/stock/receive" className="h-10 px-4 grid place-items-center bg-blue-700 text-sm font-semibold text-white">Receive stock</Link><Link href="/dashboard/stock/usage" className="h-10 px-4 grid place-items-center border border-blue-700 text-sm font-semibold text-blue-700">Record usage</Link></div></div>
    {(lots.error||movements.error)?<div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load stock data. Apply the database migrations first.</div>:null}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{cards.map(([label,value])=>{const x=typeof value==='number'?value.toLocaleString('en-PK'):value;return <section key={String(label)} className="border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold text-slate-950">{x}</p></section>;})}</div>
    <div className="mt-6 grid gap-6 xl:grid-cols-2"><section className="border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-200 p-4"><h2 className="font-semibold">Recent lots</h2><Link href="/dashboard/stock/lots" className="text-sm font-medium text-blue-700">View lots</Link></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-3">Lot</th><th className="p-3">Received</th><th className="p-3">Used</th><th className="p-3">Available</th><th className="p-3">Status</th></tr></thead><tbody>{data.slice(0,8).map(l=>{const available=Number(l.received_quantity)-Number(l.used_quantity);return <tr key={l.id} className="border-t border-slate-100"><td className="p-3 font-medium">{l.lot_code}</td><td className="p-3">{l.received_quantity}</td><td className="p-3">{l.used_quantity}</td><td className="p-3">{available}</td><td className="p-3">{l.status}</td></tr>;})}{!data.length?<tr><td colSpan={5} className="p-8 text-center text-slate-500">No stock lots found.</td></tr>:null}</tbody></table></div></section>
    <section className="border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-200 p-4"><h2 className="font-semibold">Recent movements</h2><Link href="/dashboard/stock/history" className="text-sm font-medium text-blue-700">View history</Link></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-3">Date</th><th className="p-3">Type</th><th className="p-3">Quantity</th><th className="p-3">Remaining</th></tr></thead><tbody>{((movements.data||[]) as Array<{id:string;movement_date:string;movement_type:string;quantity:number;remaining_quantity:number|null}>).map(m=><tr key={m.id} className="border-t border-slate-100"><td className="p-3">{m.movement_date}</td><td className="p-3">{m.movement_type}</td><td className="p-3">{m.quantity}</td><td className="p-3">{m.remaining_quantity??'-'}</td></tr>)}{!(movements.data||[]).length?<tr><td colSpan={4} className="p-8 text-center text-slate-500">No stock movements found.</td></tr>:null}</tbody></table></div></section></div>
  </div>;
}
