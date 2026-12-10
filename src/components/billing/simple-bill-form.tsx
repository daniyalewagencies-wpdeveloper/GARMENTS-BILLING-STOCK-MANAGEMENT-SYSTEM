"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { saveSimpleBill } from "@/app/actions/simple-bills";
import { billTotal, defaultServices, referenceServices, jobTotal, type SimpleJob, type SimpleRow } from "@/lib/billing/simple-bill";
import { calculateLineAmount, formatPkr } from "@/lib/calculations/money";

type Service={id:string;name:string;default_rate:string|number};
type Rate={customer_id:string;service_id:string;rate:string|number};
const blankRow=():SimpleRow=>({service:"",quantity:"",rate:""});
const blankJob=():SimpleJob=>({title:"",rows:[blankRow()]});
const field="h-10 min-w-0 w-full rounded border border-slate-300 bg-white px-2 text-sm";
const primary="rounded bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50";
const secondary="rounded border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50";
function displayTotal(fn:()=>bigint){try{return formatPkr(fn());}catch{return "Invalid amount";}}
export function SimpleBillForm({date,services,customers,rates}:{date:string;services:Service[];customers:{id:string;name:string}[];rates:Rate[]}){
  const router=useRouter();
  const requestId=useRef<string|null>(null);
  const busy=useRef(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [billDate,setBillDate]=useState(date);
  const [jobs,setJobs]=useState<SimpleJob[]>([blankJob()]);
  const [customerIds,setCustomerIds]=useState<string[]>([""]);
  const [layout,setLayout]=useState("a4");
  const options=[...new Set([...defaultServices,...referenceServices,...services.map(s=>s.name)])];
  function updateJob(index:number,change:(job:SimpleJob)=>SimpleJob){setJobs(old=>old.map((j,i)=>i===index?change(j):j));}
  function selectService(jobIndex:number,rowIndex:number,name:string){
    const service=services.find(s=>s.name===name);
    const rate=rates.find(r=>r.customer_id===customerIds[jobIndex]&&r.service_id===service?.id);
    updateJob(jobIndex,j=>({...j,rows:j.rows.map((r,i)=>i===rowIndex?{...r,service:name,rate:rate?String(rate.rate):service&&Number(service.default_rate)>0?String(service.default_rate):""}:r)}));
  }
  async function submit(print:boolean){
    if(busy.current)return;
    busy.current=true;setSaving(true);setError("");
    try {
      requestId.current??=crypto.randomUUID();
      const id=await saveSimpleBill({id:requestId.current,date:billDate,jobs:jobs.map((job,i)=>({...job,customerId:customerIds[i]||undefined}))});
      router.push(`/dashboard/simple-bills/${id}?layout=${layout}${print?"&autoPrint=1":""}`);
    }catch(e){setError(e instanceof Error?e.message:"Unable to save bill.");busy.current=false;setSaving(false);}
  }
  return <form onSubmit={e=>{e.preventDefault();const button=(e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null;void submit(button?.value==="print");}} className="space-y-4">
    <fieldset disabled={saving} className="space-y-4 disabled:opacity-75">
    <label className="block max-w-56 text-sm font-medium">Bill date<input required type="date" value={billDate} onChange={e=>setBillDate(e.target.value)} className={field}/></label>
    {jobs.map((job,ji)=><section key={ji} className="rounded border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-center justify-between"><h2 className="font-semibold">Job {ji+1}</h2><button type="button" aria-label={`Remove job ${ji+1}`} disabled={jobs.length===1} className={secondary} onClick={()=>{setJobs(old=>old.filter((_,i)=>i!==ji));setCustomerIds(old=>old.filter((_,i)=>i!==ji));}}><Trash2 size={16}/></button></div>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Garment / job title *<input required maxLength={200} className={field} placeholder="BOYS SHORTS — ASIF MAMU" value={job.title} onChange={e=>updateJob(ji,j=>({...j,title:e.target.value}))}/></label><label className="text-sm font-medium">Customer rates (optional)<select className={field} value={customerIds[ji]||""} onChange={e=>{const id=e.target.value;setCustomerIds(old=>old.map((c,i)=>i===ji?id:c));updateJob(ji,j=>({...j,rows:j.rows.map(r=>{const service=services.find(s=>s.name===r.service);const rate=rates.find(x=>x.customer_id===id&&x.service_id===service?.id);return {...r,rate:rate?String(rate.rate):service&&Number(service.default_rate)>0?String(service.default_rate):""};})}));}}><option value="">Manual / default rates</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
      {job.rows.map((row,ri)=><div key={ri} className="grid gap-2 rounded border border-slate-100 p-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] sm:items-end">
        <label className="text-xs font-medium">Service<select required className={field} value={row.service} onChange={e=>selectService(ji,ri,e.target.value)}><option value="">Choose service</option>{options.map(s=><option key={s}>{s}</option>)}</select></label>
        <label className="text-xs font-medium">Pieces<input className={field} required inputMode="numeric" pattern="[0-9]+" maxLength={14} value={row.quantity} onChange={e=>updateJob(ji,j=>({...j,rows:j.rows.map((r,i)=>i===ri?{...r,quantity:e.target.value}:r)}))}/></label>
        <label className="text-xs font-medium">Rate (Rs.)<input className={field} required inputMode="decimal" maxLength={19} value={row.rate} onChange={e=>updateJob(ji,j=>({...j,rows:j.rows.map((r,i)=>i===ri?{...r,rate:e.target.value}:r)}))}/></label>
        <div className="text-sm font-semibold py-2">{displayTotal(()=>calculateLineAmount(row.quantity,row.rate))}</div><button type="button" aria-label={`Remove service ${ri+1}`} className={secondary} disabled={job.rows.length===1} onClick={()=>updateJob(ji,j=>({...j,rows:j.rows.filter((_,i)=>i!==ri)}))}><Trash2 size={16}/></button>
      </div>)}
      <div className="flex flex-wrap items-center justify-between gap-2"><button type="button" className={secondary} disabled={job.rows.length>=100} onClick={()=>updateJob(ji,j=>({...j,rows:[...j.rows,blankRow()]}))}>+ Add service</button><strong>Bill Total: {displayTotal(()=>jobTotal(job))}</strong></div>
    </section>)}
    <button type="button" className={secondary} disabled={jobs.length>=100} onClick={()=>{setJobs(old=>[...old,blankJob()]);setCustomerIds(old=>[...old,""]);}}><Plus className="inline size-4"/> Add another job</button>
    <div className="rounded border border-slate-300 bg-slate-100 p-4 flex flex-wrap justify-between gap-2"><strong>GRAND TOTAL</strong><strong className="text-xl">{displayTotal(()=>billTotal(jobs))}</strong></div>
    <div className="flex flex-wrap items-end gap-3"><label className="w-full text-sm font-medium sm:w-44">Paper size<select className={field} value={layout} onChange={e=>setLayout(e.target.value)}><option value="a4">A4</option><option value="58">58 mm</option><option value="80">80 mm</option></select></label><button type="submit" value="save" className={`${primary} w-full sm:w-auto`}>{saving?"Saving…":"Save Bill"}</button><button type="submit" value="print" className={`${secondary} w-full sm:w-auto`}>{saving?"Saving…":"Save & Print"}</button></div>
    </fieldset>{error&&<p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <p className="text-xs text-slate-500">Calculation-only statement: saving or printing does not record a payment, consume stock or post to the customer ledger.</p>
  </form>;
}
