export default function SettingsPage() {
  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-medium text-blue-700">Application</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-950">Settings</h1>
      </div>
      <section className="border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">Owner account</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Business profile, invoice settings, account controls, and data management are implemented in later phases.
        </p>
        <p className="mt-6 border-t border-slate-200 pt-5 text-sm text-slate-500">Developed by M&D Technologies</p>
      </section>
    </div>
  );
}
