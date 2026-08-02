import React, { useState } from 'react';
import { GASConfig } from '../../types';
import { GOOGLE_APPS_SCRIPT_CODE, DEFAULT_SHEET_ID } from '../../data/gasCode';
import { saveGASConfig } from '../../services/api';
import { Database, Copy, Check, ExternalLink, RefreshCw, AlertCircle, ShieldCheck, FileSpreadsheet, Server } from 'lucide-react';

interface GASSetupModalProps {
  config: GASConfig;
  onUpdateConfig: (newConfig: GASConfig) => void;
}

export const GASSetupModal: React.FC<GASSetupModalProps> = ({ config, onUpdateConfig }) => {
  const [webAppUrl, setWebAppUrl] = useState(config.web_app_url || '');
  const [sheetId, setSheetId] = useState(config.sheet_id || DEFAULT_SHEET_ID);
  const [copied, setCopied] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleTestConnection = async () => {
    if (!webAppUrl.trim()) {
      setTestResult({ success: false, message: 'กรุณาระบุ Web App URL จาก Google Apps Script' });
      return;
    }

    setIsTesting(true);
    setTestResult(null);

    try {
      // Test initDatabase action
      const response = await fetch(webAppUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'initDatabase' })
      });

      const res = await response.json();
      if (res.success) {
        setTestResult({
          success: true,
          message: 'เชื่อมต่อ Google Apps Script & Google Sheet สำเร็จ! ตารางข้อมูลถูกตั้งค่าเรียบร้อยแล้ว'
        });

        const newConfig: GASConfig = {
          web_app_url: webAppUrl.trim(),
          sheet_id: sheetId.trim(),
          is_connected: true,
          last_synced: new Date().toISOString()
        };
        saveGASConfig(newConfig);
        onUpdateConfig(newConfig);
      } else {
        setTestResult({ success: false, message: res.message || 'การเชื่อมต่อล้มเหลว' });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: 'ไม่สามารถเชื่อมต่อได้ กรุณาตรวจสอบว่าเลือก "Anyone" ในสิทธิ์เข้าถึง Web App หรือไม่ (' + (err.message || 'CORS / Network Error') + ')'
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleDisconnect = () => {
    const newConfig: GASConfig = {
      web_app_url: '',
      sheet_id: DEFAULT_SHEET_ID,
      is_connected: false
    };
    saveGASConfig(newConfig);
    onUpdateConfig(newConfig);
    setWebAppUrl('');
    setTestResult(null);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-xl p-6 shadow-lg border border-slate-700">
        <div className="flex items-start justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30 mb-3">
              <Database className="w-3.5 h-3.5" /> Google Sheets & Apps Script Sync
            </span>
            <h2 className="text-xl font-bold">การเชื่อมต่อฐานข้อมูล Google Sheet</h2>
            <p className="text-slate-300 text-sm mt-1 max-w-2xl">
              ระบบนี้สามารถทำงานได้ 2 โหมด: <b>1) โหมดจำลอง (Local Storage)</b> พร้อมใช้งานทันทีโดยไม่ต้องตั้งค่า หรือ <b>2) โหมด Google Sheet</b> บันทึกข้อมูลจริงตรงไปยัง Google Sheet ของคุณ
            </p>
          </div>
          <div className="text-right">
            <span className={`inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold ${
              config.is_connected ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
            }`}>
              {config.is_connected ? '● เชื่อมต่อสดเรียบร้อย' : '○ โหมดจำลอง (ยังไม่ได้เชื่อม Sheet)'}
            </span>
          </div>
        </div>
      </div>

      {/* Target Sheet ID Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
          Google Sheet Target ID
        </h3>
        <p className="text-sm text-slate-600">
          ID ของ Google Sheet ที่กำหนดไว้สำหรับโครงการนี้:
        </p>
        <div className="flex items-center space-x-3">
          <div className="flex-1 bg-slate-50 border border-slate-300 rounded-lg p-3 font-mono text-xs text-slate-800 break-all select-all">
            {DEFAULT_SHEET_ID}
          </div>
          <a
            href={`https://docs.google.com/spreadsheets/d/${DEFAULT_SHEET_ID}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center space-x-1.5 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 px-3 py-2.5 rounded-lg transition"
          >
            <span>เปิด Google Sheet</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Step-by-Step Deployment Instructions */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
        <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
          <Server className="w-5 h-5 text-blue-600" />
          ขั้นตอนการตั้งค่า Google Apps Script (3 นาทียอดฮิต)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs">1</span>
            <h4 className="font-semibold text-slate-800">คัดลอกโค้ด Apps Script</h4>
            <p className="text-xs text-slate-600">
              กดปุ่มคัดลอกโค้ด <code className="bg-slate-200 px-1 rounded">Code.gs</code> ด้านล่างเพื่อนำไปวางใน Apps Script Editor
            </p>
            <button
              onClick={handleCopyCode}
              className="w-full flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 px-3 rounded-lg transition shadow-sm mt-2"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>คัดลอกโค้ดแล้ว!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>คัดลอกโค้ด Code.gs ทั้งหมด</span>
                </>
              )}
            </button>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs">2</span>
            <h4 className="font-semibold text-slate-800">เปิด Apps Script & วางโค้ด</h4>
            <p className="text-xs text-slate-600">
              ในหน้า Google Sheet ไปที่ <b>ส่วนขยาย (Extensions)</b> &rarr; <b>Apps Script</b> ลบโค้ดเดิมแล้ววางโค้ดที่คัดลอกมาลงไป
            </p>
            <a
              href={`https://docs.google.com/spreadsheets/d/${DEFAULT_SHEET_ID}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center space-x-1.5 w-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold py-2 px-3 rounded-lg transition"
            >
              <span>ไปยัง Apps Script Editor</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs">3</span>
            <h4 className="font-semibold text-slate-800">Deploy เป็น Web App</h4>
            <p className="text-xs text-slate-600">
              กด <b>Deploy</b> &rarr; <b>New deployment</b> &rarr; เลือกประเภท <b>Web app</b>:
            </p>
            <ul className="text-[11px] text-slate-700 list-disc list-inside space-y-0.5 font-medium">
              <li>Execute as: <b>Me</b></li>
              <li>Who has access: <b>Anyone</b></li>
            </ul>
          </div>
        </div>

        {/* URL Input & Test Connection */}
        <div className="border-t border-slate-200 pt-5 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1">
              วาง Google Apps Script Web App URL ที่ได้จากการ Deploy:
            </label>
            <input
              type="text"
              value={webAppUrl}
              onChange={(e) => setWebAppUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
            />
          </div>

          {testResult && (
            <div className={`p-4 rounded-lg text-sm flex items-start space-x-3 ${
              testResult.success
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border border-rose-200 text-rose-800'
            }`}>
              {testResult.success ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              )}
              <div className="text-xs leading-relaxed">{testResult.message}</div>
            </div>
          )}

          <div className="flex items-center space-x-3">
            <button
              onClick={handleTestConnection}
              disabled={isTesting}
              className="flex-1 inline-flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-medium text-sm py-2.5 px-4 rounded-lg transition shadow-sm"
            >
              {isTesting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>กำลังทดสอบและสร้างโครงสร้างตาราง...</span>
                </>
              ) : (
                <>
                  <Database className="w-4 h-4" />
                  <span>บันทึกและทดสอบเชื่อมต่อ Google Sheet</span>
                </>
              )}
            </button>

            {config.is_connected && (
              <button
                onClick={handleDisconnect}
                className="px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg transition"
              >
                สลับกลับโหมดจำลอง (Disconnect)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Code Viewer Preview */}
      <div className="bg-slate-900 rounded-xl shadow-sm border border-slate-800 p-6 space-y-3">
        <div className="flex items-center justify-between text-slate-300">
          <span className="text-xs font-mono font-semibold text-blue-400">Code.gs (Google Apps Script Backend)</span>
          <button
            onClick={handleCopyCode}
            className="text-xs text-slate-300 hover:text-white flex items-center gap-1.5 bg-slate-800 px-3 py-1 rounded border border-slate-700"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}</span>
          </button>
        </div>
        <pre className="text-[11px] font-mono bg-slate-950 text-slate-300 p-4 rounded-lg overflow-x-auto max-h-80 border border-slate-800 leading-relaxed">
          {GOOGLE_APPS_SCRIPT_CODE}
        </pre>
      </div>
    </div>
  );
};
