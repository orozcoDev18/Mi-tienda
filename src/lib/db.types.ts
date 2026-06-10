export interface Database {
  public: {
    Tables: {
      stores: {
        Row: Store;
        Insert: Omit<Store, "id" | "created_at" | "updated_at">;
        Update: Partial<Omit<Store, "id">>;
        Relationships: [];
      };
      categories: {
        Row: Category;
        Insert: Omit<Category, "id" | "created_at">;
        Update: Partial<Omit<Category, "id">>;
        Relationships: [];
      };
      products: {
        Row: Product;
        Insert: Omit<Product, "id" | "created_at" | "updated_at">;
        Update: Partial<Omit<Product, "id">>;
        Relationships: [];
      };
      customers: {
        Row: Customer;
        Insert: Omit<Customer, "id" | "created_at" | "updated_at">;
        Update: Partial<Omit<Customer, "id">>;
        Relationships: [];
      };
      sales: {
        Row: Sale;
        Insert: Omit<Sale, "id" | "created_at">;
        Update: Partial<Omit<Sale, "id">>;
        Relationships: [];
      };
      sale_items: {
        Row: SaleItem;
        Insert: Omit<SaleItem, "id">;
        Update: Partial<Omit<SaleItem, "id">>;
        Relationships: [];
      };
      payments: {
        Row: Payment;
        Insert: Omit<Payment, "id">;
        Update: Partial<Omit<Payment, "id">>;
        Relationships: [];
      };
      credit_transactions: {
        Row: CreditTransaction;
        Insert: Omit<CreditTransaction, "id" | "created_at">;
        Update: Partial<Omit<CreditTransaction, "id">>;
        Relationships: [];
      };
      cash_register: {
        Row: CashRegister;
        Insert: Omit<CashRegister, "id" | "created_at">;
        Update: Partial<Omit<CashRegister, "id">>;
        Relationships: [];
      };
    };
    Views: {};
    Functions: {};
    Enums: {};
    CompositeTypes: {};
  };
}

export interface Store {
  id: string;
  name: string;
  nit: string;
  address: string;
  phone: string;
  logo_url: string | null;
  ticket_header: string | null;
  ticket_footer: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  store_id: string;
  name: string;
  created_at: string;
}

export interface Product {
  id: string;
  store_id: string;
  category_id: string | null;
  barcode: string;
  name: string;
  purchase_price: number;
  sale_price: number;
  stock: number;
  min_stock: number;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  store_id: string;
  name: string;
  phone: string | null;
  debt: number;
  created_at: string;
  updated_at: string;
}

export interface Sale {
  id: string;
  store_id: string;
  customer_id: string | null;
  total: number;
  status: "completed" | "pending" | "credit";
  created_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface Payment {
  id: string;
  sale_id: string;
  method: "cash" | "transfer" | "card" | "credit";
  amount: number;
}

export interface CreditTransaction {
  id: string;
  customer_id: string;
  sale_id: string | null;
  type: "credit" | "payment";
  amount: number;
  balance_after: number;
  created_at: string;
}

export interface CashRegister {
  id: string;
  store_id: string;
  opened_at: string;
  closed_at: string | null;
  opening_balance: number;
  expected_balance: number | null;
  actual_balance: number | null;
  status: "open" | "closed";
}
