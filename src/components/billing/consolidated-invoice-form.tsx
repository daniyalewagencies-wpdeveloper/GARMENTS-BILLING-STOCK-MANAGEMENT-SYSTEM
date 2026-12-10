"use client";

import { useMemo,useRef,useState } from "react";
import { useRouter } from "next/navigation";
import { saveConsolidatedDraft } from "@/app/actions/billing";
import { formatPkr, parseMoneyMinor, sumAmounts } from "@/lib/calculations/money";

type Option={id:string;name:string};
type Entry={id:string;entry_reference:string;entry_date:string;subtotal:number|string;customer_id:string;brand_id:string};

export function ConsolidatedInvoiceForm({customers,brands,links,entries}:{customers:Option[];brands:Option[];links:Array<{customer_id:string;brand_id:string}>;entries:Entry[]}){
  const router=useRouter();
  const submitting=useRef(false);
  const [saving,setSaving]=useState(false);
  const [customerId,setCustomerId]=useState("");
  const [brandId,setBrandId]=useState("");
  const [printAfterSave,setPrintAfterSave]=useState(false);
  const [printLayout,setPrintLayout]=useState<"a4"|"58"|"80">("a4");
  const [selected,setSelected]=useState<string[]>([]);
  const matchingEntries=useMemo(()=>entries.filter(entry=>entry.customer_id===customerId&&entry.brand_id===brandId),[entries,customerId,brandId]);
  const eligible=useMemo(()=>matchingEntries.filter(e=>selected.includes(e.id)),[matchingEntries,selected]);
  const total=sumAmounts(eligible.map(e=>parseMoneyMinor(String(e.subtotal))));
  async function submit(formData:FormData){if(submitting.current)return;submitting.current=true;setSaving(true);formData.set("entryIds",JSON.stringify(selected));try{const invoiceId=await saveConsolidatedDraft(formData);if(printAfterSave)router.push(`/dashboard/invoices/${invoiceId}/print?layout=${printLayout}&autoPrint=1`);else router.push(`/dashboard/invoices/${invoiceId}`);}catch(error){submitting.current=false;setSaving(false);throw error;}}
  const associated=links.filter(l=>l.customer_id===customerId).map(l=>l.brand_id);
  return <form action={submit} className="space-y-5"><div className="grid gap-4 md:grid-cols-3"><div><label className="mb-2 block text-sm font-medium">Customer *</label><select name="customerId" required value={customerId} onChange={e=>{setCustomerId(e.target.value);setSelected([])}} className="h-11 w-full border border-slate-300 px-3 text-sm"><option value="">Select customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div><label className="mb-2 block text-sm font-medium">Brand *</label><select name="brandId" required value={brandId} onChange={e=>{setBrandId(e.target.value);setSelected([])}} className="h-11 w-full border border-slate-300 px-3 text-sm"><option value="">Select brand</option>{brands.filter(b=>associated.includes(b.id)).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></div><div><label className="mb-2 block text-sm font-medium">Invoice date *</label><input name="invoiceDate" type="date" required defaultValue={new Date().toISOString().slice(0,10)} className="h-11 w-full border border-slate-300 px-3 text-sm"/></div></div>
  <div className="border border-slate-200 overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-3">Select</th><th className="p-3">Reference</th><th className="p-3">Date</th><th className="p-3">Amount</th></tr></thead><tbody>{matchingEntries.map(entry=><tr key={entry.id} className="border-t border-slate-100"><td className="p-3"><input type="checkbox" checked={selected.includes(entry.id)} onChange={e=>setSelected(cur=>e.target.checked?[...cur,entry.id]:cur.filter(id=>id!==entry.id))}/></td><td className="p-3 font-medium">{entry.entry_reference}</td><td className="p-3">{entry.entry_date}</td><td className="p-3">{formatPkr(parseMoneyMinor(String(entry.subtotal)))}</td></tr>)}{!matchingEntries.length?<tr><td colSpan={4} className="p-8 text-center text-slate-500">No eligible unbilled entries found for this customer and brand.</td></tr>:null}</tbody></table></div>
  <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-slate-600">{selected.length} entries selected</p><p className="text-lg font-semibold">Selected total: {formatPkr(total)}</p></div><textarea name="notes" placeholder="Notes" className="min-h-20 w-full border border-slate-300 px-3 py-2 text-sm"/><div className="flex flex-wrap items-end gap-3"><label className="grid gap-2 text-sm font-medium">Print paper size<select aria-label="Print paper size" disabled={saving} value={printLayout} onChange={event=>{const value=event.currentTarget.value;if(value==="a4"||value==="58"||value==="80")setPrintLayout(value);}} className="h-11 border border-slate-300 bg-white px-3"><option value="a4">A4</option><option value="58">58 mm receipt</option><option value="80">80 mm receipt</option></select></label><button type="submit" onClick={()=>setPrintAfterSave(false)} disabled={!selected.length||saving} className="h-11 w-full bg-blue-700 text-sm font-semibold text-white disabled:opacity-50 sm:w-48">{saving?"Saving…":"Save Bill"}</button><button type="submit" onClick={()=>setPrintAfterSave(true)} disabled={!selected.length||saving} className="h-11 w-full border border-blue-700 text-sm font-semibold text-blue-700 disabled:opacity-50 sm:w-48">{saving?"Saving…":"Save & Print"}</button></div></form>;
}
