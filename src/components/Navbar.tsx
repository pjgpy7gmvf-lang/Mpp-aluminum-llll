import React from 'react';
import { User, GASConfig } from '../types';
import { FileText, LogOut, Building2, RefreshCw, CheckCircle2 } from 'lucide-react';

interface NavbarProps {
  user: User | null;
  gasConfig: GASConfig;
  onOpenGASSetup: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
  lastSyncedTime?: Date | null;
  isSyncing?: boolean;
  onRefreshData?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  gasConfig,
  onOpenGASSetup,
  onOpenProfile,
  onLogout,
  lastSyncedTime,
  isSyncing = false,
  onRefreshData
}) => {
  const formatSyncTime = (date?: Date | null) => {
    if (!date) return 'กำลังเชื่อมต่อ...';
    return date.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 text-slate-900 shadow-2xs print:hidden">
      <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left: App Title & Tagline */}
        <div className="flex items-center space-x-3">
          {user?.logo_url ? (
            <div className="h-9 max-w-[120px] bg-slate-50 border border-slate-200 rounded-md p-1 flex items-center justify-center overflow-hidden shadow-2xs">
              <img
                src={user.logo_url}
                alt="Company Logo"
                className="max-h-full max-w-full object-contain"
                onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
              />
            </div>
          ) : (
            <div className="w-8 h-8 rounded-md bg-blue-600 flex items-center justify-center text-white font-bold shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
          )}
          <div className="flex items-center gap-2 text-sm font-medium">
            <h1 className="text-base font-bold text-slate-900 tracking-tight">
              {user?.company_name || 'ระบบเอกสารธุรกิจไทย'}
            </h1>
            <span className="hidden sm:inline-block text-xs bg-slate-100 text-slate-600 font-medium px-2 py-0.5 rounded border border-slate-200 font-mono">
              Pro Suite
            </span>
          </div>
        </div>

        {/* Right: Actions, Auto Sync & User Info */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          {user && (
            <>
              {/* Google Sheets Auto Sync Status Badge */}
              <div
                className="hidden lg:flex items-center space-x-2 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200/80 px-2.5 py-1.5 rounded-md font-medium"
                title="ระบบดึงข้อมูลและซิงค์กับ Google Sheets อัตโนมัติทุกๆ 20 วินาที"
              >
                <span className="relative flex h-2 w-2">
                  {isSyncing ? (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  ) : null}
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="font-semibold">Google Sheets Sync:</span>
                <span className="text-emerald-700 font-mono">
                  {isSyncing ? 'กำลังดึงข้อมูล...' : `อัปเดต ${formatSyncTime(lastSyncedTime)}`}
                </span>
                {onRefreshData && (
                  <button
                    onClick={onRefreshData}
                    disabled={isSyncing}
                    className="p-0.5 hover:bg-emerald-100 rounded text-emerald-700 transition"
                    title="ดึงข้อมูลใหม่จาก Google Sheets ตอนนี้"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-emerald-600' : ''}`} />
                  </button>
                )}
              </div>

              {/* Profile button */}
              <button
                onClick={onOpenProfile}
                className="flex items-center space-x-2 text-xs text-slate-700 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 rounded-md border border-slate-200 font-medium transition"
              >
                {user.logo_url ? (
                  <img
                    src={user.logo_url}
                    alt="Logo"
                    className="w-4 h-4 object-contain rounded-xs"
                    onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                  />
                ) : (
                  <Building2 className="w-4 h-4 text-blue-600" />
                )}
                <span className="max-w-[150px] truncate">
                  {user.company_name || user.email}
                </span>
              </button>

              {/* Logout button */}
              <button
                onClick={onLogout}
                className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                title="ออกจากระบบ"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

