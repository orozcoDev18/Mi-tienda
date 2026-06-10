"use client";

import Sidebar from "@/components/sidebar";

export default function InventarioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <main className="lg:pl-64">{children}</main>
    </div>
  );
}
