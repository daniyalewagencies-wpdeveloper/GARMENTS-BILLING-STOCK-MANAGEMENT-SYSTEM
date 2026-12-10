import { describe,expect,it } from "vitest";
import { billTotal,jobTotal,validateJobs,statementData,defaultServices } from "@/lib/billing/simple-bill";
import { formatPkr,minorToDecimalMinorUnits } from "@/lib/calculations/money";
import { salaryBalance } from "@/lib/calculations/salary";
import fixture from "../fixtures/rashid-press-jobs.json";

describe("Calculation-only Rashid Press billing",()=>{
 it("uses the exact four-job reference and its per-job subtotals",()=>{
  const jobs=validateJobs(fixture);
  expect(jobs.map(j=>jobTotal(j))).toEqual([BigInt(6717200),BigInt(5525600),BigInt(6309600),BigInt(3253200)]);
  expect(billTotal(jobs)).toBe(BigInt(21805600));
  const data=statementData({id:"00000000-0000-4000-8000-000000000001",bill_date:"2026-12-09",business_name:"Rashid Press",jobs,total:"218056.00"});
  expect(data.bills[0].items[0].amount).toBe("66620.00");
  expect(data.bills[0].items[0].quantity).toBe("3,331");
  expect(data.bills[3].title).toBe("PANT — JOB 4");
 });
 it("supports all ten requested services",()=>{expect(defaultServices).toHaveLength(10);expect(defaultServices).toContain("Press one piece packing");expect(defaultServices).toContain("Press Master packing");});
 it("keeps Zara Boys exact",()=>{
  const rows=[["Recheck","2602","6"],["Quantity checking","14825","2"],["B-checking","5154","6"],["Dubai packing","8024","40"],["Tally","8024","11"],["Mix checking","559","6"]].map(([service,quantity,rate])=>({service,quantity,rate}));
  expect(billTotal(validateJobs([{title:"Zara Boys",rows}]))).toBe(BigInt(48876400));
 });
 it("rejects fractional, negative, empty, oversized and malformed quantities and rates",()=>{
  for(const [quantity,rate] of [["0","5"],["-1","5"],["1.5","5"],["2","-1"],["2","NaN"],["2",""],["99999999999999","99999999999999"]])expect(()=>validateJobs([{title:"Job",rows:[{service:"Press",quantity,rate}]}])).toThrow();
  expect(()=>validateJobs([])).toThrow();
  expect(()=>validateJobs([{title:"",rows:[]}])).toThrow();
 });
 it("rounds exact fractions per line and permits an explicitly entered zero rate",()=>{
  expect(billTotal(validateJobs([{title:"Job",rows:[{service:"Press",quantity:"3",rate:"0.335"},{service:"Checking",quantity:"1",rate:"0"}]}]))).toBe(BigInt(101));
 });
 it("formats negative cash flow correctly",()=>{expect(formatPkr(BigInt(-50))).toBe("Rs. -0.50");expect(minorToDecimalMinorUnits(BigInt(-150))).toBe("-1.50");});
});
describe("Monthly employee salary",()=>{
 it("tracks partial and remaining salary without floating point",()=>{expect(salaryBalance("30000",["5000","10000"])).toEqual({due:BigInt(3000000),paid:BigInt(1500000),remaining:BigInt(1500000)});});
 it("rejects an inconsistent overpaid salary",()=>{expect(()=>salaryBalance("1000",["1000.01"])).toThrow(/exceed/);});
});
