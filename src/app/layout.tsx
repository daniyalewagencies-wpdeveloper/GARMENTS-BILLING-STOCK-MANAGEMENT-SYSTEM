import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Garments Billing & Stock Management",
  description: "Commercial garments billing and stock management system developed by M&D Technologies.",
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
