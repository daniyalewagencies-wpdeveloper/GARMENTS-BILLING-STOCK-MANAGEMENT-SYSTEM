"use client";
import { useRef,useState } from "react";
import { useRouter } from "next/navigation";
import { recordSalaryPayment } from "@/app/actions/salaries";
export function SalaryPaymentForm({salaryMonthId,date,remaining}:{salaryMonthId:string;date:string;remaining:string}){
 const router=useRouter();
 const [busy,setBusy]=useState(false),[error,setError]=useState("");const request=useRef<string|null>(null),lock=useRef(false);
 return <form className="flex flex-wrap items-end gap-2" onSubmit={async e=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError("");const f=new FormData(e.currentTarget);request.current??=crypto.randomUUID();f.set("requestId",request.current);try{await recordSalaryPayment(f);request.current=null;router.refresh();}catch(err){setError(err instanceof Error?err.message:"Unable to record salary");}finally{setBusy(false);lock.current=false;}}}>
 <input type="hidden" name="salaryMonthId" value={salaryMonthId}/><fieldset disabled={busy} className="flex flex-wrap items-end gap-2"><label className="grid gap-1 text-xs">Date<input name="date" required type="date" defaultValue={date} className="h-9 border px-2"/></label><label className="grid gap-1 text-xs">Amount paid<input name="amount" required inputMode="decimal" defaultValue={remaining} className="h-9 w-28 border px-2"/></label><label className="grid gap-1 text-xs">Method<select name="method" className="h-9 border px-2"><option>Cash</option><option>Bank</option><option>JazzCash</option><option>EasyPaisa</option><option>Cheque</option><option>Other</option></select></label><button type="submit" className="h-9 bg-blue-700 px-3 text-xs font-semibold text-white">{busy?"Saving…":"Record payment"}</button></fieldset>{error&&<p role="alert" className="w-full text-xs text-red-700">{error}</p>}</form>;
}
