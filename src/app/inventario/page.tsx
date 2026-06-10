"use client";

import { useState, useEffect } from "react";
import { createClient, getStoreId } from "@/lib/supabase";
import type { Product, Category } from "@/lib/db.types";
import { Plus, Search, Edit2, Trash2, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";

export default function InventarioPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({
    barcode: "",
    name: "",
    category_id: "",
    purchase_price: 0,
    sale_price: 0,
    stock: 0,
    min_stock: 0,
  });

  const supabase = createClient();

  const loadProducts = async () => {
    const { data } = await supabase
      .from("products")
      .select("*, categories(name)")
      .order("name");
    if (data) setProducts(data as any);
  };

  const loadCategories = async () => {
    const { data } = await supabase.from("categories").select("*").order("name");
    if (data) setCategories(data);
  };

  useEffect(() => {
    loadProducts();
    loadCategories();
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ barcode: "", name: "", category_id: "", purchase_price: 0, sale_price: 0, stock: 0, min_stock: 0 });
    setShowModal(true);
  };

  const openEdit = (product: Product) => {
    setEditing(product);
    setForm({
      barcode: product.barcode,
      name: product.name,
      category_id: product.category_id || "",
      purchase_price: product.purchase_price,
      sale_price: product.sale_price,
      stock: product.stock,
      min_stock: product.min_stock,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.barcode) {
      toast.error("Nombre y código de barras son requeridos");
      return;
    }

    const storeId = await getStoreId();
    if (!storeId) { toast.error("No hay tienda configurada"); return; }

    const payload = {
      store_id: storeId,
      barcode: form.barcode,
      name: form.name,
      category_id: form.category_id || null,
      purchase_price: form.purchase_price,
      sale_price: form.sale_price,
      stock: form.stock,
      min_stock: form.min_stock,
    };

    if (editing) {
      const { error } = await supabase.from("products").update(payload).eq("id", editing.id);
      if (error) { toast.error("Error al actualizar"); return; }
      toast.success("Producto actualizado");
    } else {
      const { error } = await supabase.from("products").insert(payload);
      if (error) { toast.error("Error al crear"); return; }
      toast.success("Producto creado");
    }

    setShowModal(false);
    loadProducts();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este producto?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) { toast.error("Error al eliminar"); return; }
    toast.success("Producto eliminado");
    loadProducts();
  };

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
        <h1 className="text-xl md:text-2xl font-bold">Inventario</h1>
        <button onClick={openNew} className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2.5 rounded-lg hover:bg-emerald-700 self-start md:self-auto text-sm md:text-base">
          <Plus size={18} /> Nuevo Producto
        </button>
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" size={20} />
        <input
          type="text"
          placeholder="Buscar por nombre o código de barras..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
        />
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm dark:shadow-gray-950 overflow-x-auto">
        <table className="w-full min-w-[680px]">
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Código</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Producto</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Categoría</th>
              <th className="text-right px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Costo</th>
              <th className="text-right px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Precio Venta</th>
              <th className="text-right px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Stock</th>
              <th className="text-right px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-gray-700">
            {filtered.map((product) => {
              const lowStock = product.stock <= product.min_stock;
              return (
                <tr key={product.id} className={`hover:bg-gray-50 dark:hover:bg-gray-800 ${lowStock ? "bg-red-50 dark:bg-red-900/30" : ""}`}>
                  <td className="px-4 py-3 text-sm font-mono">{product.barcode}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {lowStock && <AlertTriangle size={16} className="text-red-500" />}
                      <span className={lowStock ? "text-red-700 font-medium" : ""}>{product.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{(product as any).categories?.name || "-"}</td>
                  <td className="px-4 py-3 text-sm text-right">${product.purchase_price.toLocaleString()}</td>
                  <td className="px-4 py-3 text-sm text-right font-medium">${product.sale_price.toLocaleString()}</td>
                  <td className={`px-4 py-3 text-sm text-right font-bold ${lowStock ? "text-red-600 dark:text-red-400" : "text-gray-900"}`}>
                    {product.stock}
                    {lowStock && <span className="ml-1 text-xs text-red-500">(Mín: {product.min_stock})</span>}
                  </td>
                  <td className="px-4 py-3 text-sm text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => openEdit(product)} className="p-1 hover:text-emerald-600 dark:hover:text-emerald-400"><Edit2 size={16} /></button>
                      <button onClick={() => handleDelete(product.id)} className="p-1 hover:text-red-600 dark:hover:text-red-400"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg mx-4 p-6">
            <h2 className="text-xl font-bold mb-6">{editing ? "Editar Producto" : "Nuevo Producto"}</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Código de Barras (SKU)</label>
                <input
                  type="text"
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Nombre del Producto</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Categoría</label>
                <select
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                >
                  <option value="">Sin categoría</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Precio de Compra</label>
                  <input
                    type="number"
                    value={form.purchase_price}
                    onChange={(e) => setForm({ ...form, purchase_price: Number(e.target.value) })}
                    className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Precio de Venta</label>
                  <input
                    type="number"
                    value={form.sale_price}
                    onChange={(e) => setForm({ ...form, sale_price: Number(e.target.value) })}
                    className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Stock Actual</label>
                  <input
                    type="number"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                    className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Stock Mínimo</label>
                  <input
                    type="number"
                    value={form.min_stock}
                    onChange={(e) => setForm({ ...form, min_stock: Number(e.target.value) })}
                    className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowModal(false)} className="flex-1 py-3 border rounded-lg font-medium hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800">
                Cancelar
              </button>
              <button onClick={handleSave} className="flex-1 py-3 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700">
                {editing ? "Actualizar" : "Crear Producto"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
