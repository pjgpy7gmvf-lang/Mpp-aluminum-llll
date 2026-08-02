import React, { useEffect, useState } from 'react';
import { Document, DocumentType, User } from '../../types';
import { formatCurrency, formatNumber, formatTaxId, formatThaiDate, getDocTypeLabel, getStatusBadge } from '../../utils/numberFormat';
import { bahtText } from '../../utils/bahttext';
import { Printer, Download, ArrowLeft, Building2, ArrowRightLeft, Edit2, Trash2, Layers, Plus, X, CheckCircle2, CreditCard, Loader2 } from 'lucide-react';
import { createInstallmentInvoice } from '../../services/api';

interface DocumentPrintViewProps {
  document: Document;
  company: User;
  onBack?: () => void;
  onConvertDoc?: (doc: Document, targetType: DocumentType) => void;
  onEditDoc?: (doc: Document) => void;
  onDeleteDoc?: (doc: Document) => void;
  onRefresh?: () => void;
  onViewDoc?: (doc: Document) => void;
}

interface InstallmentRow {
  name: string;
  amount: number;
}

export const DocumentPrintView: React.FC<DocumentPrintViewProps> = ({
  document: doc,
  company,
  onBack,
  onConvertDoc,
  onEditDoc,
  onDeleteDoc,
  onRefresh,
  onViewDoc
}) => {
  const isPaid = doc.status === 'paid';
  const hasWht = Boolean((doc.withholding_tax_amount && doc.withholding_tax_amount > 0) || (doc.withholding_tax_percent && doc.withholding_tax_percent > 0));
  const whtAmount = doc.withholding_tax_amount || 0;
  const netTotal = doc.net_total || (doc.total - whtAmount);
  const bahtTextStr = bahtText(hasWht ? netTotal : doc.total);

  const [showInstallmentModal, setShowInstallmentModal] = useState(false);
  const [installments, setInstallments] = useState<InstallmentRow[]>([]);
  const [isCreatingInstallment, setIsCreatingInstallment] = useState(false);
  const [createdDocNumber, setCreatedDocNumber] = useState<string | null>(null);

  // Initialize installments based on doc.payment_terms or default 50-50
  useEffect(() => {
    if (!doc) return;
    const total = doc.total;
    if (doc.payment_terms === '100-inspection') {
      setInstallments([
        { name: 'ชำระ 100% เมื่อตรวจรับงานผ่าน', amount: total }
      ]);
    } else if (doc.payment_terms === '40-30-30') {
      setInstallments([
        { name: 'งวดที่ 1/3 (มัดจำ 40%)', amount: Math.round(total * 0.4) },
        { name: 'งวดที่ 2/3 (ระหว่างดำเนินงาน 30%)', amount: Math.round(total * 0.3) },
        { name: 'งวดที่ 3/3 (ส่งมอบงาน 30%)', amount: total - Math.round(total * 0.4) - Math.round(total * 0.3) }
      ]);
    } else if (doc.payment_terms === '50-50') {
      setInstallments([
        { name: 'งวดที่ 1/2 (มัดจำ 50%)', amount: Math.round(total * 0.5) },
        { name: 'งวดที่ 2/2 (ส่งมอบงาน 50%)', amount: total - Math.round(total * 0.5) }
      ]);
    } else if (doc.payment_terms === '30-70') {
      setInstallments([
        { name: 'งวดที่ 1/2 (มัดจำ 30%)', amount: Math.round(total * 0.3) },
        { name: 'งวดที่ 2/2 (ส่งมอบงาน 70%)', amount: total - Math.round(total * 0.3) }
      ]);
    } else {
      setInstallments([
        { name: 'งวดที่ 1/2 (มัดจำ 50%)', amount: Math.round(total * 0.5) },
        { name: 'งวดที่ 2/2 (ส่งมอบงาน 50%)', amount: total - Math.round(total * 0.5) }
      ]);
    }
  }, [doc]);

  const handleCreateSingleInstallment = async (row: InstallmentRow) => {
    if (!company) return;
    try {
      setIsCreatingInstallment(true);
      const newInvoice = await createInstallmentInvoice(company.user_id, doc, row.name, row.amount);
      setCreatedDocNumber(newInvoice.doc_number);
      if (onRefresh) await onRefresh();
      alert(`สร้างใบแจ้งหนี้ "${row.name}" เลขที่ ${newInvoice.doc_number} สำเร็จ!`);
      if (onViewDoc) {
        setShowInstallmentModal(false);
        onViewDoc(newInvoice);
      }
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาดในการสร้างใบแจ้งหนี้งวด');
    } finally {
      setIsCreatingInstallment(false);
    }
  };

  const handleCreateAllInstallments = async () => {
    if (!company) return;
    if (!confirm(`ต้องการสร้างใบแจ้งหนี้สำหรับทุกงวด (${installments.length} งวด) ใช่หรือไม่?`)) return;

    try {
      setIsCreatingInstallment(true);
      let lastCreated: Document | null = null;
      for (const row of installments) {
        lastCreated = await createInstallmentInvoice(company.user_id, doc, row.name, row.amount);
      }
      if (onRefresh) await onRefresh();
      alert(`สร้างใบแจ้งหนี้แยกงวดทั้งหมด ${installments.length} รายการ เรียบร้อยแล้ว!`);
      setShowInstallmentModal(false);
      if (lastCreated && onViewDoc) {
        onViewDoc(lastCreated);
      }
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาดในการสร้างใบแจ้งหนี้แยกงวด');
    } finally {
      setIsCreatingInstallment(false);
    }
  };

  const getRefDisplay = (): string | null => {
    if (doc.ref_number && doc.ref_number.trim()) {
      return doc.ref_number.trim();
    }
    if (doc.notes) {
      if (doc.notes.startsWith('แปลงมาจากเอกสารเลขที่ ')) {
        return doc.notes.replace('แปลงมาจากเอกสารเลขที่ ', '');
      }
      if (doc.notes.startsWith('แปลงมาจากเอกสารเลขที่')) {
        return doc.notes.replace('แปลงมาจากเอกสารเลขที่', '');
      }
      if (doc.notes.startsWith('อ้างอิงเลขที่ ')) {
        return doc.notes.replace('อ้างอิงเลขที่ ', '');
      }
      if (doc.notes.startsWith('อ้างอิงเลขที่')) {
        return doc.notes.replace('อ้างอิงเลขที่', '');
      }
    }
    return null;
  };

  useEffect(() => {
    const originalTitle = document.title;
    if (doc?.doc_number) {
      document.title = doc.doc_number;
    }
    return () => {
      document.title = originalTitle;
    };
  }, [doc?.doc_number]);

  const handlePrint = () => {
    try {
      if (doc?.doc_number) {
        document.title = doc.doc_number;
      }
      window.focus();
      setTimeout(() => {
        window.print();
      }, 100);
    } catch (err) {
      console.error('Print error:', err);
      window.print();
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar - Hidden in Print */}
      <div className="bg-slate-900 text-white p-4 rounded-xl flex items-center justify-between shadow-md print:hidden">
        <div className="flex items-center space-x-3">
          {onBack && (
            <button
              onClick={onBack}
              className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <span>{doc.doc_number}</span>
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${getStatusBadge(doc.status).bgClass} ${getStatusBadge(doc.status).textClass} ${getStatusBadge(doc.status).borderClass}`}>
                {getStatusBadge(doc.status).label}
              </span>
            </h2>
            <p className="text-xs text-slate-400">{getDocTypeLabel(doc.doc_type)}</p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {onEditDoc && (
            <button
              onClick={() => onEditDoc(doc)}
              className="inline-flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold px-3 py-2.5 rounded-lg transition shadow-sm"
              title="แก้ไขเอกสาร"
            >
              <Edit2 className="w-4 h-4" />
              <span>แก้ไข</span>
            </button>
          )}

          {onDeleteDoc && (
            <button
              onClick={() => onDeleteDoc(doc)}
              className="inline-flex items-center space-x-1.5 bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold px-3 py-2.5 rounded-lg transition shadow-sm"
              title="ลบเอกสาร"
            >
              <Trash2 className="w-4 h-4" />
              <span>ลบ</span>
            </button>
          )}

          {doc.doc_type === 'quotation' && onConvertDoc && (
            <button
              onClick={() => onConvertDoc(doc, 'invoice')}
              className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shadow-sm"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>แปลงเป็นใบแจ้งหนี้ (เต็ม)</span>
            </button>
          )}

          {(doc.doc_type === 'quotation' || doc.doc_type === 'invoice') && (
            <button
              onClick={() => setShowInstallmentModal(true)}
              className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shadow-sm"
              title="แยกสร้างใบแจ้งหนี้ตามงวดชำระ"
            >
              <Layers className="w-4 h-4" />
              <span>แยกใบแจ้งหนี้เป็นงวด</span>
            </button>
          )}

          {doc.doc_type === 'invoice' && onConvertDoc && (
            <button
              onClick={() => onConvertDoc(doc, 'receipt')}
              className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shadow-sm"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>แปลงเป็นใบเสร็จรับเงิน</span>
            </button>
          )}

          <button
            onClick={handlePrint}
            className="inline-flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>พิมพ์ / พิมพ์เป็น PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet Area */}
      <div className="a4-print-container bg-white p-8 sm:p-12 rounded-xl shadow-lg border border-slate-200 max-w-4xl mx-auto text-slate-900 leading-normal print:shadow-none print:border-none print:p-0 print:m-0 print:max-w-none print:w-full text-[16px]">
        
        {/* Document Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b border-slate-300 pb-6">
          {/* Company Info */}
          <div className="space-y-2 max-w-lg">
            {company.logo_url && (
              <div className="mb-2">
                <img 
                  src={company.logo_url} 
                  alt="Logo" 
                  className="max-h-20 max-w-[220px] object-contain" 
                  onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                />
              </div>
            )}
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {company.company_name || 'ห้างหุ้นส่วน / บริษัท'}
            </h1>
            <p className="text-slate-600 text-[15px] leading-relaxed whitespace-pre-line">
              {company.address || '-'}
            </p>
            <div className="flex flex-wrap gap-x-4 text-[15px] text-slate-600 pt-1">
              {company.tax_id && (
                <span><b>เลขประจำตัวผู้เสียภาษี:</b> {formatTaxId(company.tax_id)}</span>
              )}
              {company.phone && <span><b>โทร:</b> {company.phone}</span>}
              {company.email && <span><b>อีเมล:</b> {company.email}</span>}
            </div>
          </div>

          {/* Document Title Banner */}
          <div className="text-right sm:text-right w-full sm:w-auto">
            <div className="inline-block bg-slate-900 text-white px-5 py-2 rounded-lg font-bold text-lg sm:text-xl tracking-wide uppercase">
              {doc.doc_type === 'quotation' && 'ใบเสนอราคา / QUOTATION'}
              {doc.doc_type === 'invoice' && 'ใบแจ้งหนี้ / INVOICE'}
              {doc.doc_type === 'receipt' && 'ใบเสร็จรับเงิน / RECEIPT'}
            </div>

            <div className="mt-3 space-y-1 text-[15px] text-slate-700">
              <div><span className="text-slate-500">เลขที่เอกสาร:</span> <b className="text-slate-900 text-[16px] font-bold font-mono">{doc.doc_number}</b></div>
              <div><span className="text-slate-500">วันที่ออก:</span> <b>{formatThaiDate(doc.doc_date)}</b></div>
              {doc.due_date && (
                <div><span className="text-slate-500">วันครบกำหนด:</span> <b>{formatThaiDate(doc.due_date)}</b></div>
              )}
              {getRefDisplay() && (
                <div><span className="text-slate-500">อ้างอิงเลขที่:</span> <b className="text-slate-900 font-mono font-bold">{getRefDisplay()}</b></div>
              )}
            </div>
          </div>
        </div>

        {/* Customer Detail Box */}
        <div className="mt-6 bg-slate-50 border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <span className="text-[12px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              ข้อมูลลูกค้า / CUSTOMER DETAILS
            </span>
            <h3 className="font-bold text-slate-900 text-[16px]">{doc.customer_name || 'ลูกค้าทั่วไป'}</h3>
            <p className="text-[15px] text-slate-600 mt-1 whitespace-pre-line leading-relaxed">
              {doc.customer_address || '-'}
            </p>
            {doc.customer_extra && (
              <p className="text-[13px] text-blue-900 font-medium mt-2 bg-blue-50/80 border border-blue-200 p-2 rounded-md">
                <b>รายละเอียดเพิ่มเติม:</b> {doc.customer_extra}
              </p>
            )}
          </div>

          <div className="space-y-1 text-[15px] text-slate-700">
            {doc.customer_tax_id && (
              <div><span className="text-slate-500">เลขผู้เสียภาษี:</span> <b className="font-mono">{formatTaxId(doc.customer_tax_id)}</b></div>
            )}
            {doc.customer_phone && (
              <div><span className="text-slate-500">เบอร์โทรศัพท์:</span> <b>{doc.customer_phone}</b></div>
            )}
            {doc.customer_email && (
              <div><span className="text-slate-500">อีเมล:</span> <b>{doc.customer_email}</b></div>
            )}
            {getRefDisplay() && (
              <div className="text-[14px] text-blue-800 font-medium pt-1">
                * อ้างอิงเลขที่ / ใบสั่งจ้าง / ใบเสนอราคา: <span className="font-mono font-bold">{getRefDisplay()}</span>
              </div>
            )}
          </div>
        </div>

        {/* Items Table */}
        <div className="mt-6 border border-slate-300 rounded-lg overflow-hidden">
          <table className="w-full text-left border-collapse text-[15px]">
            <thead>
              <tr className="bg-slate-900 text-white font-semibold uppercase text-[13px]">
                <th className="py-2.5 px-2.5 text-center w-12">ลำดับ</th>
                <th className="py-2.5 px-3">รายการสินค้า / บริการ</th>
                <th className="py-2.5 px-2 text-center w-24">กว้าง (cm.)</th>
                <th className="py-2.5 px-2 text-center w-24">ยาว (cm.)</th>
                <th className="py-2.5 px-2.5 text-center w-16">จำนวน</th>
                <th className="py-2.5 px-2.5 text-center w-16">หน่วย</th>
                <th className="py-2.5 px-2.5 text-right w-28">ราคา/หน่วย</th>
                <th className="py-2.5 px-3 text-right w-32">จำนวนเงิน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {doc.items.map((item, idx) => {
                const formatDim = (val?: number) => {
                  if (!val || val <= 0) return '-';
                  return Number.isInteger(val) ? val.toString() : val.toFixed(2);
                };

                return (
                  <tr key={item.item_id || idx} className="hover:bg-slate-50/50">
                    <td className="py-2.5 px-2.5 text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{item.description}</div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-700">
                      {formatDim(item.width_cm)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-700">
                      {formatDim(item.height_cm)}
                    </td>
                    <td className="py-2.5 px-2.5 text-center font-semibold text-slate-900">{formatNumber(item.qty, 0)}</td>
                    <td className="py-2.5 px-2.5 text-center text-slate-600">{item.unit || 'ชิ้น'}</td>
                    <td className="py-2.5 px-2.5 text-right font-mono">{formatNumber(item.unit_price)}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">{formatNumber(item.amount)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Bottom Section: Bahttext + Totals */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: Bahttext & Bank Payment Info */}
          <div className="md:col-span-7 space-y-4">
            {/* Thai Baht Text Box */}
            <div className="bg-slate-100 border border-slate-300 rounded-lg p-3 text-[15px]">
              <span className="font-bold text-slate-700">จำนวนเงินตัวอักษร:</span>
              <span className="font-bold text-blue-950 ml-2 text-[16px] underline decoration-slate-400">
                ( {bahtTextStr} )
              </span>
            </div>

            {/* Bank details */}
            {company.bank_account && (
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/80 text-[14px] space-y-1">
                <span className="font-bold text-slate-800 block text-[13px] uppercase tracking-wider text-blue-800">
                  ช่องทางการชำระเงิน / BANK PAYMENT DETAILS:
                </span>
                <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                  {company.bank_account}
                </p>
              </div>
            )}

            {doc.notes && (
              <div className="text-[14px] text-slate-700">
                <b>หมายเหตุ:</b> {doc.notes}
              </div>
            )}

            {doc.notes_extra && (
              <div className="text-[14px] text-slate-700 bg-slate-100/80 border border-slate-200 p-2.5 rounded-lg">
                <b className="text-slate-900 block mb-0.5">รายละเอียดเพิ่มเติมตรงหมายเหตุ:</b>
                <p className="whitespace-pre-line leading-relaxed text-slate-800">{doc.notes_extra}</p>
              </div>
            )}

            {doc.payment_terms && doc.payment_terms !== 'none' && (
              <div className="border border-emerald-300 rounded-lg p-3 bg-emerald-50/60 text-[14px] space-y-1">
                <span className="font-bold text-emerald-900 block text-[13px] uppercase tracking-wider">
                  เงื่อนไขงวดการชำระเงิน (PAYMENT TERMS):
                </span>
                {doc.payment_terms === '100-inspection' && (
                  <div className="space-y-1 text-slate-800 text-[13.5px] font-medium pt-0.5">
                    <div className="flex justify-between">
                      <span>• ชำระ 100% เมื่อตรวจรับงานผ่าน:</span>
                      <b className="font-mono text-emerald-900">{formatCurrency(doc.total)}</b>
                    </div>
                  </div>
                )}
                {doc.payment_terms === '40-30-30' && (
                  <div className="space-y-1 text-slate-800 text-[13.5px] font-medium pt-0.5">
                    <div className="flex justify-between border-b border-emerald-200/60 pb-1">
                      <span>• งวดที่ 1 (มัดจำ 40%):</span>
                      <b className="font-mono text-emerald-900">{formatCurrency(doc.total * 0.40)}</b>
                    </div>
                    <div className="flex justify-between border-b border-emerald-200/60 pb-1">
                      <span>• งวดที่ 2 (ระหว่างดำเนินงาน 30%):</span>
                      <b className="font-mono text-emerald-900">{formatCurrency(doc.total * 0.30)}</b>
                    </div>
                    <div className="flex justify-between">
                      <span>• งวดที่ 3 (ส่งมอบงาน 30%):</span>
                      <b className="font-mono text-emerald-900">{formatCurrency(doc.total * 0.30)}</b>
                    </div>
                  </div>
                )}
                {doc.payment_terms === '50-50' && (
                  <div className="space-y-1 text-slate-800 text-[13.5px] font-medium pt-0.5">
                    <div className="flex justify-between border-b border-emerald-200/60 pb-1">
                      <span>• งวดที่ 1 (มัดจำ 50%):</span>
                      <b className="font-mono text-emerald-900">{formatCurrency(doc.total * 0.50)}</b>
                    </div>
                    <div className="flex justify-between">
                      <span>• งวดที่ 2 (ส่งมอบงาน 50%):</span>
                      <b className="font-mono text-emerald-900">{formatCurrency(doc.total * 0.50)}</b>
                    </div>
                  </div>
                )}
                {doc.payment_terms === '30-70' && (
                  <div className="space-y-1 text-slate-800 text-[13.5px] font-medium pt-0.5">
                    <div className="flex justify-between border-b border-emerald-200/60 pb-1">
                      <span>• งวดที่ 1 (มัดจำ 30%):</span>
                      <b className="font-mono text-emerald-900">{formatCurrency(doc.total * 0.30)}</b>
                    </div>
                    <div className="flex justify-between">
                      <span>• งวดที่ 2 (ส่งมอบงาน 70%):</span>
                      <b className="font-mono text-emerald-900">{formatCurrency(doc.total * 0.70)}</b>
                    </div>
                  </div>
                )}
                {doc.payment_terms.startsWith('custom:') && (
                  <p className="text-slate-800 font-medium whitespace-pre-line pt-0.5">
                    {doc.payment_terms.replace('custom:', '')}
                  </p>
                )}
              </div>
            )}

            {doc.notes_image && (
              <div className="pt-2">
                <span className="text-[13px] font-bold text-slate-700 block mb-1">ภาพประกอบแนบ:</span>
                <img
                  src={doc.notes_image}
                  alt="ภาพประกอบหมายเหตุ"
                  className="max-h-48 max-w-full rounded-lg border border-slate-300 object-contain shadow-xs bg-white"
                />
              </div>
            )}
          </div>

          {/* Right: Calculations Box */}
          <div className="md:col-span-5 bg-slate-50 border border-slate-300 rounded-lg p-4 space-y-2 text-[15px]">
            <div className="flex justify-between text-slate-600">
              <span>รวมเงินก่อนภาษี (Subtotal):</span>
              <span className="font-mono font-semibold text-slate-900">{formatNumber(doc.subtotal)} บาท</span>
            </div>

            {doc.discount > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>ส่วนลดพิเศษ (Discount):</span>
                <span className="font-mono font-semibold">-{formatNumber(doc.discount)} บาท</span>
              </div>
            )}

            {doc.vat_type !== 'none' && (
              <div className="flex justify-between text-slate-600">
                <span>ภาษีมูลค่าเพิ่ม 7% (VAT {doc.vat_type === 'inclusive' ? 'รวมใน' : 'แยกต่างหาก'}):</span>
                <span className="font-mono font-semibold text-slate-900">{formatNumber(doc.vat)} บาท</span>
              </div>
            )}

            {hasWht && (
              <div className="flex justify-between text-slate-700 font-medium">
                <span>หัก ภาษี ณ ที่จ่าย ({doc.withholding_tax_percent || 0}%):</span>
                <span className="font-mono font-semibold text-rose-700">-{formatNumber(whtAmount)} บาท</span>
              </div>
            )}

            <div className="border-t border-slate-300 pt-2 flex justify-between text-[16px] font-bold text-slate-900">
              <span>จำนวนเงินรวมทั้งสิ้น (Total):</span>
              <span className="font-mono text-[18px] text-blue-900">{formatCurrency(doc.total)}</span>
            </div>

            {hasWht && (
              <div className="border-t border-slate-300 pt-2 flex justify-between text-[16px] font-bold text-emerald-900">
                <span>ยอดรับชำระสุทธิ (Net Total):</span>
                <span className="font-mono text-[18px] text-emerald-800">{formatCurrency(netTotal)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Signature Area */}
        <div className="mt-12 pt-6 border-t border-slate-300 grid grid-cols-2 gap-8 text-center text-[15px] text-slate-700">
          <div className="space-y-8">
            <p className="font-medium text-slate-800">ในนาม {doc.customer_name || 'ลูกค้า / ผู้รับบริการ'}</p>
            <div className="border-b border-dashed border-slate-400 w-48 mx-auto"></div>
            <div>
              <p>( ................................................................ )</p>
              <p className="text-[13px] text-slate-500 mt-1">ผู้สั่งซื้อ / ผู้รับบริการ / วันที่</p>
            </div>
          </div>

          <div className="space-y-8">
            <p className="font-medium text-slate-800">ในนาม {company.company_name || 'ผู้ออกเอกสาร'}</p>
            <div className="border-b border-dashed border-slate-400 w-48 mx-auto"></div>
            <div>
              <p>({company.signature_name || 'ผู้มีอำนาจลงนาม'})</p>
              <p className="text-[13px] text-slate-500 mt-1">{company.signature_title || 'ผู้มีอำนาจลงนาม / วันที่'}</p>
            </div>
          </div>
        </div>

      </div>

      {/* Installment Split Modal */}
      {showInstallmentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full p-6 space-y-5 animate-in fade-in zoom-in duration-150 text-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">แยกสร้างใบแจ้งหนี้ตามงวด</h3>
                  <p className="text-xs text-slate-500">อ้างอิง {doc.doc_number} (ยอดรวมอ้างอิง ฿{doc.total.toLocaleString('th-TH', { minimumFractionDigits: 2 })})</p>
                </div>
              </div>
              <button
                onClick={() => setShowInstallmentModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              <div className="text-xs text-slate-600 bg-indigo-50/70 border border-indigo-100 rounded-xl p-3 flex items-start gap-2">
                <Layers className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>ท่านสามารถแก้ไขชื่อและจำนวนเงินของแต่ละงวดได้ตามต้องการ จากนั้นกดสร้างใบแจ้งหนี้เฉพาะงวดนั้น หรือสร้างทุกงวดพร้อมกัน</span>
              </div>

              {installments.map((row, idx) => (
                <div key={idx} className="p-3.5 border border-slate-200 rounded-xl bg-slate-50/50 hover:bg-white transition space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-indigo-900 bg-indigo-100 px-2 py-0.5 rounded">งวดที่ {idx + 1}</span>
                    <button
                      type="button"
                      disabled={isCreatingInstallment}
                      onClick={() => handleCreateSingleInstallment(row)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg transition shadow-2xs disabled:opacity-50"
                    >
                      {isCreatingInstallment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                      <span>สร้างใบแจ้งหนี้งวดนี้</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-0.5">ชื่องวด / รายละเอียด</label>
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => {
                          const updated = [...installments];
                          updated[idx].name = e.target.value;
                          setInstallments(updated);
                        }}
                        className="w-full p-2 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-0.5">จำนวนเงินรวม (บาท)</label>
                      <input
                        type="number"
                        value={row.amount}
                        onChange={(e) => {
                          const updated = [...installments];
                          updated[idx].amount = Number(e.target.value) || 0;
                          setInstallments(updated);
                        }}
                        className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setInstallments([...installments, { name: `งวดที่ ${installments.length + 1}`, amount: 0 }])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>เพิ่มงวดอีก</span>
                </button>
                <div className="text-xs font-bold text-slate-700">
                  รวมยอดทุกงวด: <span className="font-mono text-indigo-700">฿{installments.reduce((sum, r) => sum + (Number(r.amount) || 0), 0).toLocaleString('th-TH', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowInstallmentModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isCreatingInstallment || installments.length === 0}
                onClick={handleCreateAllInstallments}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition shadow-xs disabled:opacity-50"
              >
                {isCreatingInstallment ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>สร้างใบแจ้งหนี้ทุกงวดพร้อมกัน</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
