"use client";

import { useState, useEffect } from "react";
import { createClient, getStoreId } from "@/lib/supabase";
import type { Customer, CreditTransaction } from "@/lib/db.types";
import { Plus, Search, User, DollarSign, History, ArrowUpRight, ArrowDownLeft, X } from "lucide-react";
import toast from "react-hot-toast";

export default function ClientesPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [showDebtModal, setShowDebtModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [form, setForm] = useState({ name: "", phone: "" });
  const [abonoAmount, setAbonoAmount] = useState(0);

  const supabase = createClient();

  const loadCustomers = async () => {
    const { data } = await supabase.from("customers").select("*").order("name");
    if (data) setCustomers(data);
  };

  useEffect(() => { loadCustomers(); }, []);

  const handleCreate = async () => {
    if (!form.name) { toast.error("Nombre requerido"); return; }
    const storeId = await getStoreId();
    if (!storeId) return;

    const { error } = await supabase.from("customers").insert({
      store_id: storeId, name: form.name, phone: form.phone || null, debt: 0,
    });
    if (error) { toast.error("Error al crear"); return; }
    toast.success("Cliente creado");
    setShowModal(false);
    setForm({ name: "", phone: "" });
    loadCustomers();
  };

  const viewDebt = async (customer: Customer) => {
    setSelectedCustomer(customer);
    const { data } = await supabase
      .from("credit_transactions")
      .select("*")
      .eq("customer_id", customer.id)
      .order("created_at", { ascending: false });
    if (data) setTransactions(data);
    setShowDebtModal(true);
  };

  const registerPayment = async () => {
    if (!selectedCustomer || abonoAmount <= 0) { toast.error("Monto inválido"); return; }
    if (abonoAmount > selectedCustomer.debt) { toast.error("El abono no puede exceder la deuda"); return; }

    const newDebt = selectedCustomer.debt - abonoAmount;
    const { error } = await supabase.from("customers").update({ debt: newDebt }).eq("id", selectedCustomer.id);
    if (error) { toast.error("Error al registrar abono"); return; }

    await supabase.from("credit_transactions").insert({
      customer_id: selectedCustomer.id,
      sale_id: null,
      type: "payment",
      amount: abonoAmount,
      balance_after: newDebt,
    });

    toast.success("Abono registrado");
    setAbonoAmount(0);
    loadCustomers();
    if (selectedCustomer) viewDebt({ ...selectedCustomer, debt: newDebt });
  };

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.phone || "").includes(search)
  );

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Clientes</h1>
        <button onClick={() => { setShowModal(true); setForm({ name: "", phone: "" }); }}
          className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700">
          <Plus size={20} /> Nuevo Cliente
        </button>
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
        <input type="text" placeholder="Buscar cliente..." value={search} onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((customer) => (
          <div key={customer.id} className="bg-white rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                  <User size={20} className="text-gray-500" />
                </div>
                <div>
                  <p className="font-medium">{customer.name}</p>
                  {customer.phone && <p className="text-sm text-gray-500">{customer.phone}</p>}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500">Deuda</p>
                <p className={`font-bold text-lg ${customer.debt > 0 ? "text-red-600" : "text-green-600"}`}>
                  ${customer.debt.toLocaleString()}
                </p>
              </div>
              <button onClick={() => viewDebt(customer)}
                className="flex items-center gap-1 text-sm text-emerald-600 hover:text-emerald-700">
                <History size={16} /> Historial
              </button>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-md mx-4 p-6">
            <h2 className="text-xl font-bold mb-6">Nuevo Cliente</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Nombre</label>
                <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Teléfono</label>
                <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowModal(false)}
                className="flex-1 py-3 border rounded-lg font-medium hover:bg-gray-50">Cancelar</button>
              <button onClick={handleCreate}
                className="flex-1 py-3 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700">Crear</button>
            </div>
          </div>
        </div>
      )}

      {showDebtModal && selectedCustomer && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg mx-4 p-6 max-h-[80vh] overflow-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">{selectedCustomer.name}</h2>
              <button onClick={() => setShowDebtModal(false)} className="text-gray-400"><X size={24} /></button>
            </div>

            <p className="text-3xl font-bold text-center mb-6">
              ${selectedCustomer.debt.toLocaleString()}
              <span className="text-sm font-normal text-gray-500 ml-2">deuda total</span>
            </p>

            <div className="flex gap-2 mb-6">
              <input type="number" placeholder="Monto del abono..." value={abonoAmount || ""}
                onChange={(e) => setAbonoAmount(Number(e.target.value) || 0)}
                className="flex-1 border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              <button onClick={registerPayment}
                className="bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700">
                Abonar
              </button>
            </div>

            <h3 className="font-medium mb-3">Historial de movimientos</h3>
            <div className="space-y-2">
              {transactions.length === 0 ? (
                <p className="text-gray-400 text-sm">Sin movimientos</p>
              ) : (
                transactions.map((t) => (
                  <div key={t.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      {t.type === "credit" ? (
                        <ArrowUpRight size={16} className="text-red-500" />
                      ) : (
                        <ArrowDownLeft size={16} className="text-green-500" />
                      )}
                      <span className="text-sm capitalize">{t.type === "credit" ? "Venta a crédito" : "Abono"}</span>
                    </div>
                    <div className="text-right">
                      <p className={`font-medium ${t.type === "credit" ? "text-red-600" : "text-green-600"}`}>
                        {t.type === "credit" ? "+" : "-"}${t.amount.toLocaleString()}
                      </p>
                      <p className="text-xs text-gray-400">
                        {new Date(t.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
