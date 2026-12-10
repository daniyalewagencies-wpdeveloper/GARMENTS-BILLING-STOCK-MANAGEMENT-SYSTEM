import { calculateLineAmount, minorToDecimalMinorUnits, sumAmounts } from "../calculations/money";

export const defaultServices = ["Press", "Press one piece packing", "Checking", "Recheck", "Rafoo", "Gun wash", "Full wash", "Press Master packing", "Tally", "Alter"] as const;
// Both additional labels are shown in the client-supplied statement.
export const referenceServices = ["Packing", "Style"] as const;
export type SimpleRow = { service: string; quantity: string; rate: string };
export type SimpleJob = { title: string; rows: SimpleRow[]; customerId?: string; customerName?: string };
export type SimpleBill = { id: string; bill_date: string; business_name: string; jobs: SimpleJob[]; total: string | number; created_at?: string; status?: string; void_reason?: string|null };

function text(value: unknown, label: string, max=200): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length>max) throw new Error(`${label} is required (maximum ${max} characters).`);
  return value.trim();
}
export function validateJobs(input: unknown): SimpleJob[] {
  if (!Array.isArray(input) || !input.length || input.length>100) throw new Error("Enter 1 to 100 garment jobs.");
  const jobs = input.map((job: unknown) => {
    if (!job || typeof job!=="object" || !("title" in job) || !("rows" in job)) throw new Error("Invalid job.");
    if (!Array.isArray(job.rows) || !job.rows.length || job.rows.length>100) throw new Error("Each job must have 1 to 100 service rows.");
    const customerId = "customerId" in job && typeof job.customerId === "string" && job.customerId ? job.customerId : undefined;
    if (customerId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(customerId)) throw new Error("Invalid customer ID.");
    const customerName = "customerName" in job && job.customerName ? text(job.customerName,"Customer name") : undefined;
    return { title: text(job.title,"Job title"), ...(customerId?{customerId}:{}), ...(customerName?{customerName}:{}), rows: job.rows.map((row:unknown) => {
      if (!row || typeof row!=="object" || !("service" in row) || !("quantity" in row) || !("rate" in row)) throw new Error("Invalid service row.");
      const quantity=text(row.quantity,"Pieces",14), rate=text(row.rate,"Rate",19);
      if (!/^\d{1,14}$/.test(quantity) || BigInt(quantity)<=BigInt(0)) throw new Error("Pieces must be a positive whole number.");
      if (!/^\d{1,14}(?:\.\d{1,4})?$/.test(rate)) throw new Error("Enter a non-negative rate with up to four decimal places.");
      return {service:text(row.service,"Service"),quantity,rate};
    })};
  });
  billTotal(jobs);
  return jobs;
}
export function jobTotal(job: SimpleJob): bigint { return sumAmounts(job.rows.map(row=>calculateLineAmount(row.quantity,row.rate))); }
export function billTotal(jobs: SimpleJob[]): bigint { return sumAmounts(jobs.map(jobTotal)); }
export function statementNumber(id: string) { return `RP-${id.toUpperCase()}`; }
export function statementData(bill: SimpleBill) {
  return {
    statementNumber:statementNumber(bill.id), statementDate:bill.bill_date,
    customerName:"", brandName:"", businessName:bill.business_name,
    bills:bill.jobs.map((job,index)=>({ invoiceNumber:`${statementNumber(bill.id)}-${index+1}`, invoiceDate:bill.bill_date, title:job.title,
      subtotal:minorToDecimalMinorUnits(jobTotal(job)), items:job.rows.map(row=>({description:row.service,quantity:BigInt(row.quantity).toLocaleString("en-US"),rate:row.rate,amount:minorToDecimalMinorUnits(calculateLineAmount(row.quantity,row.rate))}))
    }))
  };
}
