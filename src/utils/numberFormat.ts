import { DocumentType, DocumentStatus, PriceBy, VatType, DocumentItem } from '../types';

export function formatCurrency(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) return '฿0.00';
  return '฿' + amount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatNumber(amount: number, decimals: number = 2): string {
  if (isNaN(amount) || amount === null || amount === undefined) return '0.00';
  return amount.toLocaleString('th-TH', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function formatTaxId(taxId: any): string {
  if (taxId === null || taxId === undefined || taxId === '') return '-';
  const str = String(taxId);
  const digits = str.replace(/\D/g, '');
  if (digits.length !== 13) return str;
  return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits.slice(12)}`;
}

export function validateTaxId(taxId: any): boolean {
  if (taxId === null || taxId === undefined || taxId === '') return false;
  const str = String(taxId);
  const digits = str.replace(/\D/g, '');
  return digits.length === 13;
}

export function formatThaiDate(dateStr: string, useBE: boolean = true): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = d.getDate();
    const months = [
      'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
      'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
    ];
    const month = months[d.getMonth()];
    const year = useBE ? d.getFullYear() + 543 : d.getFullYear();
    return `${day} ${month} ${year}`;
  } catch {
    return dateStr;
  }
}

export function getDocTypeLabel(type: DocumentType): string {
  switch (type) {
    case 'quotation':
      return 'ใบเสนอราคา (Quotation)';
    case 'invoice':
      return 'ใบแจ้งหนี้ / ใบวางบิล (Invoice)';
    case 'receipt':
      return 'ใบเสร็จรับเงิน (Receipt)';
    default:
      return type;
  }
}

export function getDocTypePrefix(type: DocumentType): string {
  switch (type) {
    case 'quotation':
      return 'QT';
    case 'invoice':
      return 'IV';
    case 'receipt':
      return 'RC';
    default:
      return 'DOC';
  }
}

export function getStatusBadge(status: DocumentStatus): { label: string; bgClass: string; textClass: string; borderClass: string } {
  switch (status) {
    case 'draft':
      return { label: 'ร่าง', bgClass: 'bg-slate-100', textClass: 'text-slate-700', borderClass: 'border-slate-300' };
    case 'sent':
      return { label: 'ส่งแล้ว', bgClass: 'bg-blue-50', textClass: 'text-blue-700', borderClass: 'border-blue-300' };
    case 'pending':
      return { label: 'ค้างชำระ', bgClass: 'bg-amber-50', textClass: 'text-amber-700', borderClass: 'border-amber-300' };
    case 'paid':
      return { label: 'จ่ายแล้ว', bgClass: 'bg-emerald-50', textClass: 'text-emerald-700', borderClass: 'border-emerald-300' };
    case 'cancelled':
      return { label: 'ยกเลิก', bgClass: 'bg-rose-50', textClass: 'text-rose-700', borderClass: 'border-rose-300' };
    default:
      return { label: status, bgClass: 'bg-gray-100', textClass: 'text-gray-700', borderClass: 'border-gray-300' };
  }
}

/**
 * Calculate item area and amount
 */
export function calculateItemAmount(item: Partial<DocumentItem>): { area_sqm: number; amount: number } {
  const width = item.width_cm || 0;
  const height = item.height_cm || 0;
  const area = width > 0 && height > 0 ? (width * height) / 10000 : (item.area_sqm || 0);
  const qty = item.qty || 1;
  const unitPrice = item.unit_price || 0;
  const discount = item.discount || 0;

  let baseAmount = 0;
  if (item.price_by === 'per_sqm') {
    baseAmount = area * qty * unitPrice;
  } else {
    baseAmount = qty * unitPrice;
  }

  const finalAmount = Math.max(0, baseAmount - discount);

  return {
    area_sqm: Math.round(area * 10000) / 10000,
    amount: Math.round(finalAmount * 100) / 100
  };
}

/**
 * Calculate document Totals (subtotal, doc discount, vat, total, withholding tax, net total)
 */
export function calculateDocumentTotals(
  items: DocumentItem[],
  docDiscount: number = 0,
  vatType: VatType = 'exclusive',
  whtPercent: number = 0
): { subtotal: number; discount: number; vat: number; total: number; wht_amount: number; net_total: number } {
  const subtotal = items.reduce((sum, item) => sum + (item.amount || 0), 0);
  const afterDiscount = Math.max(0, subtotal - docDiscount);

  let vat = 0;
  let total = afterDiscount;

  if (vatType === 'exclusive') {
    vat = Math.round(afterDiscount * 0.07 * 100) / 100;
    total = Math.round((afterDiscount + vat) * 100) / 100;
  } else if (vatType === 'inclusive') {
    vat = Math.round((afterDiscount * 7 / 107) * 100) / 100;
    total = Math.round(afterDiscount * 100) / 100;
  } else {
    vat = 0;
    total = Math.round(afterDiscount * 100) / 100;
  }

  const whtBase = vatType === 'inclusive' ? (afterDiscount - vat) : afterDiscount;
  const whtAmount = Math.round(whtBase * (whtPercent / 100) * 100) / 100;
  const netTotal = Math.round((total - whtAmount) * 100) / 100;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discount: Math.round(docDiscount * 100) / 100,
    vat,
    total,
    wht_amount: whtAmount,
    net_total: netTotal
  };
}
