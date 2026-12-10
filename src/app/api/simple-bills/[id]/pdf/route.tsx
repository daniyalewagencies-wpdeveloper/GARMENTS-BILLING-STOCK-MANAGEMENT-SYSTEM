import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { requireOwner } from "@/lib/auth/owner";
import { CombinedStatementPdf } from "@/lib/pdf/combined-statement";
import { statementData,validateJobs } from "@/lib/billing/simple-bill";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const {supabase,user}=await requireOwner();
 const {data,error}=await supabase.from("simple_bills").select("id,bill_date,business_name,jobs,total:total::text,status,void_reason").eq("id",id).eq("owner_id",user.id).maybeSingle();
 if(error)return NextResponse.json({error:"Unable to load saved bill"},{status:503});if(!data)return NextResponse.json({error:"Not found"},{status:404});
 if(data.status==="Voided")return NextResponse.json({error:"This bill has been voided and cannot be issued as a valid PDF."},{status:409});
 const buffer=await renderToBuffer(<CombinedStatementPdf data={statementData({...data,jobs:validateJobs(data.jobs)})}/>);
 return new NextResponse(new Uint8Array(buffer),{headers:{"Content-Type":"application/pdf","Content-Disposition":`attachment; filename="Rashid-Press-${data.id}.pdf"`,"Cache-Control":"private, no-store"}});
}
