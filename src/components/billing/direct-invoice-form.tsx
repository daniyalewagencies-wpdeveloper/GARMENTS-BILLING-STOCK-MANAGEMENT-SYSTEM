"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { saveDraftInvoice } from "@/app/actions/billing";
import { calculateLineAmount, formatPkr, sumAmounts } from "@/lib/calculations/money";

type Option={id:string;name:string};
type ServiceOption={id:string;name:string;billing_unit:string;default_rate:number|string};

export function DirectInvoiceForm({customers,brands,services,customerBrands,customerRates}:{customers:Option[];brands:Option[];services:ServiceOption[];customerBrands:Array<{customer_id:string;brand_id:string}>;customerRates:Array<{customer_id:string;service_id:string;rate:number|string}>}) {
  const router = useRouter();
  const submitting = useRef(false);
  const [saving, setSaving] = useState(false);
  const [customerId,setCustomerId]=useState("");
  const [printAfterSave,setPrintAfterSave]=useState(false);
  const [printLayout,setPrintLayout]=useState<"a4"|"58"|"80">("a4");
  const [rows,setRows]=useState<Array<{serviceId:string;quantity:string;rate:string;source:string}>>([{serviceId:"",quantity:"",rate:"",source:"default"}]);
  const associated=customerBrands.filter(x=>x.customer_id===customerId).map(x=>x.brand_id);
  const filteredBrands=brands.filter(b=>associated.includes(b.id));
  const total=sumAmounts(rows.map(row=>calculateLineAmount(row.quantity,row.rate)));

  function updateRow(index:number,field:"serviceId"|"quantity"|"rate"|"source",value:string){
    setRows(current=>current.map((row,i)=>{
      if(i!==index)return row;
      if(field==="serviceId"){
        const service=services.find(s=>s.id===value);
        const customerRate=customerRates.find(rate=>rate.customer_id===customerId&&rate.service_id===value);
        if(customerRate) return {...row,serviceId:value,rate:String(customerRate.rate),source:"customer"};
        return {...row,serviceId:value,rate:service?String(service.default_rate):"",source:"default"};
      }
      return {...row,[field]:value};
    }));
  }

  async function submit(formData:FormData){
    if(submitting.current)return;
    submitting.current=true;
    setSaving(true);
    formData.set("rows",JSON.stringify(rows.map(row=>({serviceId:row.serviceId,quantity:row.quantity,rate:row.rate,rateSource:row.source}))));
    try {
      const invoiceId=await saveDraftInvoice(formData);
      if(printAfterSave) router.push(`/dashboard/invoices/${invoiceId}/print?layout=${printLayout}&autoPrint=1`);
      else router.push(`/dashboard/invoices/${invoiceId}`);
    } catch(error) {
      submitting.current=false;
      setSaving(false);
      throw error;
    }
  }

  return <form action={submit} className="space-y-5">
    <div className="grid gap-4 md:grid-cols-3"><div><label className="mb-2 block text-sm font-medium">Customer *</label><select name="customerId" required value={customerId} onChange={e=>{setCustomerId(e.target.value);setRows(current=>current.map(row=>{const customerRate=customerRates.find(rate=>rate.customer_id===e.target.value&&rate.service_id===row.serviceId);const service=services.find(s=>s.id===row.serviceId);return customerRate?{...row,rate:String(customerRate.rate),source:"customer"}:service?{...row,rate:String(service.default_rate),source:"default"}:row;}));}} className="h-11 w-full border border-slate-300 px-3 text-sm"><option value="">Select customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div><label className="mb-2 block text-sm font-medium">Brand *</label><select name="brandId" required className="h-11 w-full border border-slate-300 px-3 text-sm"><option value="">Select brand</option>{filteredBrands.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></div><div><label className="mb-2 block text-sm font-medium">Invoice date *</label><input name="invoiceDate" type="date" required defaultValue={new Date().toISOString().slice(0,10)} className="h-11 w-full border border-slate-300 px-3 text-sm"/></div></div>
    <div className="grid gap-4 md:grid-cols-2"><div><label className="mb-2 block text-sm font-medium">Stock lot</label><input name="stockLotId" placeholder="Optional stock lot ID" className="h-11 w-full border border-slate-300 px-3 text-sm"/></div><div><label className="mb-2 block text-sm font-medium">Style / reference</label><input name="styleNumber" className="h-11 w-full border border-slate-300 px-3 text-sm"/></div></div>
    <section className="overflow-x-auto border border-slate-200"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-3">Service</th><th className="p-3">Quantity</th><th className="p-3">Unit</th><th className="p-3">Rate</th><th className="p-3">Amount</th><th className="p-3"></th></tr></thead><tbody>{rows.map((row,index)=>{const service=services.find(s=>s.id===row.serviceId);const amount=calculateLineAmount(row.quantity,row.rate);return <tr key={index} className="border-t border-slate-100"><td className="p-2"><select value={row.serviceId} onChange={e=>updateRow(index,"serviceId",e.target.value)} className="h-10 w-52 border border-slate-300 px-2"><option value="">Select service</option>{services.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></td><td className="p-2"><input type="number" min="0.0001" step="0.0001" value={row.quantity} onChange={e=>updateRow(index,"quantity",e.target.value)} className="h-10 w-24 border border-slate-300 px-2"/></td><td className="p-2">{service?.billing_unit||'-'}</td><td className="p-2"><input type="number" min="0" step="0.0001" value={row.rate} onChange={e=>{updateRow(index,"rate",e.target.value);updateRow(index,"source","override");}} className="h-10 w-28 border border-slate-300 px-2"/><p className="mt-1 text-xs text-slate-500">{row.source==='override'?"Override":row.source==='customer'?"Customer rate":"Default rate"}</p></td><td className="p-2 font-medium">{formatPkr(amount)}</td><td className="p-2"><button type="button" aria-label="Remove row" onClick={()=>setRows(current=>current.filter((_,i)=>i!==index))} className="grid size-9 place-items-center text-red-700"><Trash2 className="size-4"/></button></td></tr>;})}</tbody></table></section>
    <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" onClick={()=>setRows(current=>[...current,{serviceId:"",quantity:"",rate:"",source:"default"}])} className="flex h-10 items-center gap-2 border border-blue-700 px-4 text-sm font-semibold text-blue-700"><Plus className="size-4"/>Add service</button><div className="text-right"><p className="text-xs text-slate-500">Grand total</p><p className="text-xl font-semibold">{formatPkr(total)}</p></div></div>
    <div><label className="mb-2 block text-sm font-medium">Notes</label><textarea name="notes" className="min-h-20 w-full border border-slate-300 px-3 py-2 text-sm"/></div>
    <div className="flex flex-wrap items-end gap-3"><label className="grid gap-2 text-sm font-medium">Print paper size<select aria-label="Print paper size" disabled={saving} value={printLayout} onChange={event=>{const value=event.currentTarget.value;if(value==="a4"||value==="58"||value==="80")setPrintLayout(value);}} className="h-11 border border-slate-300 bg-white px-3"><option value="a4">A4</option><option value="58">58 mm receipt</option><option value="80">80 mm receipt</option></select></label><button type="submit" disabled={saving} onClick={()=>setPrintAfterSave(false)} className="h-11 w-full bg-blue-700 text-sm font-semibold text-white disabled:opacity-50 sm:w-44">{saving?"Saving…":"Save Bill"}</button><button type="submit" disabled={saving} onClick={()=>setPrintAfterSave(true)} className="h-11 w-full border border-blue-700 text-sm font-semibold text-blue-700 disabled:opacity-50 sm:w-48">{saving?"Saving…":"Save & Print"}</button></div>
  </form>;
}
