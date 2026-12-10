import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { updateBusinessSettings } from "@/app/actions/settings";
import Link from "next/link";
import { AccountSecurity } from "@/components/auth/account-security";
import { BluetoothPrinterPanel } from "@/components/printer/bluetooth-printer-panel";

export default async function SettingsPage() {
  await connection();
  const { supabase, user } = await requireOwner();
  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();
  const { data: settings } = await supabase
    .from("business_settings")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-medium text-blue-700">Application</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-950">Settings</h1>
      </div>
      <div className="mb-6">
        <AccountSecurity email={user.email ?? "Email unavailable"} username={profile?.username ?? null} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <form action={updateBusinessSettings} className="border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-base font-semibold text-slate-900">Business profile</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium">Business name
              <input name="businessName" defaultValue={settings?.business_name || ""} className="h-11 border border-slate-300 px-3" />
            </label>
            <label className="grid gap-2 text-sm font-medium">Logo URL
              <input name="logoUrl" defaultValue={settings?.logo_url || ""} className="h-11 border border-slate-300 px-3" />
            </label>
            <label className="grid gap-2 text-sm font-medium">Phone
              <input name="phone" defaultValue={settings?.phone || ""} className="h-11 border border-slate-300 px-3" />
            </label>
            <label className="grid gap-2 text-sm font-medium">Email
              <input name="email" type="email" defaultValue={settings?.email || ""} className="h-11 border border-slate-300 px-3" />
            </label>
            <label className="grid gap-2 text-sm font-medium md:col-span-2">Address
              <textarea name="address" defaultValue={settings?.address || ""} className="min-h-20 border border-slate-300 px-3 py-2" />
            </label>
            <label className="grid gap-2 text-sm font-medium">Invoice prefix
              <input name="invoicePrefix" defaultValue={settings?.invoice_prefix || "INV-"} className="h-11 border border-slate-300 px-3" />
            </label>
            <label className="grid gap-2 text-sm font-medium">Printer name
              <input name="printerName" defaultValue={settings?.printer_name || ""} className="h-11 border border-slate-300 px-3" />
            </label>
            <label className="grid gap-2 text-sm font-medium">Default paper size
              <select name="printerPaperSize" defaultValue={settings?.printer_paper_size || "a4"} className="h-11 border border-slate-300 px-3">
                <option value="a4">A4</option>
                <option value="58">58 mm</option>
                <option value="80">80 mm</option>
              </select>
            </label>
            <label className="grid gap-2 text-sm font-medium">Invoice header
              <input name="invoiceHeader" defaultValue={settings?.invoice_header || ""} className="h-11 border border-slate-300 px-3" />
            </label>
            <label className="grid gap-2 text-sm font-medium md:col-span-2">Invoice footer
              <textarea name="invoiceFooter" defaultValue={settings?.invoice_footer || ""} className="min-h-16 border border-slate-300 px-3 py-2" />
            </label>
            <label className="grid gap-2 text-sm font-medium md:col-span-2">Terms and conditions
              <textarea name="terms" defaultValue={settings?.terms_and_conditions || ""} className="min-h-24 border border-slate-300 px-3 py-2" />
            </label>
          </div>
          <div className="mt-5 flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="showPreviousOutstanding" defaultChecked={settings?.show_previous_outstanding !== false} /> Show previous outstanding</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="showOptionalReference" defaultChecked={settings?.show_optional_reference !== false} /> Show optional reference</label>
          </div>
          <button type="submit" className="mt-6 h-11 w-full bg-blue-700 px-5 text-sm font-semibold text-white sm:w-48">Save settings</button>
        </form>
        <aside className="border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Bluetooth &amp; Thermal Printer (POSPRO MP-300)</h2>
          <p className="mt-1 mb-4 text-xs text-slate-600">
            Configure direct Bluetooth/USB printing or the Android Print Bridge for 80mm thermal receipts, or use Print Preview for A4/58mm/80mm browser output.
          </p>
          <BluetoothPrinterPanel mode="settings" />
          <div className="mt-5 border-t border-slate-200 pt-4">
            <Link href="/dashboard/invoices" className="inline-flex h-10 items-center border border-blue-700 px-4 text-sm font-semibold text-blue-700">Open invoices</Link>
          </div>
          <p className="mt-6 border-t border-slate-200 pt-4 text-sm text-slate-500">Developed by M&amp;D Technologies</p>
        </aside>
      </div>
    </div>
  );
}
