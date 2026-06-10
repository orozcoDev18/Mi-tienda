"use client";

import { useState, useEffect } from "react";
import { createClient, getStoreId } from "@/lib/supabase";
import type { CashRegister, Sale, Payment } from "@/lib/db.types";
import { DollarSign, Clock, TrendingUp, TrendingDown, Wallet, X } from "lucide-react";
import toast from "react-hot-toast";

export default function CajaPage() {
  const [register, setRegister] = useState<CashRegister | null>(null);
  const [openingAmount, setOpeningAmount] = useState(0);
  const [closingAmount, setClosingAmount] = useState(0);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [todaySales, setTodaySales] = useState<Sale[]>([]);
  const [todayPayments, setTodayPayments] = useState<Payment[]>([]);
  const [cashInRegister, setCashInRegister] = useState(0);

  const supabase = createClient();

  const loadRegister = async () => {
    const storeId = await getStoreId();
    if (!storeId) return;

    const { data } = await supabase
      .from("cash_register")
      .select("*")
      .eq("store_id", storeId)
      .eq("status", "open")
      .limit(1)
      .single();

    setRegister(data || null);

    if (data) {
      const today = new Date().toISOString().split("T")[0];
      const { data: sales } = await supabase
        .from("sales")
        .select("*, payments(*)")
        .eq("store_id", storeId)
        .gte("created_at", today)
        .neq("status", "credit");

      if (sales) {
        setTodaySales(sales);
        const allPayments = sales.flatMap((s: any) => s.payments || []);
        setTodayPayments(allPayments);
        const cash = allPayments
          .filter((p: Payment) => p.method === "cash")
          .reduce((sum: number, p: Payment) => sum + p.amount, 0);
        setCashInRegister(cash);
      }
    }
  };

  useEffect(() => { loadRegister(); }, []);

  const openRegister = async () => {
    const storeId = await getStoreId();
    if (!storeId) return;

    const { error } = await supabase.from("cash_register").insert({
      store_id: storeId,
      opening_balance: openingAmount,
      status: "open",
    });
    if (error) { toast.error("Error al abrir caja"); return; }
    toast.success("Caja abierta");
    loadRegister();
  };

  const closeRegister = async () => {
    if (!register) return;
    const expected = register.opening_balance + cashInRegister;

    const { error } = await supabase
      .from("cash_register")
      .update({
        closed_at: new Date().toISOString(),
        expected_balance: expected,
        actual_balance: closingAmount,
        status: "closed",
      })
      .eq("id", register.id);

    if (error) { toast.error("Error al cerrar caja"); return; }
    toast.success("Caja cerrada");
    setShowCloseModal(false);
    loadRegister();
  };

  const totalSales = todaySales.reduce((sum, s) => sum + s.total, 0);

  if (!register) {
    return (
      <div className="p-4 md:p-6">
        <h1 className="text-xl md:text-2xl font-bold mb-6">Caja</h1>
        <div className="bg-white dark:bg-gray-900 rounded-xl p-6 md:p-8 shadow-sm dark:shadow-gray-950 text-center">
          <Wallet size={48} className="mx-auto mb-4 text-gray-300 dark:text-gray-600" />
          <h2 className="text-lg md:text-xl font-bold mb-2">Caja Cerrada</h2>
          <p className="text-gray-500 dark:text-gray-400 mb-6">Abre la caja para iniciar la jornada</p>
          <div className="flex justify-center mb-4">
            <input type="number" placeholder="Efectivo inicial..." value={openingAmount || ""}
              onChange={(e) => setOpeningAmount(Number(e.target.value) || 0)}
              className="w-full max-w-xs border rounded-lg dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 px-4 py-3 text-center focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <button onClick={openRegister} disabled={openingAmount <= 0}
            className="bg-emerald-600 text-white px-8 py-3 rounded-lg font-bold hover:bg-emerald-700 disabled:opacity-50 text-sm md:text-base">
            Abrir Caja
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
        <h1 className="text-xl md:text-2xl font-bold">Caja</h1>
        <button onClick={() => setShowCloseModal(true)}
          className="bg-red-600 text-white px-4 py-2.5 rounded-lg hover:bg-red-700 text-sm md:text-base self-start md:self-auto">
          Cerrar Caja
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white dark:bg-gray-900 rounded-xl p-6 shadow-sm dark:shadow-gray-950">
          <div className="flex items-center gap-3 mb-2">
            <Clock size={20} className="text-blue-500" />
            <span className="text-sm text-gray-500 dark:text-gray-400">Apertura</span>
          </div>
          <p className="text-2xl font-bold">${register.opening_balance.toLocaleString()}</p>
          <p className="text-sm text-gray-400 dark:text-gray-500">
            {new Date(register.opened_at).toLocaleString()}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl p-6 shadow-sm dark:shadow-gray-950">
          <div className="flex items-center gap-3 mb-2">
            <TrendingUp size={20} className="text-emerald-500" />
            <span className="text-sm text-gray-500 dark:text-gray-400">Ventas del día</span>
          </div>
          <p className="text-2xl font-bold">${totalSales.toLocaleString()}</p>
          <p className="text-sm text-gray-400 dark:text-gray-500">{todaySales.length} transacciones</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl p-6 shadow-sm dark:shadow-gray-950">
          <div className="flex items-center gap-3 mb-2">
            <DollarSign size={20} className="text-amber-500" />
            <span className="text-sm text-gray-500 dark:text-gray-400">Efectivo en caja</span>
          </div>
          <p className="text-2xl font-bold">${(register.opening_balance + cashInRegister).toLocaleString()}</p>
          <p className="text-sm text-gray-400 dark:text-gray-500">base + ventas en efectivo</p>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm dark:shadow-gray-950 overflow-x-auto">
        <div className="p-4 border-b dark:border-gray-700">
          <h2 className="font-bold">Ventas del día</h2>
        </div>
        <table className="w-full min-w-[600px]">
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Hora</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400"># Factura</th>
              <th className="text-right px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Total</th>
              <th className="text-right px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Método</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {todaySales.length === 0 ? (
              <tr><td colSpan={4} className="text-center py-8 text-gray-400 dark:text-gray-500">Sin ventas hoy</td></tr>
            ) : (
              todaySales.map((sale) => (
                <tr key={sale.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                  <td className="px-4 py-3 text-sm">
                    {new Date(sale.created_at).toLocaleTimeString()}
                  </td>
                  <td className="px-4 py-3 text-sm font-mono">{sale.id.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-sm text-right font-medium">${sale.total.toLocaleString()}</td>
                  <td className="px-4 py-3 text-sm text-right">
                    {(sale as any).payments?.map((p: Payment) => (
                      <span key={p.id} className="inline-block bg-gray-100 dark:bg-gray-700 rounded px-2 py-0.5 text-xs ml-1">
                        {p.method === "cash" ? "Efectivo" : p.method === "transfer" ? "Transferencia" : "Tarjeta"}
                      </span>
                    ))}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showCloseModal && (
        <div className="fixed inset-0 bg-black/50 flex items-end md:items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-t-2xl md:rounded-2xl w-full max-w-md md:mx-4 p-5 md:p-6">
            <div className="flex items-center justify-between mb-4 md:mb-6">
              <h2 className="text-lg md:text-xl font-bold">Cierre de Caja</h2>
              <button onClick={() => setShowCloseModal(false)} className="text-gray-400 dark:text-gray-500"><X size={24} /></button>
            </div>

            <div className="space-y-3 md:space-y-4 mb-6">
              <div className="flex justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg text-sm md:text-base">
                <span>Efectivo inicial</span>
                <span className="font-bold">${register.opening_balance.toLocaleString()}</span>
              </div>
              <div className="flex justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg text-sm md:text-base">
                <span>Ventas en efectivo</span>
                <span className="font-bold">${cashInRegister.toLocaleString()}</span>
              </div>
              <div className="flex justify-between p-3 bg-emerald-50 dark:bg-emerald-900/50 rounded-lg text-sm md:text-base">
                <span className="font-medium">Efectivo esperado</span>
                <span className="font-bold">${(register.opening_balance + cashInRegister).toLocaleString()}</span>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Efectivo real contado</label>
                <input type="number" value={closingAmount || ""}
                  onChange={(e) => setClosingAmount(Number(e.target.value) || 0)}
                  className="w-full border rounded-lg dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 px-4 py-3 text-center text-xl md:text-2xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              {closingAmount > 0 && (
                <div className={`flex justify-between p-3 rounded-lg text-sm md:text-base ${closingAmount === register.opening_balance + cashInRegister ? "bg-green-50 dark:bg-green-900/30" : "bg-yellow-50 dark:bg-yellow-900/30"}`}>
                  <span>Diferencia</span>
                  <span className={`font-bold ${closingAmount === register.opening_balance + cashInRegister ? "text-green-600 dark:text-green-400" : "text-yellow-600 dark:text-yellow-400"}`}>
                    ${(closingAmount - (register.opening_balance + cashInRegister)).toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            <button onClick={closeRegister}
              className="w-full py-3 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700 text-sm md:text-base">
              Confirmar Cierre
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
