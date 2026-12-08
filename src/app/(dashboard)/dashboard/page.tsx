import { PackageCheck, ReceiptText, Users } from "lucide-react";

export default function DashboardPage() {
  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-medium text-blue-700">Workspace</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-950">Dashboard</h1>
      </div>

      <section className="border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">Foundation ready</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Authentication and the protected application shell are active. Business metrics and transaction modules begin in the later development phases.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="border border-slate-200 p-4">
            <Users className="size-5 text-blue-700" />
            <p className="mt-3 text-sm font-medium text-slate-900">Master data</p>
            <p className="mt-1 text-xs text-slate-500">Available in Phase 2</p>
          </div>
          <div className="border border-slate-200 p-4">
            <PackageCheck className="size-5 text-blue-700" />
            <p className="mt-3 text-sm font-medium text-slate-900">Stock management</p>
            <p className="mt-1 text-xs text-slate-500">Available in Phase 3</p>
          </div>
          <div className="border border-slate-200 p-4">
            <ReceiptText className="size-5 text-blue-700" />
            <p className="mt-3 text-sm font-medium text-slate-900">Billing engine</p>
            <p className="mt-1 text-xs text-slate-500">Available in Phase 4</p>
          </div>
        </div>
      </section>
    </div>
  );
}
