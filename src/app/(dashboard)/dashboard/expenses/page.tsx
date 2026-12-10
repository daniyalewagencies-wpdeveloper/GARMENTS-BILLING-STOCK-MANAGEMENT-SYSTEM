import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { recordExpense, reverseExpense, saveExpenseCategory } from "@/app/actions/expenses";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; status?: string; categoryId?: string }> }) {
  await connection();
  const { from = "", to = "", status = "", categoryId = "" } = await searchParams;
  const { supabase, user } = await requireOwner();
  let expenseQuery = supabase.from("expenses").select("id,expense_date,description,amount,payment_method,reference,status,category_id").eq("owner_id", user.id).order("expense_date", { ascending: false }).limit(300);
  if (from) expenseQuery = expenseQuery.gte("expense_date", from);
  if (to) expenseQuery = expenseQuery.lte("expense_date", to);
  if (status === "Active" || status === "Reversed") expenseQuery = expenseQuery.eq("status", status);
  if (categoryId) expenseQuery = expenseQuery.eq("category_id", categoryId);
  const [categories, expenses, customers, lots] = await Promise.all([
    supabase.from("expense_categories").select("id,name,is_active").eq("owner_id", user.id).order("name"),
    expenseQuery,
    supabase.from("customers").select("id,name").eq("owner_id", user.id).eq("is_active", true).order("name"),
    supabase.from("stock_lots").select("id,lot_code").eq("owner_id", user.id).order("lot_code"),
  ]);
  const error = categories.error || expenses.error || customers.error || lots.error;
  const categoryById = new Map((categories.data || []).map((category) => [category.id, category.name]));

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-medium text-blue-700">Finance</p>
        <h1 className="mt-1 text-2xl font-semibold">Centralized Expenses</h1>
      </div>
      {error ? <div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load expense data. Migration 007 must be applied in an approved environment.</div> : null}
      <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="border border-slate-200 bg-white p-5">
            <h2 className="font-semibold">Expense category</h2>
            <form action={saveExpenseCategory} className="mt-4 space-y-3">
              <input name="name" required placeholder="Category name" className="h-11 w-full border border-slate-300 px-3 text-sm" />
              <button type="submit" className="h-11 w-full bg-blue-700 text-sm font-semibold text-white">Save category</button>
            </form>
          </section>
          <section className="border border-slate-200 bg-white p-5">
            <h2 className="font-semibold">Manage categories</h2>
            <div className="mt-3 space-y-3">
              {(categories.data || []).map((category) => (
                <form key={category.id} action={saveExpenseCategory} className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[1fr_110px_auto]">
                  <input type="hidden" name="categoryId" value={category.id} />
                  <input name="name" required defaultValue={category.name} className="h-9 min-w-0 border border-slate-300 px-2 text-sm" />
                  <select name="isActive" defaultValue={category.is_active ? "1" : "0"} className="h-9 border border-slate-300 px-2 text-sm"><option value="1">Active</option><option value="0">Inactive</option></select>
                  <button type="submit" className="h-9 bg-slate-900 px-3 text-xs font-semibold text-white">Save</button>
                </form>
              ))}
              {categories.data?.length === 0 ? <p className="text-sm text-slate-500">No categories yet.</p> : null}
            </div>
          </section>
          <section className="border border-slate-200 bg-white p-5">
            <h2 className="font-semibold">Record expense</h2>
            <form action={recordExpense} className="mt-4 space-y-3">
              <select name="categoryId" required className="h-11 w-full border border-slate-300 px-3 text-sm">
                <option value="">Select category</option>
                {(categories.data || []).filter((category) => category.is_active).map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input name="expenseDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="h-11 min-w-0 w-full border border-slate-300 px-3 text-sm" />
                <input name="amount" type="number" min="0.01" step="0.01" required placeholder="Amount" className="h-11 min-w-0 w-full border border-slate-300 px-3 text-sm" />
              </div>
              <textarea name="description" required placeholder="Expense description" className="min-h-20 w-full border border-slate-300 px-3 py-2 text-sm" />
              <select name="paymentMethod" required className="h-11 w-full border border-slate-300 px-3 text-sm">
                <option value="Cash">Cash</option>
                <option value="Bank">Bank</option>
                <option value="JazzCash">JazzCash</option>
                <option value="EasyPaisa">EasyPaisa</option>
                <option value="Cheque">Cheque</option>
              </select>
              <input name="reference" placeholder="Optional reference" className="h-11 w-full border border-slate-300 px-3 text-sm" />
              <select name="customerId" className="h-11 w-full border border-slate-300 px-3 text-sm">
                <option value="">Optional customer</option>
                {(customers.data || []).map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
              </select>
              <select name="stockLotId" className="h-11 w-full border border-slate-300 px-3 text-sm">
                <option value="">Optional stock lot</option>
                {(lots.data || []).map((lot) => <option key={lot.id} value={lot.id}>{lot.lot_code}</option>)}
              </select>
              <input name="idempotencyKey" type="hidden" value="" />
              <button type="submit" className="h-11 w-full bg-blue-700 text-sm font-semibold text-white">Save expense</button>
            </form>
          </section>
        </div>

        <section className="overflow-x-auto border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-4"><h2 className="font-semibold">Expense history</h2>
            <form className="mt-3 flex flex-wrap items-end gap-2">
              <label className="grid gap-1 text-xs">From<input name="from" type="date" defaultValue={from} className="h-9 border border-slate-300 px-2" /></label>
              <label className="grid gap-1 text-xs">To<input name="to" type="date" defaultValue={to} className="h-9 border border-slate-300 px-2" /></label>
              <label className="grid gap-1 text-xs">Category<select name="categoryId" defaultValue={categoryId} className="h-9 border border-slate-300 px-2"><option value="">All</option>{(categories.data || []).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
              <label className="grid gap-1 text-xs">Status<select name="status" defaultValue={status} className="h-9 border border-slate-300 px-2"><option value="">All</option><option>Active</option><option>Reversed</option></select></label>
              <button type="submit" className="h-9 bg-blue-700 px-3 text-xs font-semibold text-white">Filter</button>
            </form>
          </div>
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr><th className="p-3">Date</th><th className="p-3">Category</th><th className="p-3">Description</th><th className="p-3">Method</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3">Action</th></tr>
            </thead>
            <tbody>
              {(expenses.data || []).map((expense) => (
                <tr key={expense.id} className="border-t border-slate-100">
                  <td className="p-3">{expense.expense_date}</td>
                  <td className="p-3">{categoryById.get(expense.category_id) || "-"}</td>
                  <td className="p-3">{expense.description}</td>
                  <td className="p-3">{expense.payment_method}</td>
                  <td className="p-3">{formatPkr(parseMoneyMinor(String(expense.amount)))}</td>
                  <td className="p-3">{expense.status}</td>
                  <td className="p-3">
                    {expense.status === "Active" ? (
                      <form action={reverseExpense} className="flex gap-1">
                        <input type="hidden" name="expenseId" value={expense.id} />
                        <input name="reason" required placeholder="Reason" className="h-8 w-28 border border-slate-300 px-2 text-xs" />
                        <button type="submit" className="text-xs font-semibold text-red-700">Reverse</button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!(expenses.data || []).length ? <tr><td colSpan={7} className="p-8 text-center text-slate-500">No expenses found.</td></tr> : null}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
