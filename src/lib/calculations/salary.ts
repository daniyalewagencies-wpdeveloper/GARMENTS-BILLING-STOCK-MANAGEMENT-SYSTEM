import { parseMoneyMinor } from "./money";
export function salaryBalance(amountDue:string,activePayments:readonly string[]) {
  const due=parseMoneyMinor(amountDue);
  const paid=activePayments.reduce((sum,payment)=>sum+parseMoneyMinor(payment),BigInt(0));
  if(paid>due)throw new Error("Salary payments exceed the recorded amount due.");
  return {due,paid,remaining:due-paid};
}
