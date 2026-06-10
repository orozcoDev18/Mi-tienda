"use client";

import { useState, useEffect } from "react";
import { createClient, getStoreId } from "@/lib/supabase";
import type { Store, Category } from "@/lib/db.types";
import { Store as StoreIcon, Tag, Plus, X, Save } from "lucide-react";
import toast from "react-hot-toast";

export default function ConfiguracionPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [form, setForm] = useState({
    name: "",
    nit: "",
    address: "",
    phone: "",
    ticket_header: "",
    ticket_footer: "",
  });

  const supabase = createClient();

  useEffect(() => {
    loadStore();
    loadCategories();
  }, []);

  const loadStore = async () => {
    const { data } = await supabase.from("stores").select("*").limit(1).single();
    if (data) {
      setStore(data);
      setForm({
        name: data.name,
        nit: data.nit,
        address: data.address,
        phone: data.phone,
        ticket_header: data.ticket_header || "",
        ticket_footer: data.ticket_footer || "",
      });
    }
  };

  const loadCategories = async () => {
    const { data } = await supabase.from("categories").select("*").order("name");
    if (data) setCategories(data);
  };

  const handleSaveStore = async () => {
    if (!form.name) { toast.error("El nombre de la tienda es requerido"); return; }

    if (store) {
      const { error } = await supabase.from("stores").update(form).eq("id", store.id);
      if (error) { toast.error("Error al actualizar"); return; }
      toast.success("Tienda actualizada");
    } else {
      const { error } = await supabase.from("stores").insert(form);
      if (error) { toast.error("Error al crear"); return; }
      toast.success("Tienda creada");
    }
    loadStore();
  };

  const handleAddCategory = async () => {
    if (!newCategory.trim()) return;
    const storeId = await getStoreId();
    if (!storeId) { toast.error("Configura la tienda primero"); return; }

    const { error } = await supabase.from("categories").insert({
      store_id: storeId,
      name: newCategory.trim(),
    });
    if (error) { toast.error("Error al crear categoría"); return; }
    toast.success("Categoría creada");
    setNewCategory("");
    loadCategories();
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm("¿Eliminar esta categoría?")) return;
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) { toast.error("Error al eliminar"); return; }
    toast.success("Categoría eliminada");
    loadCategories();
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !store) return;

    const fileExt = file.name.split(".").pop();
    const fileName = `logo-${store.id}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("logos")
      .upload(fileName, file, { upsert: true });

    if (uploadError) { toast.error("Error al subir logo"); return; }

    const { data: urlData } = supabase.storage.from("logos").getPublicUrl(fileName);

    const { error: updateError } = await supabase
      .from("stores")
      .update({ logo_url: urlData.publicUrl })
      .eq("id", store.id);

    if (updateError) { toast.error("Error al actualizar logo"); return; }

    toast.success("Logo actualizado");
    loadStore();
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      <h1 className="text-xl md:text-2xl font-bold mb-6">Configuración</h1>

      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm dark:shadow-gray-950 p-5 md:p-6 mb-6">
        <div className="flex items-center gap-3 mb-6">
          <StoreIcon size={24} className="text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-lg font-bold">Identidad del Negocio</h2>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col md:flex-row items-center md:items-center gap-4 md:gap-6 mb-6">
            <div className="w-20 h-20 md:w-24 md:h-24 bg-gray-100 dark:bg-gray-800 rounded-xl flex items-center justify-center overflow-hidden shrink-0">
              {store?.logo_url ? (
                <img src={store.logo_url} alt="Logo" className="w-full h-full object-cover" />
              ) : (
                <StoreIcon size={32} className="text-gray-400 dark:text-gray-500" />
              )}
            </div>
            <div className="w-full md:w-auto">
              <label className="block text-sm font-medium mb-2">Logotipo</label>
              <input type="file" accept="image/*" onChange={handleLogoUpload}
                className="block w-full text-sm text-gray-500 dark:text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-emerald-50 dark:file:bg-emerald-900/50 file:text-emerald-700 dark:file:text-emerald-400 hover:file:bg-emerald-100 dark:hover:file:bg-emerald-900/70" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Nombre de la Tienda</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border rounded-lg dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">NIT / RUT</label>
              <input type="text" value={form.nit} onChange={(e) => setForm({ ...form, nit: e.target.value })}
                className="w-full border rounded-lg dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Dirección</label>
              <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full border rounded-lg dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Teléfono</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full border rounded-lg dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Encabezado del Ticket</label>
            <input type="text" value={form.ticket_header} onChange={(e) => setForm({ ...form, ticket_header: e.target.value })}
              placeholder="Gracias por su compra!" className="w-full border rounded-lg dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Pie del Ticket</label>
            <input type="text" value={form.ticket_footer} onChange={(e) => setForm({ ...form, ticket_footer: e.target.value })}
              placeholder="Vuelva pronto!" className="w-full border rounded-lg dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>

          <button onClick={handleSaveStore}
            className="flex items-center justify-center gap-2 bg-emerald-600 text-white w-full md:w-auto px-6 py-3 rounded-lg font-medium hover:bg-emerald-700">
            <Save size={20} /> Guardar Configuración
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm dark:shadow-gray-950 p-5 md:p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Tag size={24} className="text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-lg font-bold">Categorías</h2>
          </div>
        </div>

        <div className="flex gap-2 mb-4">
          <input type="text" placeholder="Nueva categoría..." value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddCategory()}
            className="flex-1 border rounded-lg dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm md:text-base" />
          <button onClick={handleAddCategory}
            className="flex items-center gap-1 md:gap-2 bg-emerald-600 text-white px-3 md:px-4 py-2 rounded-lg hover:bg-emerald-700 text-sm md:text-base shrink-0">
            <Plus size={18} /> <span className="hidden md:inline">Agregar</span><span className="md:hidden">+</span>
          </button>
        </div>

        <div className="space-y-2">
          {categories.length === 0 ? (
            <p className="text-gray-400 dark:text-gray-500 text-center py-4">Sin categorías</p>
          ) : (
            categories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <span className="font-medium">{cat.name}</span>
                <button onClick={() => handleDeleteCategory(cat.id)} className="text-red-400 hover:text-red-600">
                  <X size={18} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
