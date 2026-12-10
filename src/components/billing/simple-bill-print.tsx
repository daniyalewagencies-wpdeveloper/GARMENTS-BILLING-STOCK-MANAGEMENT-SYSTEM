"use client";
import { useEffect,useRef,useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { voidSimpleBill } from "@/app/actions/simple-bills";
import { useRouter } from "next/navigation";
import { type SimpleBill,statementData,billTotal } from "@/lib/billing/simple-bill";
import { formatPkr,parseMoneyMinor } from "@/lib/calculations/money";
export function SimpleBillPrint({bill,layout,autoPrint}:{bill:SimpleBill;layout:string;autoPrint:boolean}){
 const printed=useRef(false);const router=useRouter();const [error,setError]=useState("");const [busy,setBusy]=useState(false);
 useEffect(()=>{if(autoPrint&&bill.status!=="Voided"&&!printed.current){printed.current=true;window.print();}},[autoPrint,bill.status]);
 const data=statementData(bill);
 return <section className={layout==="a4"?"a4-print":"thermal-print"} data-layout={layout}>
   <div className="print-toolbar flex-wrap">{bill.status!=="Voided"&&<><button type="button" onClick={()=>window.print()}>Print / Save PDF</button><Link className="print-toolbar-link" href={`/api/simple-bills/${bill.id}/pdf`}>Download A4 PDF</Link></>}{["a4","58","80"].map(size=><Link key={size} className="print-toolbar-link" href={`?layout=${size}`}>{size==="a4"?"A4":`${size} mm`}</Link>)}<Link className="print-toolbar-link" href="/dashboard/simple-bills">Back</Link></div>
   {bill.status!=="Voided"&&<details className="print-toolbar"><summary className="cursor-pointer text-sm text-red-700">Void incorrect bill</summary><form className="flex flex-wrap gap-2" onSubmit={async e=>{e.preventDefault();if(busy||!window.confirm("Void this bill? It will remain in history but be excluded from totals."))return;const data=new FormData(e.currentTarget);setBusy(true);setError("");try{await voidSimpleBill(data);router.refresh();}catch(err){setError(err instanceof Error?err.message:"Unable to void bill");}finally{setBusy(false);}}}><input type="hidden" name="id" value={bill.id}/><input required maxLength={500} name="reason" placeholder="Reason for correction" className="border px-2 text-sm"/><button type="submit" disabled={busy}>Void bill</button></form>{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}</details>}
   <div className="print-document combined-statement-document">{bill.status==="Voided"&&<p className="border border-red-700 p-3 text-center font-bold text-red-700">VOIDED — {bill.void_reason}</p>}<header className="combined-statement-header"><Image src="/branding/rashid-press-logo.png" alt="Rashid Press" width={1535} height={1024} unoptimized className="print-logo"/><h1>{bill.business_name.toUpperCase()}</h1><p>CONSOLIDATED BILL STATEMENT</p><p>{bill.bill_date} · {data.statementNumber.slice(0,16)}</p></header>
   {data.bills.map((job,i)=><section key={i} className="combined-job"><h2>{i+1}. {job.title}</h2><table className="print-table"><thead><tr><th>Description</th><th>Calculation</th><th>Amount</th></tr></thead><tbody>{job.items.map((r,j)=><tr key={j}><td>{r.description}</td><td>{r.quantity} × {r.rate}</td><td>{formatPkr(parseMoneyMinor(r.amount))}</td></tr>)}<tr className="combined-bill-total"><td colSpan={2}>Bill Total</td><td>{formatPkr(parseMoneyMinor(job.subtotal))}</td></tr></tbody></table></section>)}
   <div className="combined-grand-total"><strong>GRAND TOTAL</strong><strong>{formatPkr(billTotal(bill.jobs))}</strong></div><p className="print-brand">Developed by M&amp;D Technologies</p></div></section>;
}
