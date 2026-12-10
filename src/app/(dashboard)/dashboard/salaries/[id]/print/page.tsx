import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth/owner";
import { SalarySlip } from "@/components/billing/salary-slip";
export default async function SalarySlipPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const {supabase,user}=await requireOwner();
 const [month,settings,links]=await Promise.all([
  supabase.from("salary_months").select("employee_id,salary_month,salary_amount:salary_amount::text,deductions:deductions::text,amount_due:amount_due::text").eq("owner_id",user.id).eq("id",id).maybeSingle(),
  supabase.from("business_settings").select("business_name").eq("owner_id",user.id).maybeSingle(),
  supabase.from("salary_payments").select("expenses(amount:amount::text,status,expense_date,payment_method)").eq("owner_id",user.id).eq("salary_month_id",id),
 ]);
 if(month.error||settings.error||links.error)throw new Error("Unable to load salary statement.");if(!month.data)notFound();
 const {data:employee,error}=await supabase.from("employees").select("name").eq("owner_id",user.id).eq("id",month.data.employee_id).single();if(error||!employee)throw new Error("Unable to load employee.");
 type Expense={amount:string;status:string;expense_date:string;payment_method:string};
 const payments=(links.data||[]).map(link=>{const e=(Array.isArray(link.expenses)?link.expenses[0]:link.expenses) as Expense|undefined;if(!e)throw new Error("Linked salary expense unavailable.");return {date:e.expense_date,amount:String(e.amount),method:e.payment_method,status:e.status};});
 return <SalarySlip data={{employee:employee.name,businessName:settings.data?.business_name?.trim()||"Rashid Press",month:month.data.salary_month.slice(0,7),salary:String(month.data.salary_amount),deductions:String(month.data.deductions),due:String(month.data.amount_due),payments}}/>;
}
