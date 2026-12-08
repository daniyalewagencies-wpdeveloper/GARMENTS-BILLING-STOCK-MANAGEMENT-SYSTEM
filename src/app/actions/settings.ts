"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth/owner";

export async function updateBusinessSettings(formData: FormData) {
  const { supabase } = await requireOwner();
  const paperSize = formData.get("printerPaperSize")?.toString();
  const settings = {
    business_name: formData.get("businessName")?.toString() || "",
    logo_url: formData.get("logoUrl")?.toString() || "",
    phone: formData.get("phone")?.toString() || "",
    email: formData.get("email")?.toString() || "",
    address: formData.get("address")?.toString() || "",
    invoice_header: formData.get("invoiceHeader")?.toString() || "",
    invoice_footer: formData.get("invoiceFooter")?.toString() || "",
    terms_and_conditions: formData.get("terms")?.toString() || "",
    invoice_prefix: formData.get("invoicePrefix")?.toString() || "INV-",
    show_previous_outstanding: formData.get("showPreviousOutstanding") === "on",
    show_optional_reference: formData.get("showOptionalReference") === "on",
    printer_name: formData.get("printerName")?.toString() || "",
    printer_paper_size: paperSize === "58" || paperSize === "80" ? paperSize : "a4",
  };
  const { error } = await supabase.rpc("update_business_settings", { p_settings: settings });
  if (error) throw new Error(error.message);
  revalidatePath("/settings");
  revalidatePath("/dashboard");
}

