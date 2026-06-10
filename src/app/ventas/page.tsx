"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { createClient, getStoreId } from "@/lib/supabase";
import type { Product, Customer, Payment } from "@/lib/db.types";
import { Search, X, Plus, Minus, Trash2, User, CreditCard, Banknote, Smartphone, ArrowLeft } from "lucide-react";
import toast from "react-hot-toast";

interface CartItem {
  product: Product;
  quantity: number;
}

interface PaymentEntry {
  method: Payment["method"];
  amount: number;
}

export default function VentasPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showCustomers, setShowCustomers] = useState(false);
  const [payments, setPayments] = useState<PaymentEntry[]>([{ method: "cash", amount: 0 }]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isCredit, setIsCredit] = useState(false);
  const [finishLoading, setFinishLoading] = useState(false);

  const barcodeRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const supabase = createClient();

  useEffect(() => {
    barcodeRef.current?.focus();
  }, []);

  useEffect(() => {
    if (search.length > 1) {
      supabase
        .from("products")
        .select("*")
        .or(`name.ilike.%${search}%,barcode.ilike.%${search}%`)
        .limit(10)
        .then(({ data }) => {
          if (data) setProducts(data);
          setShowResults(true);
        });
    } else {
      setShowResults(false);
    }
  }, [search]);

  useEffect(() => {
    if (customerSearch.length > 1) {
      supabase
        .from("customers")
        .select("*")
        .or(`name.ilike.%${customerSearch}%,phone.ilike.%${customerSearch}%`)
        .limit(10)
        .then(({ data }) => {
          if (data) setCustomers(data);
          setShowCustomers(true);
        });
    } else {
      setShowCustomers(false);
    }
  }, [customerSearch]);

  const handleBarcode = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      const barcode = (e.target as HTMLInputElement).value.trim();
      if (!barcode) return;
      addProductByBarcode(barcode);
      (e.target as HTMLInputElement).value = "";
    }
  }, []);

  const addProductByBarcode = async (barcode: string) => {
    const { data } = await supabase
      .from("products")
      .select("*")
      .eq("barcode", barcode)
      .single();

    if (data) {
      addToCart(data);
    } else {
      toast.error("Producto no encontrado");
    }
  };

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          toast.error("Stock insuficiente");
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      if (product.stock <= 0) {
        toast.error("Stock insuficiente");
        return prev;
      }
      return [...prev, { product, quantity: 1 }];
    });
    setSearch("");
    setShowResults(false);
    barcodeRef.current?.focus();
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.max(1, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const total = cart.reduce((sum, item) => sum + item.product.sale_price * item.quantity, 0);

  const openPayment = () => {
    setPayments([{ method: "cash", amount: 0 }]);
    setIsCredit(false);
    setShowPaymentModal(true);
  };

  const closePayment = () => {
    setShowPaymentModal(false);
  };

  const addPaymentMethod = () => {
    setPayments((prev) => [...prev, { method: "cash", amount: 0 }]);
  };

  const updatePayment = (index: number, updates: Partial<PaymentEntry>) => {
    setPayments((prev) =>
      prev.map((p, i) => (i === index ? { ...p, ...updates } : p))
    );
  };

  const removePayment = (index: number) => {
    setPayments((prev) => prev.filter((_, i) => i !== index));
  };

  const totalPayments = payments.reduce((sum, p) => sum + p.amount, 0);
  const change = totalPayments - total;
  const isPaymentValid = totalPayments >= total;

  const finishSale = async () => {
    if (cart.length === 0) return;
    setFinishLoading(true);

    try {
      const storeIdForSale = await getStoreId();
      if (!storeIdForSale) throw new Error("No store configured");

      const saleTotal = isCredit ? total : 0;

      const { data: sale, error: saleError } = await supabase
        .from("sales")
        .insert({
          store_id: storeIdForSale,
          customer_id: customer?.id || null,
          total,
          status: isCredit ? "credit" : "completed",
        })
        .select()
        .single();

      if (saleError) throw saleError;

      const saleItems = cart.map((item) => ({
        sale_id: sale.id,
        product_id: item.product.id,
        quantity: item.quantity,
        unit_price: item.product.sale_price,
        subtotal: item.product.sale_price * item.quantity,
      }));

      const { error: itemsError } = await supabase.from("sale_items").insert(saleItems);
      if (itemsError) throw itemsError;

      if (!isCredit) {
        const validPayments = payments.filter((p) => p.amount > 0);
        const { error: payError } = await supabase.from("payments").insert(
          validPayments.map((p) => ({
            sale_id: sale.id,
            method: p.method,
            amount: p.amount,
          }))
        );
        if (payError) throw payError;
      }

      for (const item of cart) {
        const { error: stockError } = await supabase
          .from("products")
          .update({ stock: item.product.stock - item.quantity })
          .eq("id", item.product.id);
        if (stockError) throw stockError;
      }

      if (isCredit && customer) {
        const newDebt = customer.debt + total;
        await supabase
          .from("customers")
          .update({ debt: newDebt })
          .eq("id", customer.id);

        await supabase.from("credit_transactions").insert({
          customer_id: customer.id,
          sale_id: sale.id,
          type: "credit",
          amount: total,
          balance_after: newDebt,
        });
      }

      toast.success("Venta completada");
      setCart([]);
      setCustomer(null);
      setCustomerSearch("");
      setShowPaymentModal(false);
    } catch (err) {
      toast.error("Error al procesar la venta");
      console.error(err);
    } finally {
      setFinishLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen h-dvh">
      <div className="flex-1 flex flex-col">
        <div className="bg-white dark:bg-gray-900 border-b dark:border-gray-700 p-3 md:p-4">
          <div className="flex flex-col md:flex-row gap-2 md:gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" size={20} />
              <input
                ref={searchRef}
                type="text"
                placeholder="Buscar producto por nombre..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && products.length > 0) {
                    addToCart(products[0]);
                  }
                }}
                className="w-full pl-10 pr-4 py-3 border dark:border-gray-600 rounded-lg dark:bg-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {showResults && products.length > 0 && (
                <div className="absolute top-full left-0 right-0 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg mt-1 shadow-lg z-10 max-h-60 overflow-auto">
                  {products.map((product) => (
                    <button
                      key={product.id}
                      onClick={() => addToCart(product)}
                      className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      <div>
                        <p className="font-medium">{product.name}</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{product.barcode}</p>
                      </div>
                      <p className="font-bold text-emerald-600 dark:text-emerald-400">
                        ${product.sale_price.toLocaleString()}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              ref={barcodeRef}
              type="text"
              placeholder="Código de barras..."
              onKeyDown={handleBarcode}
              className="w-full md:w-48 px-4 py-3 border dark:border-gray-600 rounded-lg dark:bg-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-center uppercase"
            />
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {cart.length === 0 ? (
            <div className="h-full flex items-center justify-center text-gray-400 dark:text-gray-500">
              <div className="text-center">
                <ShoppingCartIcon className="mx-auto mb-4" size={64} />
                <p className="text-lg">Carrito vacío</p>
                <p className="text-sm">Escanea un código de barras o busca un producto</p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {cart.map((item) => (
                <div
                  key={item.product.id}
                  className="bg-white dark:bg-gray-900 rounded-lg p-3 md:p-4 flex items-center gap-2 md:gap-4 shadow-sm dark:shadow-gray-950"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm md:text-base truncate">{item.product.name}</p>
                    <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400">
                      ${item.product.sale_price.toLocaleString()} c/u
                    </p>
                  </div>
                  <div className="flex items-center gap-1 md:gap-2 shrink-0">
                    <button
                      onClick={() => updateQuantity(item.product.id, -1)}
                      className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-700"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-6 md:w-8 text-center font-bold text-sm md:text-base">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.product.id, 1)}
                      className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-700"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <p className="w-20 md:w-24 text-right font-bold text-sm md:text-base shrink-0">
                    ${(item.product.sale_price * item.quantity).toLocaleString()}
                  </p>
                  <button
                    onClick={() => removeItem(item.product.id)}
                    className="text-red-400 dark:text-red-400 hover:text-red-600 dark:hover:text-red-400 shrink-0"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-gray-900 border-t dark:border-gray-700 p-3 md:p-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <div className="relative">
              <div className="flex items-center gap-2">
                <User size={18} className="text-gray-400 dark:text-gray-500 shrink-0" />
                <input
                  type="text"
                  placeholder="Cliente (opcional)..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="w-full md:w-auto border dark:border-gray-600 rounded px-3 py-2 text-sm dark:bg-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                {customer && (
                  <button
                    onClick={() => {
                      setCustomer(null);
                      setCustomerSearch("");
                    }}
                    className="text-red-400 dark:text-red-400 hover:text-red-600 dark:hover:text-red-400 shrink-0"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              {showCustomers && customers.length > 0 && (
                <div className="absolute bottom-full left-0 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg mb-1 shadow-lg z-10 w-full md:w-64">
                  {customers.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setCustomer(c);
                        setCustomerSearch(c.name);
                        setShowCustomers(false);
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      <p className="font-medium">{c.name}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{c.phone}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="text-right">
              <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400">Total</p>
              <p className="text-2xl md:text-3xl font-bold">${total.toLocaleString()}</p>
            </div>
          </div>
          <div className="flex gap-2 md:gap-3">
            <button
              onClick={() => {
                setIsCredit(true);
                if (!customer) {
                  toast.error("Selecciona un cliente para venta a crédito");
                  return;
                }
                finishSale();
              }}
              disabled={cart.length === 0}
              className="flex-1 py-3 rounded-lg font-bold text-sm bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Fiar (Crédito)
            </button>
            <button
              onClick={openPayment}
              disabled={cart.length === 0}
              className="flex-1 py-3 rounded-lg font-bold text-sm bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cobrar
            </button>
          </div>
        </div>
      </div>

      {showPaymentModal && (
        <div className="fixed inset-0 bg-black/50 flex items-end md:items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-t-2xl md:rounded-2xl w-full max-w-lg md:mx-4 p-5 md:p-6 max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between mb-4 md:mb-6">
              <h2 className="text-lg md:text-xl font-bold">Cobrar</h2>
              <button onClick={closePayment} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={24} />
              </button>
            </div>

            <p className="text-2xl md:text-3xl font-bold text-center mb-4 md:mb-6">${total.toLocaleString()}</p>

            <div className="space-y-3 mb-4 md:mb-6">
              {payments.map((payment, index) => (
                <div key={index} className="flex gap-2 items-center">
                  <select
                    value={payment.method}
                    onChange={(e) => updatePayment(index, { method: e.target.value as Payment["method"] })}
                    className="border dark:border-gray-600 rounded-lg px-3 py-2 text-sm flex-1 md:flex-none dark:bg-gray-800 dark:text-gray-100"
                  >
                    <option value="cash">Efectivo</option>
                    <option value="transfer">Transferencia</option>
                    <option value="card">Tarjeta</option>
                  </select>
                  <div className="relative flex-[2]">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500">$</span>
                    <input
                      type="number"
                      value={payment.amount || ""}
                      onChange={(e) => updatePayment(index, { amount: Number(e.target.value) || 0 })}
                      className="w-full pl-8 pr-4 py-2 border dark:border-gray-600 rounded-lg dark:bg-gray-800 dark:text-gray-100"
                      placeholder="0"
                    />
                  </div>
                  {payments.length > 1 && (
                    <button onClick={() => removePayment(index)} className="text-red-400 shrink-0">
                      <X size={18} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={addPaymentMethod}
              className="w-full py-2 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-500 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500 mb-4"
            >
              + Añadir otro método de pago
            </button>

            <div className="border-t dark:border-gray-700 pt-4 space-y-2 mb-6">
              <div className="flex justify-between text-sm">
                <span>Total pagado</span>
                <span className="font-bold">${totalPayments.toLocaleString()}</span>
              </div>
              {totalPayments >= total && (
                <div className="flex justify-between text-sm text-emerald-600 dark:text-emerald-400">
                  <span>Cambio</span>
                  <span className="font-bold">${change.toLocaleString()}</span>
                </div>
              )}
            </div>

            <button
              onClick={finishSale}
              disabled={!isPaymentValid || finishLoading}
              className="w-full py-3 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {finishLoading ? "Procesando..." : "Confirmar Venta"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ShoppingCartIcon({ className, size }: { className?: string; size?: number }) {
  return (
    <svg
      className={className}
      width={size || 64}
      height={size || 64}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M6.5 17.5h11m-11 0a2 2 0 100 4 2 2 0 000-4zm11 0a2 2 0 100 4 2 2 0 000-4zM2 3h2l1.5 4m0 0L7 12.5h10l1.5-5.5H5.5z" />
    </svg>
  );
}
