import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";

export default async function StockHistoryPage(){
  await connection();
  const {supabase,user}=await requireOwner();
  const {data,error:movementError}=await supabase.from("stock_movements").select("id,movement_type,movement_date,quantity,remaining_quantity,lot_id").eq("owner_id",user.id).order("movement_date",{ascending:false});
  const lotIds=[...new Set((data||[]).map((m)=>m.lot_id as string))];
  const lots=lotIds.length?await supabase.from("stock_lots").select("id,lot_code").in("id",lotIds).eq("owner_id",user.id):{data:[]};
  const lotMap=new Map((lots.data||[]).map((l)=>[l.id as string,l.lot_code as string]));
  return <div><div className="mb-6"><p className="text-sm font-medium text-blue-700">Stock Management</p><h1 className="mt-1 text-2xl font-semibold">Stock History</h1></div>
  {movementError?<div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load stock history. Apply the migrations first.</div>:null}
  <section className="border border-slate-200 bg-white overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Date</th><th className="p-3">Lot</th><th className="p-3">Type</th><th className="p-3">Received</th><th className="p-3">Used</th><th className="p-3">Remaining</th></tr></thead><tbody>{((data||[]) as Array<{id:string;movement_date:string;movement_type:string;quantity:number;remaining_quantity:number|null;lot_id:string}>).map(m=><tr key={m.id} className="border-t border-slate-100"><td className="p-3">{m.movement_date}</td><td className="p-3">{lotMap.get(m.lot_id)||'-'}</td><td className="p-3">{m.movement_type}</td><td className="p-3">{m.movement_type==='Receive'?m.quantity:'-'}</td><td className="p-3">{m.movement_type==='Usage'?m.quantity:'-'}</td><td className="p-3">{m.remaining_quantity??'-'}</td></tr>)}{!(data||[]).length?<tr><td colSpan={6} className="p-8 text-center text-slate-500">No stock movements found.</td></tr>:null}</tbody></table></section></div>;
}
