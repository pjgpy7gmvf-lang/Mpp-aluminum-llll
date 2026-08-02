export type DocumentType = 'quotation' | 'invoice' | 'receipt';

export type DocumentStatus = 'draft' | 'sent' | 'pending' | 'paid' | 'cancelled';

export type PriceBy = 'per_piece' | 'per_sqm';

export type VatType = 'exclusive' | 'inclusive' | 'none';

export interface User {
  user_id: string;
  email: string;
  company_name: string;
  address: string;
  tax_id: string;
  logo_url: string;
  phone: string;
  bank_account: string;
  signature_name?: string;
  signature_title?: string;
  created_at: string;
}

export interface CompanyProfile {
  company_name: string;
  address: string;
  tax_id: string;
  logo_url: string;
  phone: string;
  email: string;
  bank_account: string;
  signature_name: string;
  signature_title: string;
}

export interface Customer {
  customer_id: string;
  user_id: string;
  name: string;
  address: string;
  tax_id: string;
  contact_name: string;
  phone: string;
  email: string;
  created_at?: string;
}

export interface DocumentItem {
  item_id: string;
  doc_id?: string;
  description: string;
  width_cm?: number;
  height_cm?: number;
  area_sqm?: number;
  qty: number;
  unit: string;
  unit_price: number;
  price_by: PriceBy;
  discount: number;
  amount: number;
}

export interface Document {
  doc_id: string;
  user_id: string;
  doc_type: DocumentType;
  doc_number: string;
  ref_number?: string;
  customer_id: string;
  customer_name?: string;
  customer_address?: string;
  customer_tax_id?: string;
  customer_phone?: string;
  customer_email?: string;
  doc_date: string;
  due_date: string;
  status: DocumentStatus;
  subtotal: number;
  discount: number;
  vat_type: VatType;
  vat: number;
  total: number;
  withholding_tax_percent?: number;
  withholding_tax_amount?: number;
  net_total?: number;
  notes?: string;
  notes_extra?: string;
  notes_image?: string;
  customer_extra?: string;
  payment_terms?: string;
  converted_from_doc_id?: string;
  created_at: string;
  items: DocumentItem[];
}

export interface DashboardStats {
  total_sales: number;
  pending_amount: number;
  paid_amount: number;
  total_quotations: number;
  total_invoices: number;
  total_receipts: number;
  recent_documents: Document[];
  monthly_sales: { month: string; sales: number; count: number }[];
}

export interface FilterOptions {
  search?: string;
  doc_type?: DocumentType | 'all';
  status?: DocumentStatus | 'all';
  customer_id?: string;
  start_date?: string;
  end_date?: string;
}

export interface GASConfig {
  web_app_url: string;
  sheet_id: string;
  is_connected: boolean;
  last_synced?: string;
}
