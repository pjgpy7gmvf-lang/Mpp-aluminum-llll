import React, { useState, useEffect } from 'react';
import {
  Document,
  DocumentItem,
  DocumentType,
  DocumentStatus,
  Customer,
  User,
  PriceBy,
  VatType
} from '../../types';
import {
  calculateItemAmount,
  calculateDocumentTotals,
  getDocTypePrefix,
  getDocTypeLabel,
  validateTaxId
} from '../../utils/numberFormat';
import { bahtText } from '../../utils/bahttext';
import { getNextDocNumberLocal, addCustomer } from '../../services/api';
import {
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  Calculator,
  UserPlus,
  AlertCircle,
  Lock,
  CheckCircle2,
  FileText,
  Printer,
  Image as ImageIcon,
  Upload,
  X,
  CreditCard
} from 'lucide-react';

interface DocumentFormProps {
  user: User;
  customers: Customer[];
  initialDoc?: Document | null;
  defaultDocType?: DocumentType;
  onSave: (savedDoc: Document) => void;
  onCancel: () => void;
  onRefreshCustomers: () => void;
  onPreviewPrint?: (doc: Document) => void;
}

// Helper component for smooth number inputs (allows backspace, decimals, and empty fields while editing)
interface NumberInputProps {
  value: number;
  onChange: (val: number) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  minDefault?: number;
}

