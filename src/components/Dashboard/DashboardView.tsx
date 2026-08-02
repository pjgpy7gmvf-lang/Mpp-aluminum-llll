import React from 'react';
import { Document, Customer, User, DocumentType } from '../../types';
import { formatCurrency, formatThaiDate, getDocTypeLabel, getStatusBadge } from '../../utils/numberFormat';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import {
  DollarSign,
  Clock,
  CheckCircle2,
  FileText,
  PlusCircle,
  TrendingUp,
  ArrowUpRight,
  Eye,
  Users
} from 'lucide-react';

interface DashboardViewProps {
  user: User;
  documents: Document[];
  customers: Customer[];
  onCreateDoc: (type?: DocumentType) => void;
  onViewDoc: (doc: Document) => void;
  onNavigateTab: (tab: any) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  documents,
  customers,
  onCreateDoc,
  onViewDoc,
  onNavigateTab
}) => {
  // Calculations
  const paidDocs = documents.filter((d) => d.status === 'paid');
  const pendingDocs = documents.filter((d) => d.status === 'pending');
  const quotations = documents.filter((d) => d.doc_type === 'quotation');
  const invoices = documents.filter((d) => d.doc_type === 'invoice');
  const receipts = documents.filter((d) => d.doc_type === 'receipt');

  const totalPaidRevenue = paidDocs.reduce((acc, d) => acc + d.total, 0);
  const totalPendingRevenue = pendingDocs.reduce((acc, d) => acc + d.total, 0);

  // Status Distribution Data for Donut Chart
  const statusCounts = [
    { name: 'จ่ายแล้ว', value: paidDocs.length, color: '#10B981' },
    { name: 'ค้างชำระ', value: pendingDocs.length, color: '#F59E0B' },
    { name: 'ส่งแล้ว', value: documents.filter((d) => d.status === 'sent').length, color: '#3B82F6' },
    { name: 'ร่าง', value: documents.filter((d) => d.status === 'draft').length, color: '#94A3B8' },
    { name: 'ยกเลิก', value: documents.filter((d) => d.status === 'cancelled').length, color: '#EF4444' }
  ].filter((s) => s.value > 0);

  // Monthly Sales Chart Data
  const monthlyDataMap: { [key: string]: number } = {};
  const currentYear = new Date().getFullYear();

  documents.forEach((d) => {
    if (d.status !== 'cancelled') {
      const dDate = new Date(d.doc_date);
      if (!isNaN(dDate.getTime())) {
        const monthKey = dDate.toLocaleString('th-TH', { month: 'short' });
        monthlyDataMap[monthKey] = (monthlyDataMap[monthKey] || 0) + d.total;
      }
    }
  });

  const chartData = Object.keys(monthlyDataMap).map((m) => ({
    month: m,
    sales: monthlyDataMap[m]
  }));

  const recentDocs = [...documents]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 text-white rounded-2xl p-6 shadow-md border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {user.logo_url && (
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white rounded-xl p-2 flex items-center justify-center shrink-0 border border-slate-700 shadow-sm overflow-hidden">
              <img
                src={user.logo_url}
                alt="Logo"
                className="max-h-full max-w-full object-contain"
                onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
              />
            </div>
          )}
          <div>
            <span className="text-xs font-semibold text-blue-400 bg-blue-500/20 px-3 py-1 rounded-full border border-blue-400/30">
              ระบบจัดการเอกสารธุรกิจไทย
            </span>
            <h2 className="text-xl sm:text-2xl font-bold mt-2">
              ยินดีต้อนรับ, {user.company_name || user.email}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
              ภาพรวมผลประกอบการ ใบเสนอราคา ใบแจ้งหนี้ และใบเสร็จรับเงิน
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onCreateDoc('quotation')}
            className="inline-flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-md transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ สร้างใบเสนอราคา</span>
          </button>
          <button
            onClick={() => onCreateDoc('invoice')}
            className="inline-flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl border border-slate-700 transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ สร้างใบแจ้งหนี้</span>
          </button>
        </div>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Paid Revenue */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">ยอดชำระแล้วทั้งหมด</span>
            <h3 className="text-xl font-bold text-slate-900 font-mono mt-1">
              {formatCurrency(totalPaidRevenue)}
            </h3>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> {paidDocs.length} เอกสารชำระแล้ว
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        {/* Pending Payment */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">ยอดค้างชำระ (Pending)</span>
            <h3 className="text-xl font-bold text-amber-600 font-mono mt-1">
              {formatCurrency(totalPendingRevenue)}
            </h3>
            <p className="text-[11px] text-amber-700 font-semibold mt-1 flex items-center gap-1">
              <Clock className="w-3 h-3" /> {pendingDocs.length} เอกสารรอชำระ
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        {/* Total Quotations */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">ใบเสนอราคา (Quotations)</span>
            <h3 className="text-xl font-bold text-slate-900 font-mono mt-1">
              {quotations.length} ฉบับ
            </h3>
            <p className="text-[11px] text-blue-600 font-semibold mt-1">
              รออนุมัติ / รอดำเนินการ
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        {/* Total Customers */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">ฐานข้อมูลลูกค้า</span>
            <h3 className="text-xl font-bold text-slate-900 font-mono mt-1">
              {customers.length} ราย
            </h3>
            <button
              onClick={() => onNavigateTab('customers')}
              className="text-[11px] text-blue-600 font-semibold mt-1 hover:underline flex items-center gap-0.5"
            >
              <span>จัดการลูกค้า</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <Users className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Visual Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Revenue Bar Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              แนวโน้มยอดขายตามประเภทเอกสาร
            </h3>
            <span className="text-xs text-slate-400 font-mono">ปี {currentYear + 543}</span>
          </div>

          <div className="h-64 w-full">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `฿${v / 1000}k`} />
                  <Tooltip
                    formatter={(value: any) => [formatCurrency(Number(value)), 'ยอดรวม']}
                    contentStyle={{ borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="sales" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                ยังไม่มีข้อมูลยอดขายในระบบ
              </div>
            )}
          </div>
        </div>

        {/* Document Status Breakdown Donut Chart */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-800">
            สัดส่วนสถานะเอกสาร
          </h3>

          <div className="h-48 w-full flex items-center justify-center">
            {statusCounts.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusCounts}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {statusCounts.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: any) => [`${value} ฉบับ`, 'จำนวน']} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-400 text-xs">ยังไม่มีเอกสาร</div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
            {statusCounts.map((s) => (
              <div key={s.name} className="flex items-center space-x-2 text-xs text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }}></span>
                <span>{s.name}: <b>{s.value}</b></span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Documents Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            เอกสารล่าสุด (Recent Documents)
          </h3>
          <button
            onClick={() => onNavigateTab('documents')}
            className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
          >
            <span>ดูทั้งหมด</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                <th className="py-2.5 px-3">เลขที่เอกสาร</th>
                <th className="py-2.5 px-3">ประเภท</th>
                <th className="py-2.5 px-3">ลูกค้า</th>
                <th className="py-2.5 px-3">วันที่</th>
                <th className="py-2.5 px-3 text-right">ยอดเงิน</th>
                <th className="py-2.5 px-3 text-center">สถานะ</th>
                <th className="py-2.5 px-3 text-right">ดู</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {recentDocs.map((doc) => {
                const badge = getStatusBadge(doc.status);
                return (
                  <tr key={doc.doc_id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{doc.doc_number}</td>
                    <td className="py-2.5 px-3 text-slate-600">{getDocTypeLabel(doc.doc_type)}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">{doc.customer_name || '-'}</td>
                    <td className="py-2.5 px-3 font-mono">{formatThaiDate(doc.doc_date)}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">{formatCurrency(doc.total)}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badge.bgClass} ${badge.textClass} ${badge.borderClass}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => onViewDoc(doc)}
                        className="p-1 text-slate-500 hover:text-blue-600 rounded transition"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
