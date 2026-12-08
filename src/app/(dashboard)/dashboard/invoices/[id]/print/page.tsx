import { requireOwner } from "@/lib/auth/owner";
import { PrintInvoice } from "@/components/billing/print-invoice";

export default async function InvoicePrintPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{layout?:string;autoPrint?:string}>}){
  const {id}=await params;
  const {layout="a4",autoPrint="0"}=await searchParams;
  const {supabase,user}=await requireOwner();
  const [invoice,settings]=await Promise.all([
    supabase.from("invoices").select("id,invoice_number,internal_reference,invoice_date,customer_name_snapshot,customer_company_snapshot,brand_name_snapshot,subtotal,grand_total,amount_received,remaining_balance,notes,lifecycle_status,invoice_items(id,position,service_name_snapshot,quantity,billing_unit_snapshot,rate,amount)").eq("id",id).eq("owner_id",user.id).single(),
    supabase.from("business_settings").select("business_name,phone,email,address,terms_and_conditions").eq("owner_id",user.id).maybeSingle(),
  ]);
  if(invoice.error||!invoice.data) return <div className="p-6 text-sm text-red-700">Invoice not found or unavailable.</div>;
  const safeLayout=layout==="58"?"58":layout==="80"?"80":"a4";
  return <PrintInvoice invoice={invoice.data} settings={settings.data} layout={safeLayout} autoPrint={autoPrint==="1"}/>;
}
