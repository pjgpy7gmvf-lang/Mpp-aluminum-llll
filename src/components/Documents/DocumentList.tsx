import React, { useState } from 'react';
import { Document, DocumentType, DocumentStatus, Customer, User } from '../../types';
import { formatCurrency, formatThaiDate, getDocTypeLabel, getStatusBadge } from '../../utils/numberFormat';
import { convertDocument, updateDocumentStatus } from '../../services/api';
import {
  Files,
  Search,
  Filter,
  Eye,
  Edit2,
  Lock,
  ArrowRightLeft,
  Printer,
  CheckCircle,
  FileCheck2,
  Clock,
  Ban,
  Plus,
  Trash2,
  X,
  RotateCcw
} from 'lucide-react';

interface DocumentListProps {
  user: User;
  documents: Document[];
  customers: Customer[];
  onViewDoc: (doc: Document) => void;
  onEditDoc: (doc: Document) => void;
  onDeleteDoc?: (doc: Document) => void;
  onCreateDoc: (type?: DocumentType) => void;
  onRefresh: () => void;
}

export const DocumentList: React.FC<DocumentListProps> = ({
  user,
  documents,
  customers,
  onViewDoc,
  onEditDoc,
  onDeleteDoc,
  onCreateDoc,
  onRefresh
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<DocumentType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | 'all'>('all');
  const [customerFilter, setCustomerFilter] = useState<string>('all');

  const filteredDocs = documents.filter((doc) => {
    if (typeFilter !== 'all' && doc.doc_type !== typeFilter) return false;
    if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
    if (customerFilter !== 'all' && doc.customer_id !== customerFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      const match =
        (doc.doc_number || '').toLowerCase().includes(q) ||
        (doc.customer_name || '').toLowerCase().includes(q) ||
        (doc.ref_number || '').toLowerCase().includes(q) ||
        (doc.notes || '').toLowerCase().includes(q) ||
        (doc.notes_extra || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const isFiltering = searchTerm.trim() !== '' || typeFilter !== 'all' || statusFilter !== 'all' || customerFilter !== 'all';

  const resetFilters = () => {
    setSearchTerm('');
    setTypeFilter('all');
    setStatusFilter('all');
    setCustomerFilter('all');
  };

  const handleStatusChange = async (doc: Document, newStatus: DocumentStatus) => {
    try {
      await updateDocumentStatus(user.user_id, doc.doc_id, newStatus);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'ไม่สามารถอัปเดตสถานะได้');
    }
  };

  const handleConvertDoc = async (doc: Document, targetType: DocumentType) => {
    const targetLabel = getDocTypeLabel(targetType);
    if (!confirm(`คุณต้องการแปลงเอกสาร ${doc.doc_number} ไปเป็น "${targetLabel}" ใช่หรือไม่?`)) return;

    try {
      const newDoc = await convertDocument(user.user_id, doc.doc_id, targetType);
      alert(`สร้างเอกสาร ${targetLabel} (${newDoc.doc_number}) สำเร็จแล้ว!`);
      onRefresh();
      onViewDoc(newDoc);
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาดในการแปลงเอกสาร');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Files className="w-6 h-6 text-blue-600" />
            รายการเอกสารทั้งหมด (Documents)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            สืบค้น แปลงเอกสาร (เสนอราคา &rarr; ใบแจ้งหนี้ &rarr; ใบเสร็จ) และส่งออกพิมพ์
          </p>
        </div>

        <button
          onClick={() => onCreateDoc()}
          className="inline-flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm px-4 py-2.5 rounded-lg transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>สร้างเอกสารใหม่</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหาชื่อลูกค้า, เลขที่เอกสาร, เลขอ้างอิง..."
              className="w-full pl-9 pr-8 py-2 text-xs border border-slate-300 rounded-lg text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 bg-white placeholder-slate-400 font-medium"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 transition"
                title="ล้างคำค้นหา"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Doc Type Filter */}
          <div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-800 bg-white font-medium"
            >
              <option value="all">ทุกประเภทเอกสาร</option>
              <option value="quotation">ใบเสนอราคา (QT)</option>
              <option value="invoice">ใบแจ้งหนี้ (IV)</option>
              <option value="receipt">ใบเสร็จรับเงิน (RC)</option>
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-800 bg-white font-medium"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="draft">ร่าง (Draft)</option>
              <option value="sent">ส่งแล้ว (Sent)</option>
              <option value="pending">ค้างชำระ (Pending)</option>
              <option value="paid">จ่ายแล้ว (Paid)</option>
              <option value="cancelled">ยกเลิก (Cancelled)</option>
            </select>
          </div>

          {/* Customer Filter */}
          <div>
            <select
              value={customerFilter}
              onChange={(e) => setCustomerFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-800 bg-white truncate font-medium"
            >
              <option value="all">ทุกลูกค้า</option>
              {customers.map((c) => (
                <option key={c.customer_id} value={c.customer_id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Summary & Reset Button */}
        {isFiltering && (
          <div className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
            <div className="text-slate-600 font-medium">
              พบ <span className="font-bold text-blue-600">{filteredDocs.length}</span> จากทั้งหมด <span className="font-bold">{documents.length}</span> รายการ
              {searchTerm && <span className="ml-2 text-slate-500">(คำค้นหา: "<span className="font-semibold text-slate-800">{searchTerm}</span>")</span>}
            </div>
            <button
              onClick={resetFilters}
              className="inline-flex items-center space-x-1 text-slate-500 hover:text-slate-800 font-medium transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>ล้างการค้นหา</span>
            </button>
          </div>
        )}
      </div>

      {/* Documents Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {filteredDocs.length === 0 ? (
          <div className="text-center py-12 text-slate-500 space-y-2">
            <Files className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-sm font-medium">ไม่พบเอกสารตรงตามเงื่อนไขค้นหา</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs font-semibold uppercase tracking-wider">
                  <th className="py-3.5 px-4">เลขที่เอกสาร / ประเภท</th>
                  <th className="py-3.5 px-4">ลูกค้า</th>
                  <th className="py-3.5 px-4">วันที่ / กำหนด</th>
                  <th className="py-3.5 px-4">สถานะ</th>
                  <th className="py-3.5 px-4 text-right">ยอดรวมสุทธิ</th>
                  <th className="py-3.5 px-4 text-center">แปลงเอกสาร</th>
                  <th className="py-3.5 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {filteredDocs.map((doc) => {
                  const badge = getStatusBadge(doc.status);
                  const isPaid = doc.status === 'paid';

                  return (
                    <tr key={doc.doc_id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 font-mono text-sm flex items-center gap-1.5">
                          {doc.doc_number}
                          {isPaid && (
                            <span title="เอกสารนี้ชำระเงินแล้ว ป้องกันการแก้ไข">
                              <Lock className="w-3.5 h-3.5 text-emerald-600" />
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 font-medium">
                          {getDocTypeLabel(doc.doc_type)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800 text-xs">{doc.customer_name || 'ลูกค้าทั่วไป'}</div>
                        {doc.notes && <div className="text-[10px] text-slate-400 truncate max-w-xs">{doc.notes}</div>}
                      </td>

                      <td className="py-3.5 px-4 text-xs space-y-0.5 font-mono text-slate-600">
                        <div>ออก: {formatThaiDate(doc.doc_date)}</div>
                        {doc.due_date && <div className="text-slate-400">ครบ: {formatThaiDate(doc.due_date)}</div>}
                      </td>

                      <td className="py-3.5 px-4">
                        <select
                          value={doc.status}
                          onChange={(e) => handleStatusChange(doc, e.target.value as DocumentStatus)}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full border border-slate-300 outline-none cursor-pointer ${badge.bgClass} ${badge.textClass}`}
                        >
                          <option value="draft">ร่าง</option>
                          <option value="sent">ส่งแล้ว</option>
                          <option value="pending">ค้างชำระ</option>
                          <option value="paid">จ่ายแล้ว</option>
                          <option value="cancelled">ยกเลิก</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 text-sm">
                        {formatCurrency(doc.total)}
                      </td>

                      {/* Convert Button Options */}
                      <td className="py-3.5 px-4 text-center">
                        {doc.doc_type === 'quotation' && (
                          <button
                            onClick={() => handleConvertDoc(doc, 'invoice')}
                            className="inline-flex items-center space-x-1 text-xs bg-blue-50 text-blue-700 hover:bg-blue-100 px-2.5 py-1 rounded border border-blue-200 transition font-medium"
                            title="แปลงเป็นใบแจ้งหนี้"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            <span>&rarr; ใบแจ้งหนี้</span>
                          </button>
                        )}
                        {doc.doc_type === 'invoice' && (
                          <button
                            onClick={() => handleConvertDoc(doc, 'receipt')}
                            className="inline-flex items-center space-x-1 text-xs bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1 rounded border border-emerald-200 transition font-medium"
                            title="แปลงเป็นใบเสร็จรับเงิน"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            <span>&rarr; ใบเสร็จ</span>
                          </button>
                        )}
                        {doc.doc_type === 'receipt' && (
                          <span className="text-[11px] text-slate-400 font-mono">สมบูรณ์</span>
                        )}
                      </td>

                      {/* Action buttons */}
                      <td className="py-3.5 px-4 text-right space-x-1">
                        <button
                          onClick={() => onViewDoc(doc)}
                          className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="ดูและพิมพ์ PDF"
                        >
                          <Printer className="w-4 h-4" />
                        </button>

                        {(() => {
                          const isEditDisabled = isPaid && doc.doc_type !== 'quotation';
                          return (
                            <button
                              onClick={() => onEditDoc(doc)}
                              disabled={isEditDisabled}
                              className={`p-1.5 rounded-lg transition ${
                                isEditDisabled
                                  ? 'text-slate-300 cursor-not-allowed'
                                  : 'text-slate-600 hover:text-blue-600 hover:bg-blue-50'
                              }`}
                              title={isEditDisabled ? 'ป้องกันการแก้ไขเอกสารที่จ่ายแล้ว' : 'แก้ไข'}
                            >
                              {isEditDisabled ? <Lock className="w-4 h-4 text-slate-400" /> : <Edit2 className="w-4 h-4" />}
                            </button>
                          );
                        })()}

                        <button
                          onClick={() => onDeleteDoc && onDeleteDoc(doc)}
                          className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="ลบเอกสาร"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
