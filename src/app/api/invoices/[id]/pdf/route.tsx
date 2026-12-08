import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { requireOwner } from "@/lib/auth/owner";
import { InvoicePdf } from "@/lib/pdf/invoice";
import { amountInWords, parseMoneyMinor } from "@/lib/calculations/money";

export async function GET(_request: NextRequest,{params}:{params:Promise<{id:string}>}) {
  const { id }=await params;
  const {supabase,user}=await requireOwner();
  const invoice=await supabase.from("invoices").select("*,invoice_items(*)").eq("id",id).eq("owner_id",user.id).single();
  if(invoice.error||!invoice.data) return NextResponse.json({error:"Invoice not found"},{status:404});
  const settings=await supabase.from("business_settings").select("business_name,phone,email,address,terms_and_conditions").eq("owner_id",user.id).maybeSingle();
  const data={
    invoiceNumber:invoice.data.invoice_number||invoice.data.internal_reference,
    amountInWords:amountInWords(parseMoneyMinor(String(invoice.data.grand_total))),
    invoiceDate:invoice.data.invoice_date,
    customerName:invoice.data.customer_name_snapshot,
    customerCompany:invoice.data.customer_company_snapshot||undefined,
    customerPhone:invoice.data.customer_phone_snapshot||undefined,
    customerAddress:invoice.data.customer_address_snapshot||undefined,
    brandName:invoice.data.brand_name_snapshot,
    reference:invoice.data.style_number||invoice.data.external_lot_number||undefined,
    notes:invoice.data.notes||undefined,
    terms:invoice.data.terms_snapshot||settings.data?.terms_and_conditions||undefined,
    subtotal:String(invoice.data.subtotal),grandTotal:String(invoice.data.grand_total),received:String(invoice.data.amount_received),balance:String(invoice.data.remaining_balance),
    items:(invoice.data.invoice_items||[]).sort((a:{position:number},b:{position:number})=>a.position-b.position).map((item:{service_name_snapshot:string;quantity:number|string;billing_unit_snapshot:string;rate:number|string;amount:number|string})=>({name:item.service_name_snapshot,quantity:String(item.quantity),unit:item.billing_unit_snapshot,rate:String(item.rate),amount:String(item.amount)})),
    businessName:settings.data?.business_name||"Garments Billing & Stock Management",
    businessPhone:settings.data?.phone||undefined,businessEmail:settings.data?.email||undefined,businessAddress:settings.data?.address||undefined,
  };
  const buffer=await renderToBuffer(<InvoicePdf data={data}/>);
  const filename=`${data.invoiceNumber}-${data.brandName}`.replace(/[^a-z0-9-]+/gi,"-").replace(/^-|-$/g,"")+".pdf";
  return new NextResponse(new Uint8Array(buffer),{status:200,headers:{"Content-Type":"application/pdf","Content-Disposition":`attachment; filename="${filename}"`,"Cache-Control":"private, no-store"}});
}
