"use server";
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth/owner";
import { parseMoneyMinor } from "@/lib/calculations/money";
function value(f:FormData,name:string){return String(f.get(name)||"").trim();}
function money(f:FormData,name:string){const s=value(f,name);parseMoneyMinor(s);return s;}
export async function saveEmployee(f:FormData){
 const {supabase,user}=await requireOwner();
 const id=value(f,"id"),name=value(f,"name");if(!name||name.length>150)throw new Error("Employee name required (max 150 characters).");
 const record={name,phone:value(f,"phone")||null,designation:value(f,"designation")||null,joining_date:value(f,"joiningDate")||null,monthly_salary:money(f,"monthlySalary"),is_active:value(f,"active")!=="0"};
 const result=id?await supabase.from("employees").update(record).eq("id",id).eq("owner_id",user.id).select("id").single():await supabase.from("employees").insert({...record,owner_id:user.id});
 if(result.error)throw new Error(result.error.message);
 revalidatePath("/dashboard/employees");revalidatePath("/dashboard/salaries");
}
export async function createSalaryMonth(f:FormData){
 const {supabase,user}=await requireOwner();const month=value(f,"month"),employeeId=value(f,"employeeId");
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!employeeId)throw new Error("Employee and salary month are required.");
 const employee=await supabase.from("employees").select("monthly_salary:monthly_salary::text,is_active").eq("owner_id",user.id).eq("id",employeeId).single();
 if(employee.error||!employee.data?.is_active)throw new Error("Select an active employee.");
 const salary=value(f,"salaryAmount")||String(employee.data.monthly_salary),deductions=value(f,"deductions")||"0";
 if(parseMoneyMinor(deductions)>parseMoneyMinor(salary))throw new Error("Deductions cannot exceed salary.");
 const result=await supabase.from("salary_months").insert({owner_id:user.id,employee_id:employeeId,salary_month:`${month}-01`,salary_amount:salary,deductions,notes:value(f,"notes")||null});
 if(result.error)throw new Error(result.error.code==="23505"?"Salary for this employee and month already exists.":result.error.message);
 revalidatePath("/dashboard/salaries");
}
export async function recordSalaryPayment(f:FormData){
 const {supabase}=await requireOwner();const amount=money(f,"amount");if(parseMoneyMinor(amount)<=BigInt(0))throw new Error("Enter a positive payment.");
 const {error}=await supabase.rpc("record_salary_payment",{p_id:value(f,"requestId"),p_salary_month_id:value(f,"salaryMonthId"),p_date:value(f,"date"),p_amount:amount,p_method:value(f,"method")});
 if(error)throw new Error(error.message);
 revalidatePath("/dashboard/salaries");revalidatePath("/dashboard/expenses");revalidatePath("/dashboard/reports");revalidatePath("/dashboard");
}