const NumberInput: React.FC<NumberInputProps> = ({
  value,
  onChange,
  disabled = false,
  className = '',
  placeholder = '0',
  minDefault = 0
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [localStr, setLocalStr] = useState<string>(() => {
    if (value === 0 && minDefault === 0) return '';
    return value.toString();
  });

  useEffect(() => {
    if (!isFocused) {
      if (value === 0 && minDefault === 0) {
        setLocalStr('');
      } else {
        setLocalStr(value.toString());
      }
    }
  }, [value, isFocused, minDefault]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw !== '' && !/^-?\d*\.?\d*$/.test(raw)) {
      return;
    }
    setLocalStr(raw);

    if (raw === '' || raw === '-') {
      onChange(0);
      return;
    }

    const parsed = parseFloat(raw);
    if (!isNaN(parsed)) {
      onChange(parsed);
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
    if (value === 0 && minDefault === 0) {
      setLocalStr('');
    } else {
      setLocalStr(value.toString());
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (localStr === '' || localStr === '-') {
      const finalVal = minDefault;
      setLocalStr(finalVal === 0 ? '' : finalVal.toString());
      onChange(finalVal);
    } else {
      const parsed = parseFloat(localStr);
      if (!isNaN(parsed)) {
        const finalVal = parsed < minDefault ? minDefault : parsed;
        onChange(finalVal);
        setLocalStr(finalVal === 0 && minDefault === 0 ? '' : finalVal.toString());
      } else {
        const finalVal = minDefault;
        setLocalStr(finalVal === 0 ? '' : finalVal.toString());
        onChange(finalVal);
      }
    }
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      disabled={disabled}
      placeholder={placeholder}
      value={isFocused ? localStr : (value === 0 && minDefault === 0 ? '' : value.toString())}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
    />
  );
};

export const DocumentForm: React.FC<DocumentFormProps> = ({
  user,
  customers,
  initialDoc,
  defaultDocType = 'quotation',
  onSave,
  onCancel,
  onRefreshCustomers,
  onPreviewPrint
}) => {
  const isEditing = !!initialDoc;
  const isPaidLocked = false;

  const [docType, setDocType] = useState<DocumentType>(initialDoc?.doc_type || defaultDocType);
  const [docNumber, setDocNumber] = useState(initialDoc?.doc_number || '');
  const [refNumber, setRefNumber] = useState(
    initialDoc?.ref_number || (initialDoc?.notes?.startsWith('แปลงมาจากเอกสารเลขที่ ') ? initialDoc.notes.replace('แปลงมาจากเอกสารเลขที่ ', '') : (initialDoc?.notes?.startsWith('อ้างอิงเลขที่ ') ? initialDoc.notes.replace('อ้างอิงเลขที่ ', '') : ''))
  );
  const [selectedCustomerId, setSelectedCustomerId] = useState(initialDoc?.customer_id || '');
  const [docDate, setDocDate] = useState(initialDoc?.doc_date || new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(
    initialDoc?.due_date || new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0]
  );
  const [status, setStatus] = useState<DocumentStatus>(initialDoc?.status || 'draft');
  const [vatType, setVatType] = useState<VatType>(initialDoc?.vat_type || 'exclusive');
  const [whtPercent, setWhtPercent] = useState<number>(initialDoc?.withholding_tax_percent || 0);
  const [docDiscount, setDocDiscount] = useState<number>(initialDoc?.discount || 0);
  const [notes, setNotes] = useState(initialDoc?.notes || '');
  const [customerExtra, setCustomerExtra] = useState(initialDoc?.customer_extra || '');
  const [notesExtra, setNotesExtra] = useState(initialDoc?.notes_extra || '');
  const [notesImage, setNotesImage] = useState(initialDoc?.notes_image || '');
  const [paymentTerms, setPaymentTerms] = useState(initialDoc?.payment_terms || 'none');

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setNotesImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const [items, setItems] = useState<DocumentItem[]>(
    initialDoc?.items || [
      {
        item_id: '1',
        description: '',
        width_cm: 0,
        height_cm: 0,
        area_sqm: 0,
        qty: 1,
        unit: 'ชิ้น',
        unit_price: 0,
        price_by: 'per_piece',
        discount: 0,
        amount: 0
      }
    ]
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Inline Quick Add Customer Modal
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustData, setNewCustData] = useState({
    name: '',
    address: '',
    tax_id: '',
    contact_name: '',
    phone: '',
    email: ''
  });

  // Load Auto Doc Number if creating new
  useEffect(() => {
    if (!isEditing && !docNumber) {
      getNextDocNumberLocal(user.user_id, docType, docDate).then((num) => setDocNumber(num));
    }
  }, [docType, docDate, isEditing]);

  const handleDocTypeChange = (newType: DocumentType) => {
    setDocType(newType);
    const expectedPrefix = newType === 'quotation' ? 'QT' : newType === 'invoice' ? 'IV' : 'RC';
    if (!docNumber || !docNumber.startsWith(expectedPrefix)) {
      getNextDocNumberLocal(user.user_id, newType, docDate).then((num) => setDocNumber(num));
    }
  };

  // Item field change handler with real-time recalculation
  const handleItemChange = (index: number, field: keyof DocumentItem, value: any) => {
    const updated = [...items];
    const item = { ...updated[index], [field]: value };

    // Calculate area and amount
    const calc = calculateItemAmount(item);
    item.area_sqm = calc.area_sqm;
    item.amount = calc.amount;

    updated[index] = item;
    setItems(updated);
  };

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        item_id: Date.now().toString(),
        description: '',
        width_cm: 0,
        height_cm: 0,
        area_sqm: 0,
        qty: 1,
        unit: 'ชิ้น',
        unit_price: 0,
        price_by: 'per_piece',
        discount: 0,
        amount: 0
      }
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    const updated = items.filter((_, i) => i !== index);
    setItems(updated);
  };

  // Recalculate Totals
  const totals = calculateDocumentTotals(items, docDiscount, vatType, whtPercent);
  const bahtTextDisplay = bahtText(whtPercent > 0 ? totals.net_total : totals.total);

  // Quick Customer Creation
  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustData.name.trim()) return;

    try {
      const added = await addCustomer(user.user_id, newCustData);
      onRefreshCustomers();
      setSelectedCustomerId(added.customer_id);
      setShowAddCustomerModal(false);
      setNewCustData({ name: '', address: '', tax_id: '', contact_name: '', phone: '', email: '' });
    } catch (err: any) {
      alert(err.message || 'ไม่สามารถเพิ่มข้อมูลลูกค้าได้');
    }
  };

  const handlePreviewPrint = () => {
    if (onPreviewPrint) {
      const currentCust = customers.find((c) => c.customer_id === selectedCustomerId);
      const previewDoc: Document = {
        doc_id: initialDoc?.doc_id || `DOC${Date.now()}`,
        user_id: user.user_id,
        doc_type: docType,
        doc_number: docNumber || `${getDocTypePrefix(docType)}2026-XXXX`,
        ref_number: refNumber,
        customer_id: selectedCustomerId,
        customer_name: currentCust?.name || 'ลูกค้าทั่วไป',
        customer_address: currentCust?.address || '',
        customer_tax_id: currentCust?.tax_id || '',
        customer_phone: currentCust?.phone || '',
        customer_email: currentCust?.email || '',
        doc_date: docDate,
        due_date: dueDate,
        status: status,
        subtotal: totals.subtotal,
        discount: docDiscount,
        vat_type: vatType,
        vat: totals.vat,
        total: totals.total,
        withholding_tax_percent: whtPercent,
        withholding_tax_amount: totals.wht_amount,
        net_total: totals.net_total,
        notes: notes,
        customer_extra: customerExtra,
        notes_extra: notesExtra,
        notes_image: notesImage,
        payment_terms: paymentTerms,
        converted_from_doc_id: initialDoc?.converted_from_doc_id,
        items: items,
        created_at: initialDoc?.created_at || new Date().toISOString()
      };
      onPreviewPrint(previewDoc);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isPaidLocked) {
      setErrorMsg('เอกสารนี้ได้รับการชำระเงินแล้ว ป้องกันการแก้ไขย้อนหลัง');
      return;
    }

    if (!selectedCustomerId) {
      setErrorMsg('กรุณาเลือกลูกค้า');
      return;
    }

    if (items.length === 0 || items.some((i) => !(i.description || '').trim())) {
      setErrorMsg('กรุณากรอกชื่อสินค้า/บริการในทุกรายการ');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');

    try {
      const selectedCust = customers.find((c) => c.customer_id === selectedCustomerId);

      const docData: Document = {
        doc_id: initialDoc?.doc_id || '',
        user_id: user.user_id,
        doc_type: docType,
        doc_number: docNumber,
        ref_number: refNumber,
        customer_id: selectedCustomerId,
        customer_name: selectedCust?.name || '',
        customer_address: selectedCust?.address || '',
        customer_tax_id: selectedCust?.tax_id || '',
        customer_phone: selectedCust?.phone || '',
        customer_email: selectedCust?.email || '',
        doc_date: docDate,
        due_date: dueDate,
        status: status,
        subtotal: totals.subtotal,
        discount: totals.discount,
        vat_type: vatType,
        vat: totals.vat,
        total: totals.total,
        withholding_tax_percent: whtPercent,
        withholding_tax_amount: totals.wht_amount,
        net_total: totals.net_total,
        notes: notes,
        customer_extra: customerExtra,
        notes_extra: notesExtra,
        notes_image: notesImage,
        payment_terms: paymentTerms,
        converted_from_doc_id: initialDoc?.converted_from_doc_id || '',
        created_at: initialDoc?.created_at || new Date().toISOString(),
        items: items
      };

      await onSave(docData);
    } catch (err: any) {
      setErrorMsg(err.message || 'ไม่สามารถบันทึกเอกสารได้');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Top Header / Breadcrumb Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border border-slate-200 bg-white px-6 py-4 rounded-xl shadow-2xs gap-3">
          <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
            <span className="hover:text-blue-600 cursor-pointer transition font-medium" onClick={onCancel}>
              Documents
            </span>
            <span>/</span>
            <span className="text-slate-900 font-bold">
              {isEditing ? `Edit ${initialDoc.doc_number}` : `New ${getDocTypeLabel(docType)}`}
            </span>
            {isPaidLocked && (
              <span className="ml-2 bg-amber-50 text-amber-800 border border-amber-200 text-xs px-2.5 py-0.5 rounded flex items-center gap-1 font-normal">
                <Lock className="w-3 h-3" /> Locked (Paid)
              </span>
            )}
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 border border-slate-300 text-slate-700 font-medium rounded-md bg-white hover:bg-slate-50 text-xs transition"
            >
              ยกเลิก
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form Main Body Grid (3 Columns) */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Col 1: Customer Details (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  CUSTOMER / ลูกค้า <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  disabled={isPaidLocked}
                  onClick={() => setShowAddCustomerModal(true)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ เพิ่มลูกค้าใหม่</span>
                </button>
              </div>

              <select
                disabled={isPaidLocked}
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full p-2.5 border border-slate-200 rounded-md text-sm text-slate-900 font-medium bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">-- เลือกลูกค้า / บริษัท --</option>
                {customers.map((c) => (
                  <option key={c.customer_id} value={c.customer_id}>
                    {c.name} {c.tax_id ? `(Tax: ${c.tax_id})` : ''}
                  </option>
                ))}
              </select>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  CUSTOMER ADDRESS
                </label>
                <div className="w-full p-3 border border-slate-200 rounded-md text-xs text-slate-700 bg-slate-50 min-h-[90px] whitespace-pre-line leading-relaxed">
                  {(() => {
                    const cust = customers.find((c) => c.customer_id === selectedCustomerId);
                    if (!cust) return <span className="text-slate-400 italic">กรุณาเลือกลูกค้าเพื่อแสดงข้อมูลที่อยู่และเลขผู้เสียภาษี</span>;
                    return (
                      <>
                        <p className="font-bold text-slate-900">{cust.name}</p>
                        <p className="text-slate-600">{cust.address || 'ไม่มีที่อยู่'}</p>
                        <div className="flex flex-wrap gap-x-4 text-slate-500 pt-1 font-mono">
                          {cust.tax_id && <span>Tax ID: {cust.tax_id}</span>}
                          {cust.phone && <span>Phone: {cust.phone}</span>}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center justify-between">
                  <span>รายละเอียดเพิ่มเติมใต้ชื่อลูกค้า (สำหรับใบเสนอราคา / เอกสาร)</span>
                  <span className="text-[10px] text-blue-600 font-normal">เช่น แผนก / ผู้ติดต่อ / รหัสโครงการ</span>
                </label>
                <input
                  type="text"
                  disabled={isPaidLocked}
                  value={customerExtra}
                  onChange={(e) => setCustomerExtra(e.target.value)}
                  placeholder="เช่น ฝ่ายจัดซื้อ (ติดต่อ: คุณสมชาย 081-XXX-XXXX)"
                  className="w-full p-2 border border-slate-200 rounded-md text-xs font-medium text-slate-900 bg-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Col 2: Doc Type, Number, Dates & Status (4 cols) */}
            <div className="lg:col-span-4 space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  DOCUMENT TYPE
                </label>
                <select
                  disabled={isPaidLocked}
                  value={docType}
                  onChange={(e) => handleDocTypeChange(e.target.value as DocumentType)}
                  className="w-full p-2.5 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="quotation">ใบเสนอราคา (Quotation)</option>
                  <option value="invoice">ใบแจ้งหนี้ / ใบวางบิล (Invoice)</option>
                  <option value="receipt">ใบเสร็จรับเงิน (Receipt)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    DOC NUMBER
                  </label>
                  <input
                    type="text"
                    disabled={isPaidLocked}
                    required
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-md text-xs font-mono font-bold text-slate-900 bg-slate-50 focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    STATUS
                  </label>
                  <select
                    disabled={isPaidLocked}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as DocumentStatus)}
                    className="w-full p-2.5 border border-slate-200 rounded-md text-xs font-medium text-slate-900 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="draft">ร่าง (Draft)</option>
                    <option value="sent">ส่งแล้ว (Sent)</option>
                    <option value="pending">ค้างชำระ (Pending)</option>
                    <option value="paid">จ่ายแล้ว (Paid)</option>
                    <option value="cancelled">ยกเลิก (Cancelled)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    DATE
                  </label>
                  <input
                    type="date"
                    disabled={isPaidLocked}
                    required
                    value={docDate}
                    onChange={(e) => setDocDate(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-md text-xs font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    DUE DATE
                  </label>
                  <input
                    type="date"
                    disabled={isPaidLocked}
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-md text-xs font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center justify-between">
                  <span>อ้างอิงเลขที่ / เลขที่ใบสั่งจ้าง / ใบเสนอราคา (PO / Ref No.)</span>
                  {initialDoc?.converted_from_doc_id && (
                    <span className="text-[10px] text-blue-600 font-normal">แปลงเอกสารมา</span>
                  )}
                </label>
                <input
                  type="text"
                  disabled={isPaidLocked}
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value)}
                  placeholder="เช่น QT2026-0001 หรือ PO-2026-099"
                  className="w-full p-2 border border-slate-200 rounded-md text-xs font-mono font-medium text-slate-900 bg-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Col 3: Prominent Total Net Amount Card (3 cols) */}
            <div className="lg:col-span-3">
              <div className="bg-slate-50 p-5 rounded-xl flex flex-col justify-center items-center border border-dashed border-slate-200 h-full min-h-[160px]">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
                  TOTAL NET AMOUNT
                </span>
                <span className="text-2xl sm:text-3xl font-bold text-blue-700 font-mono tracking-tight">
                  ฿{totals.total.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                </span>
                <span className="text-[10px] text-slate-400 font-mono mt-2 text-center">
                  Includes VAT & Discounts
                </span>
              </div>
            </div>

          </div>
        </div>

        {/* Section 3: Itemized Items Table with Area Calculation */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Calculator className="w-4 h-4 text-blue-600" />
              รายการสินค้า / บริการ (มีระบบคิดราคาตามพื้นที่ ตร.ม.)
            </h3>
            <span className="text-xs text-slate-500">
              * กว้าง (cm) x ยาว (cm) = ตร.ม. (area_sqm) คำนวณอัตโนมัติ
            </span>
          </div>

          <div className="space-y-4">
            {items.map((item, idx) => {
              const calc = calculateItemAmount(item);
              const hasDimensions = item.width_cm && item.height_cm && item.width_cm > 0 && item.height_cm > 0;

              return (
                <div
                  key={item.item_id || idx}
                  className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 space-y-3 relative group hover:border-slate-300 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center">
                      {idx + 1}
                    </span>
                    {items.length > 1 && !isPaidLocked && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1 rounded transition"
                        title="ลบรายการนี้"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Description */}
                  <div>
                    <input
                      type="text"
                      disabled={isPaidLocked}
                      required
                      value={item.description}
                      onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                      placeholder="ชื่อสินค้า/บริการ เช่น ป้ายไวนิลหน้าร้าน, สติ๊กเกอร์กันน้ำ, ออกแบบโลโก้..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white font-medium"
                    />
                  </div>

                  {/* Dimension & Area Calculations Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 pt-1">
                    {/* Width */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        กว้าง (ซม.)
                      </label>
                      <NumberInput
                        disabled={isPaidLocked}
                        value={item.width_cm || 0}
                        onChange={(val) => handleItemChange(idx, 'width_cm', val)}
                        placeholder="0"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white font-mono"
                      />
                    </div>

                    {/* Height */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        ยาว/สูง (ซม.)
                      </label>
                      <NumberInput
                        disabled={isPaidLocked}
                        value={item.height_cm || 0}
                        onChange={(val) => handleItemChange(idx, 'height_cm', val)}
                        placeholder="0"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white font-mono"
                      />
                    </div>

                    {/* Calculated Area Display */}
                    <div className="col-span-2 sm:col-span-1 bg-blue-50/80 border border-blue-200 rounded-lg p-1.5 text-center flex flex-col justify-center">
                      <span className="text-[10px] text-blue-700 font-semibold">พื้นที่ (ตร.ม.)</span>
                      <span className="text-xs font-mono font-bold text-blue-900">
                        {calc.area_sqm > 0 ? calc.area_sqm.toFixed(4) : '0.00'}
                      </span>
                    </div>

                    {/* Price Mode */}
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        วิธีคิดราคา
                      </label>
                      <select
                        disabled={isPaidLocked}
                        value={item.price_by}
                        onChange={(e) => handleItemChange(idx, 'price_by', e.target.value as PriceBy)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white font-medium"
                      >
                        <option value="per_piece">ต่อชิ้น / เหมา (จำนวน x ราคา)</option>
                        <option value="per_sqm">ต่อตารางเมตร (พื้นที่ ตร.ม. x จำนวน x ราคา)</option>
                      </select>
                    </div>
                  </div>

                  {/* Quantity, Unit, Unit Price & Amount Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-slate-200/60">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        จำนวน
                      </label>
                      <NumberInput
                        disabled={isPaidLocked}
                        value={item.qty}
                        onChange={(val) => handleItemChange(idx, 'qty', val)}
                        minDefault={1}
                        placeholder="1"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white font-mono font-semibold"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        หน่วยนับ
                      </label>
                      <input
                        type="text"
                        disabled={isPaidLocked}
                        value={item.unit}
                        onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                        placeholder="ชิ้น, ตร.ม., ม้วน"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        ราคา/หน่วย (บาท)
                      </label>
                      <NumberInput
                        disabled={isPaidLocked}
                        value={item.unit_price}
                        onChange={(val) => handleItemChange(idx, 'unit_price', val)}
                        placeholder="0.00"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white font-mono"
                      />
                    </div>

                    <div className="bg-slate-900 text-white rounded-lg p-2 text-right flex flex-col justify-center">
                      <span className="text-[10px] text-slate-400">รวมเงิน</span>
                      <span className="text-sm font-mono font-bold text-emerald-400">
                        ฿{calc.amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {!isPaidLocked && (
              <button
                type="button"
                onClick={handleAddItem}
                className="w-full py-2.5 border-2 border-dashed border-slate-300 hover:border-blue-500 text-slate-600 hover:text-blue-600 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition"
              >
                <Plus className="w-4 h-4" />
                <span>+ เพิ่มรายการสินค้า/บริการ</span>
              </button>
            )}
          </div>
        </div>

        {/* Section 4: Summary Calculations & VAT */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  หมายเหตุ / เงื่อนไขทั่วไป
                </label>
                <textarea
                  rows={2}
                  disabled={isPaidLocked}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="เช่น ยืนยันสั่งซื้อภายใน 7 วัน, โอนเงินผ่านบัญชีธนาคารกสิกรไทย..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center justify-between">
                  <span>รายละเอียดเพิ่มเติมตรงหมายเหตุ</span>
                  <span className="text-[10px] text-blue-600 font-normal">แสดงในส่วนท้ายเอกสาร</span>
                </label>
                <textarea
                  rows={2}
                  disabled={isPaidLocked}
                  value={notesExtra}
                  onChange={(e) => setNotesExtra(e.target.value)}
                  placeholder="เช่น รายละเอียดสเปควัสดุเพิ่มเติม, กำหนดเวลาส่งมอบงาน หรือข้อตกลงพิเศษ..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400"
                />
              </div>

              {/* Attach 1 Image to Notes */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                  <span>แนบรูปภาพประกอบหมายเหตุ (แนบได้ 1 ภาพ)</span>
                </label>
                {notesImage ? (
                  <div className="relative border border-slate-200 rounded-lg p-2 bg-slate-50 flex items-center justify-between">
                    <div className="flex items-center gap-3 overflow-hidden">
                      <img
                        src={notesImage}
                        alt="รูปประกอบหมายเหตุ"
                        className="w-16 h-16 object-cover rounded border border-slate-300 bg-white"
                      />
                      <div className="text-xs">
                        <p className="font-semibold text-slate-800">แนบรูปภาพสำเร็จ</p>
                        <p className="text-[11px] text-slate-500">จะแสดงในส่วนท้ายเอกสารเมื่อพิมพ์</p>
                      </div>
                    </div>
                    {!isPaidLocked && (
                      <button
                        type="button"
                        onClick={() => setNotesImage('')}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="ลบรูปภาพ"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ) : (
                  <div>
                    {!isPaidLocked && (
                      <label className="flex items-center justify-center gap-2 py-3 px-4 border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-lg text-xs font-medium text-slate-600 hover:text-blue-600 cursor-pointer transition bg-slate-50/50">
                        <Upload className="w-4 h-4 text-slate-400" />
                        <span>คลิกเพื่อแนบรูปภาพประกอบ (PNG, JPG, max 5MB)</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>

              {/* Payment Terms Functionality (40,30,30 etc.) */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                    <span>ฟังชั่นเงื่อนไขงวดชำระเงิน (Payment Terms)</span>
                  </label>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded">
                    อัตโนมัติ
                  </span>
                </div>

                <select
                  disabled={isPaidLocked}
                  value={paymentTerms.startsWith('custom:') ? 'custom' : paymentTerms}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'custom') {
                      setPaymentTerms('custom:ชำระมัดจำ 40%, งวดที่ 2 30%, งวดที่ 3 30%');
                    } else {
                      setPaymentTerms(val);
                    }
                  }}
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
                >
                  <option value="none">ไม่ระบุเงื่อนไขแบ่งงวด (ชำระเต็ม 100%)</option>
                  <option value="100-inspection">ชำระ 100% เมื่อตรวจรับงานผ่าน</option>
                  <option value="40-30-30">⭐ แบ่งชำระ 3 งวด (40% - 30% - 30%)</option>
                  <option value="50-50">แบ่งชำระ 2 งวด (50% - 50%)</option>
                  <option value="30-70">แบ่งชำระ 2 งวด (30% - 70%)</option>
                  <option value="custom">กำหนดข้อความงวดชำระเอง (Custom)</option>
                </select>

                {/* Custom Payment Terms Text */}
                {paymentTerms.startsWith('custom') && (
                  <input
                    type="text"
                    disabled={isPaidLocked}
                    value={paymentTerms.replace('custom:', '')}
                    onChange={(e) => setPaymentTerms(`custom:${e.target.value}`)}
                    placeholder="เช่น งวดที่ 1 มัดจำ 40000 บาท, งวดที่ 2 ส่งงาน 30000 บาท..."
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                )}

                {/* Real-time Breakdown Calculator Display */}
                {['100-inspection', '40-30-30', '50-50', '30-70'].includes(paymentTerms) && (
                  <div className="bg-white border border-emerald-200 rounded-lg p-3 text-xs space-y-1.5 shadow-xs">
                    <div className="font-bold text-emerald-900 flex items-center justify-between border-b border-emerald-100 pb-1">
                      <span>คำนวณยอดแบ่งชำระ ({paymentTerms === '100-inspection' ? 'ชำระ 100% เมื่อตรวจรับงานผ่าน' : paymentTerms}):</span>
                      <span className="text-[11px] font-mono text-emerald-700">รวม ฿{totals.total.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</span>
                    </div>
                    {paymentTerms === '100-inspection' && (
                      <div className="flex justify-between items-center text-slate-700">
                        <span>• ชำระ 100% เมื่อตรวจรับงานผ่าน:</span>
                        <span className="font-mono font-bold text-emerald-700">
                          ฿{totals.total.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    )}
                    {paymentTerms === '40-30-30' && (
                      <>
                        <div className="flex justify-between items-center text-slate-700">
                          <span>• งวดที่ 1 (มัดจำ 40%):</span>
                          <span className="font-mono font-bold text-emerald-700">
                            ฿{(totals.total * 0.40).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-700">
                          <span>• งวดที่ 2 (ระหว่างดำเนินงาน 30%):</span>
                          <span className="font-mono font-bold text-emerald-700">
                            ฿{(totals.total * 0.30).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-700">
                          <span>• งวดที่ 3 (ส่งมอบงาน 30%):</span>
                          <span className="font-mono font-bold text-emerald-700">
                            ฿{(totals.total * 0.30).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </>
                    )}
                    {paymentTerms === '50-50' && (
                      <>
                        <div className="flex justify-between items-center text-slate-700">
                          <span>• งวดที่ 1 (มัดจำ 50%):</span>
                          <span className="font-mono font-bold text-emerald-700">
                            ฿{(totals.total * 0.50).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-700">
                          <span>• งวดที่ 2 (ส่งมอบงาน 50%):</span>
                          <span className="font-mono font-bold text-emerald-700">
                            ฿{(totals.total * 0.50).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </>
                    )}
                    {paymentTerms === '30-70' && (
                      <>
                        <div className="flex justify-between items-center text-slate-700">
                          <span>• งวดที่ 1 (มัดจำ 30%):</span>
                          <span className="font-mono font-bold text-emerald-700">
                            ฿{(totals.total * 0.30).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-700">
                          <span>• งวดที่ 2 (ส่งมอบงาน 70%):</span>
                          <span className="font-mono font-bold text-emerald-700">
                            ฿{(totals.total * 0.70).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Real-time BahtText Box */}
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs">
                <span className="font-bold text-blue-900">คำอ่านจำนวนเงินไทย:</span>
                <p className="font-semibold text-blue-950 mt-1 text-sm underline decoration-blue-300">
                  {bahtTextDisplay}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>รวมเงินก่อนภาษี (Subtotal):</span>
                <span className="font-mono font-bold text-slate-900">
                  ฿{totals.subtotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-600">ส่วนลดท้ายเอกสาร:</span>
                <NumberInput
                  disabled={isPaidLocked}
                  value={docDiscount}
                  onChange={(val) => setDocDiscount(val)}
                  placeholder="0.00"
                  className="w-28 px-2 py-1 text-right border border-slate-300 rounded text-xs font-mono bg-white"
                />
              </div>

              <div className="flex justify-between items-center gap-2 pt-1 border-t border-slate-200">
                <span className="text-slate-600">ประเภทภาษีมูลค่าเพิ่ม:</span>
                <select
                  disabled={isPaidLocked}
                  value={vatType}
                  onChange={(e) => setVatType(e.target.value as VatType)}
                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white font-medium"
                >
                  <option value="exclusive">VAT 7% (แยกภาษี)</option>
                  <option value="inclusive">VAT 7% (รวมในราคา)</option>
                  <option value="none">ไม่มี VAT / ยกเว้นภาษี</option>
                </select>
              </div>

              {vatType !== 'none' && (
                <div className="flex justify-between text-slate-600">
                  <span>ภาษีมูลค่าเพิ่ม (VAT 7%):</span>
                  <span className="font-mono font-bold text-slate-900">
                    ฿{totals.vat.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center gap-2 pt-1 border-t border-slate-200">
                <span className="text-slate-600">หัก ภาษี ณ ที่จ่าย:</span>
                <div className="flex items-center gap-1.5">
                  <select
                    disabled={isPaidLocked}
                    value={[0, 1, 2, 3, 5].includes(whtPercent) ? whtPercent : 'custom'}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'custom') {
                        setWhtPercent(1);
                      } else {
                        setWhtPercent(Number(val));
                      }
                    }}
                    className="px-2 py-1 text-xs border border-slate-300 rounded bg-white font-medium"
                  >
                    <option value={0}>ไม่หัก (0%)</option>
                    <option value={1}>หัก 1% (ค่าขนส่ง/บริการ)</option>
                    <option value={2}>หัก 2% (ค่าโฆษณา)</option>
                    <option value={3}>หัก 3% (ค่าบริการ/จ้างทำของ)</option>
                    <option value={5}>หัก 5% (ค่าเช่า/วิชาชีพ)</option>
                    <option value="custom">ระบุ % เอง</option>
                  </select>
                  {![0, 1, 2, 3, 5].includes(whtPercent) && (
                    <div className="flex items-center gap-1">
                      <NumberInput
                        disabled={isPaidLocked}
                        value={whtPercent}
                        onChange={(val) => setWhtPercent(val)}
                        placeholder="0"
                        className="w-16 px-2 py-1 text-right border border-slate-300 rounded text-xs font-mono bg-white"
                      />
                      <span className="text-xs text-slate-500">%</span>
                    </div>
                  )}
                </div>
              </div>

              {whtPercent > 0 && (
                <div className="flex justify-between text-amber-700 font-medium">
                  <span>หัก ภาษี ณ ที่จ่าย ({whtPercent}%):</span>
                  <span className="font-mono font-bold">
                    -฿{totals.wht_amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}

              <div className="border-t-2 border-slate-300 pt-2 flex justify-between text-base font-bold text-slate-900">
                <span>ยอดรวมทั้งสิ้น (Total):</span>
                <span className="font-mono text-lg text-blue-600">
                  ฿{totals.total.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                </span>
              </div>

              {whtPercent > 0 && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 flex justify-between items-center text-emerald-950 font-bold">
                  <span>ยอดชำระสุทธิ (Net Total):</span>
                  <span className="font-mono text-lg text-emerald-700">
                    ฿{totals.net_total.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Submit Bar */}
        <div className="flex items-center justify-end space-x-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition"
          >
            ยกเลิก
          </button>

          {onPreviewPrint && (
            <button
              type="button"
              onClick={handlePreviewPrint}
              className="inline-flex items-center space-x-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs py-2.5 px-4 rounded-xl transition shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์ / ดูตัวอย่างเอกสาร</span>
            </button>
          )}

          {!isPaidLocked && (
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold text-sm py-2.5 px-6 rounded-xl transition shadow-md"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'กำลังบันทึกเอกสาร...' : 'บันทึกเอกสาร'}</span>
            </button>
          )}
        </div>
      </form>

      {/* Quick Add Customer Modal */}
      {showAddCustomerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-blue-600" />
              เพิ่มลูกค้าใหม่แบบเร่งด่วน
            </h3>

            <form onSubmit={handleCreateCustomer} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ชื่อบริษัท / ชื่อลูกค้า <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newCustData.name}
                  onChange={(e) => setNewCustData({ ...newCustData, name: e.target.value })}
                  placeholder="เช่น บจก. สยามเทรดดิ้ง"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">ที่อยู่</label>
                <textarea
                  rows={2}
                  value={newCustData.address}
                  onChange={(e) => setNewCustData({ ...newCustData, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">เลขผู้เสียภาษี 13 หลัก</label>
                  <input
                    type="text"
                    maxLength={13}
                    value={newCustData.tax_id}
                    onChange={(e) => setNewCustData({ ...newCustData, tax_id: e.target.value.replace(/\D/g, '') })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">เบอร์โทร</label>
                  <input
                    type="text"
                    value={newCustData.phone}
                    onChange={(e) => setNewCustData({ ...newCustData, phone: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end space-x-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddCustomerModal(false)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  บันทึกและเลือกลูกค้า
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
