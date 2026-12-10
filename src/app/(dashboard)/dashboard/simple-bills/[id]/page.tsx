import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth/owner";
import { SimpleBillPrint } from "@/components/billing/simple-bill-print";
import { validateJobs } from "@/lib/billing/simple-bill";
export default async function BillPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{layout?:string;autoPrint?:string}>}){
 const {id}=await params;const query=await searchParams;const {supabase,user}=await requireOwner();
 const {data,error}=await supabase.from("simple_bills").select("id,bill_date,business_name,jobs,total:total::text,status,void_reason").eq("id",id).eq("owner_id",user.id).maybeSingle();
 if(error)throw new Error("Unable to load saved bill.");if(!data)notFound();
 return <SimpleBillPrint bill={{...data,jobs:validateJobs(data.jobs)}} layout={query.layout==="58"||query.layout==="80"?query.layout:"a4"} autoPrint={query.autoPrint==="1"}/>;
}
