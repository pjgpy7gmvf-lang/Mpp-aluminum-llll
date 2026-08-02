import React from 'react';
import { LayoutDashboard, PlusCircle, Files, Users, Building2 } from 'lucide-react';
import { User } from '../types';

export type TabType = 'dashboard' | 'create_doc' | 'documents' | 'customers' | 'profile' | 'gas_setup';

interface SidebarProps {
  user?: User | null;
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  documentCount?: number;
  customerCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  activeTab,
  onTabChange,
  documentCount = 0,
  customerCount = 0
}) => {
  const menuItems = [
    {
      id: 'dashboard' as TabType,
      label: 'Dashboard',
      icon: LayoutDashboard
    },
    {
      id: 'create_doc' as TabType,
      label: '+ สร้างเอกสารใหม่',
      icon: PlusCircle,
      highlight: true
    },
    {
      id: 'documents' as TabType,
      label: 'เอกสาร (Documents)',
      icon: Files,
      badge: documentCount
    },
    {
      id: 'customers' as TabType,
      label: 'ลูกค้า (Customers)',
      icon: Users,
      badge: customerCount
    },
    {
      id: 'profile' as TabType,
      label: 'โปรไฟล์บริษัท (Settings)',
      icon: Building2
    }
  ];

  const getInitials = (name?: string) => {
    if (!name) return 'TB';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <aside className="w-full md:w-60 bg-slate-900 flex flex-col border-r border-slate-800 flex-shrink-0 text-slate-300 print:hidden">
      {/* Brand Header */}
      <div className="p-5 flex items-center gap-3 border-b border-slate-800/80">
        {user?.logo_url ? (
          <div className="w-9 h-9 bg-white rounded-lg p-1 flex items-center justify-center overflow-hidden border border-slate-700 shadow-xs">
            <img
              src={user.logo_url}
              alt="Logo"
              className="max-h-full max-w-full object-contain"
              onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
            />
          </div>
        ) : (
          <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center text-white font-bold text-sm shadow-sm">
            T
          </div>
        )}
        <div className="flex flex-col">
          <span className="text-white font-semibold text-base tracking-tight leading-tight">
            {user?.company_name || 'ThaiBiz Docs'}
          </span>
          <span className="text-[10px] text-slate-400 font-mono">Pro Business Suite</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                isActive
                  ? 'text-white bg-slate-800 shadow-xs'
                  : item.highlight
                  ? 'text-blue-400 hover:bg-slate-800/80 border border-blue-900/50'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`text-[11px] font-mono px-2 py-0.5 rounded-full font-bold ${
                    isActive ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User Footer */}
      {user && (
        <div className="p-4 border-t border-slate-800 mt-auto bg-slate-950/40">
          <div className="flex items-center gap-3">
            {user.logo_url ? (
              <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center p-1 overflow-hidden border border-slate-700 shadow-2xs">
                <img
                  src={user.logo_url}
                  alt="Logo"
                  className="max-h-full max-w-full object-contain"
                  onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-200 border border-slate-600">
                {getInitials(user.company_name || user.email)}
              </div>
            )}
            <div className="flex flex-col overflow-hidden text-left">
              <span className="text-xs font-medium text-white truncate">
                {user.company_name || user.email}
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                {user.email}
              </span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};

