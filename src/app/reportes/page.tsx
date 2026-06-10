"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase";
import type { Sale, SaleItem, Product } from "@/lib/db.types";
import { BarChart3, TrendingUp, Package, DollarSign, ArrowUp } from "lucide-react";

type Period = "day" | "week" | "month";

export default function ReportesPage() {
  const [period, setPeriod] = useState<Period>("day");
  const [sales, setSales] = useState<(Sale & { items?: (SaleItem & { product?: Product })[] })[]>([]);
  const [topProducts, setTopProducts] = useState<{ name: string; total: number; quantity: number; profit: number }[]>([]);

  const supabase = createClient();

  useEffect(() => {
    loadData();
  }, [period]);

  const loadData = async () => {
    const now = new Date();
    let from: Date;

    switch (period) {
      case "day":
        from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case "week":
        from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
        break;
      case "month":
        from = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
    }

    const { data: salesData } = await supabase
      .from("sales")
      .select("*, sale_items(*, products(*))")
      .gte("created_at", from.toISOString())
      .order("created_at", { ascending: false });

    if (salesData) {
      setSales(salesData as any);
      computeTopProducts(salesData as any);
    }
  };

  const computeTopProducts = (salesData: any[]) => {
    const productMap = new Map<string, { name: string; total: number; quantity: number; purchasePrice: number }>();

    for (const sale of salesData) {
      for (const item of sale.sale_items || []) {
        const existing = productMap.get(item.product_id);
        const profit = (item.unit_price - item.products.purchase_price) * item.quantity;
        if (existing) {
          existing.total += item.subtotal;
          existing.quantity += item.quantity;
        } else {
          productMap.set(item.product_id, {
            name: item.products.name,
            total: item.subtotal,
            quantity: item.quantity,
            purchasePrice: item.products.purchase_price,
          });
        }
      }
    }

    const sorted = Array.from(productMap.entries())
      .map(([_, v]) => ({
        name: v.name,
        total: v.total,
        quantity: v.quantity,
        profit: v.total - (v.purchasePrice * v.quantity),
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    setTopProducts(sorted);
  };

  const totalRevenue = sales.reduce((sum, s) => sum + s.total, 0);
  const totalCost = sales.reduce((sum, s) => {
    return sum + (s as any).sale_items?.reduce((acc: number, item: any) => {
      return acc + (item.products?.purchase_price || 0) * item.quantity;
    }, 0) || 0;
  }, 0);
  const totalProfit = totalRevenue - totalCost;

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
        <h1 className="text-xl md:text-2xl font-bold">Reportes</h1>
        <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 md:overflow-visible md:pb-0">
          {(["day", "week", "month"] as Period[]).map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm font-medium ${period === p ? "bg-emerald-600 text-white" : "bg-white dark:bg-gray-900 border dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"}`}>
              {p === "day" ? "Hoy" : p === "week" ? "Esta Semana" : "Este Mes"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white dark:bg-gray-900 rounded-xl p-6 shadow-sm dark:shadow-gray-950">
          <div className="flex items-center gap-3 mb-2">
            <DollarSign size={20} className="text-emerald-500" />
            <span className="text-sm text-gray-500 dark:text-gray-400">Ingresos</span>
          </div>
          <p className="text-3xl font-bold">${totalRevenue.toLocaleString()}</p>
          <p className="text-sm text-gray-400 dark:text-gray-500">{sales.length} ventas</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl p-6 shadow-sm dark:shadow-gray-950">
          <div className="flex items-center gap-3 mb-2">
            <Package size={20} className="text-blue-500" />
            <span className="text-sm text-gray-500 dark:text-gray-400">Costo de productos</span>
          </div>
          <p className="text-3xl font-bold">${totalCost.toLocaleString()}</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl p-6 shadow-sm dark:shadow-gray-950">
          <div className="flex items-center gap-3 mb-2">
            <TrendingUp size={20} className="text-amber-500" />
            <span className="text-sm text-gray-500 dark:text-gray-400">Ganancia Neta</span>
          </div>
          <p className={`text-3xl font-bold ${totalProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600"}`}>
            ${totalProfit.toLocaleString()}
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500">
            {totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : 0}% margen
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm dark:shadow-gray-950 p-6">
        <div className="flex items-center gap-2 mb-4">
          <ArrowUp size={20} className="text-emerald-500" />
          <h2 className="font-bold">Productos Más Vendidos</h2>
        </div>
        {topProducts.length === 0 ? (
          <p className="text-gray-400 dark:text-gray-500 text-center py-8">Sin datos en este período</p>
        ) : (
          <div className="space-y-3">
            {topProducts.map((product, index) => (
              <div key={product.name} className="flex items-start gap-3 md:gap-4">
                <span className="w-6 md:w-8 text-center font-bold text-gray-400 dark:text-gray-500 text-sm md:text-base">#{index + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col md:flex-row md:justify-between mb-1 gap-1">
                    <span className="font-medium text-sm md:text-base truncate">{product.name}</span>
                    <span className="text-xs md:text-sm text-gray-500 dark:text-gray-400 shrink-0">{product.quantity} vendidos</span>
                  </div>
                  <div className="flex justify-between text-xs md:text-sm">
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">${product.total.toLocaleString()}</span>
                    <span className="text-blue-600 dark:text-blue-400">Ganancia: ${product.profit.toLocaleString()}</span>
                  </div>
                  <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-1.5 md:h-2 mt-1.5">
                    <div className="bg-emerald-500 h-1.5 md:h-2 rounded-full" style={{
                      width: `${(product.total / topProducts[0].total) * 100}%`
                    }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
