import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GlucoGuard — Sarah's CGM Dashboard",
  description: "Real-time glucose monitoring dashboard for Dexcom G7",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-white antialiased">
        {children}
      </body>
    </html>
  );
}
