import React, { useState, useRef, useEffect } from 'react';
import { User, CompanyProfile } from '../../types';
import { updateCompanyProfile, getCompanyProfile } from '../../services/api';
import { formatTaxId, validateTaxId } from '../../utils/numberFormat';
import { Building2, Save, CheckCircle2, AlertCircle, CreditCard, Image as ImageIcon, FileSignature, Upload, Trash2, Link, FileImage, X, RefreshCw } from 'lucide-react';

interface CompanyProfileProps {
  user: User;
  onUpdateUser: (updatedUser: User) => void;
}

export const CompanyProfileView: React.FC<CompanyProfileProps> = ({ user, onUpdateUser }) => {
  const [formData, setFormData] = useState<CompanyProfile>({
    company_name: user.company_name || '',
    address: user.address || '',
    tax_id: user.tax_id || '',
    logo_url: user.logo_url || '',
    phone: user.phone || '',
    email: user.email || '',
    bank_account: user.bank_account || '',
    signature_name: user.signature_name || '',
    signature_title: user.signature_title || ''
  });

  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync formData whenever user prop changes
  useEffect(() => {
    setFormData({
      company_name: user.company_name || '',
      address: user.address || '',
      tax_id: user.tax_id || '',
      logo_url: user.logo_url || '',
      phone: user.phone || '',
      email: user.email || '',
      bank_account: user.bank_account || '',
      signature_name: user.signature_name || '',
      signature_title: user.signature_title || ''
    });
  }, [user]);

  // Automatically fetch latest company profile from database / Google Sheets on mount
  useEffect(() => {
    handleFetchLatestProfile(true);
  }, []);

  // Pull latest company profile from database / Google Sheets
  const handleFetchLatestProfile = async (isAutoFetch = false) => {
    setIsRefreshing(true);
    if (!isAutoFetch) {
      setErrorMsg('');
      setSuccessMsg('');
    }
    try {
      const profile = await getCompanyProfile(user.user_id);
      if (profile) {
        const updated: User = {
          ...user,
          company_name: profile.company_name || user.company_name,
          address: profile.address || user.address,
          tax_id: profile.tax_id || user.tax_id,
          logo_url: profile.logo_url !== undefined ? profile.logo_url : user.logo_url,
          phone: profile.phone || user.phone,
          email: profile.email || user.email,
          bank_account: profile.bank_account || user.bank_account,
          signature_name: profile.signature_name || user.signature_name,
          signature_title: profile.signature_title || user.signature_title
        };
        onUpdateUser(updated);
        setFormData({
          company_name: profile.company_name || '',
          address: profile.address || '',
          tax_id: profile.tax_id || '',
          logo_url: profile.logo_url || '',
          phone: profile.phone || '',
          email: profile.email || '',
          bank_account: profile.bank_account || '',
          signature_name: profile.signature_name || '',
          signature_title: profile.signature_title || ''
        });
        if (!isAutoFetch) {
          setSuccessMsg('ดึงข้อมูลโปรไฟล์บริษัทล่าสุดเรียบร้อยแล้ว');
          setTimeout(() => setSuccessMsg(''), 4000);
        }
      }
    } catch (err: any) {
      if (!isAutoFetch) {
        setErrorMsg(err.message || 'เกิดข้อผิดพลาดในการดึงข้อมูลบริษัท');
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  // Helper function to process and compress uploaded image files
  const processImageFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) {
        reject(new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (PNG, JPG, SVG, WEBP)'));
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (!result) {
          reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
          return;
        }

        // SVG files or tiny files don't need canvas resizing
        if (file.type === 'image/svg+xml' || file.size < 60000) {
          resolve(result);
          return;
        }

        // Resize image using Canvas to fit nicely into database storage
        const img = new Image();
        img.onload = () => {
          const MAX_WIDTH = 450;
          const MAX_HEIGHT = 450;
          let width = img.width;
          let height = img.height;

          if (width > MAX_WIDTH || height > MAX_HEIGHT) {
            if (width / height > MAX_WIDTH / MAX_HEIGHT) {
              height = Math.round((height * MAX_WIDTH) / width);
              width = MAX_WIDTH;
            } else {
              width = Math.round((width * MAX_HEIGHT) / height);
              height = MAX_HEIGHT;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressedDataUrl = canvas.toDataURL('image/png', 0.9);
            resolve(compressedDataUrl);
          } else {
            resolve(result);
          }
        };
        img.onerror = () => resolve(result);
        img.src = result;
      };
      reader.onerror = () => reject(new Error('เกิดข้อผิดพลาดในการอ่านไฟล์'));
      reader.readAsDataURL(file);
    });
  };

  const handleFileSelect = async (file: File) => {
    setIsUploading(true);
    setErrorMsg('');
    try {
      const dataUrl = await processImageFile(file);
      setFormData(prev => ({ ...prev, logo_url: dataUrl }));
      setSuccessMsg('เลือกโลโก้เรียบร้อยแล้ว กด "บันทึกตั้งค่าโปรไฟล์" เพื่อจัดเก็บถาวร');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'ไม่สามารถประมวลผลไฟล์รูปภาพได้');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files[0]) {
      handleFileSelect(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleRemoveLogo = () => {
    setFormData(prev => ({ ...prev, logo_url: '' }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.company_name.trim()) {
      setErrorMsg('กรุณาระบุชื่อบริษัท/ร้านค้า');
      return;
    }

    if (formData.tax_id && !validateTaxId(formData.tax_id)) {
      setErrorMsg('เลขประจำตัวผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก');
      return;
    }

    setIsSaving(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const updatedUser = await updateCompanyProfile(user.user_id, formData);
      onUpdateUser(updatedUser);
      setSuccessMsg('บันทึกข้อมูลตั้งค่าโปรไฟล์และโลโก้บริษัทถาวรเรียบร้อยแล้ว');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'ไม่สามารถบันทึกข้อมูลได้');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Building2 className="w-6 h-6 text-blue-600" />
            ตั้งค่าโปรไฟล์บริษัท / ร้านค้า (Company Profile)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            ข้อมูลส่วนนี้ถูกดึงและซิงค์กับฐานข้อมูล/Google Sheets เพื่อนำไปแสดงในเอกสารทุกฉบับ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center space-x-1.5 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-lg font-medium">
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'กำลังดึงข้อมูล...' : 'ดึงข้อมูลจาก Google Sheets อัตโนมัติ'}</span>
          </div>
          <button
            type="button"
            onClick={() => handleFetchLatestProfile(false)}
            disabled={isRefreshing}
            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 rounded-lg transition disabled:opacity-50"
            title="กดเพื่อโหลดข้อมูลใหม่อีกครั้ง"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {successMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Section 1: General Company Info & Logo Upload */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider text-blue-600 border-b border-slate-100 pb-2">
            ข้อมูลทั่วไปของผู้ออกเอกสาร
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ชื่อห้างหุ้นส่วน / บริษัท / ร้านค้า <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.company_name}
                onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                placeholder="เช่น ห้างหุ้นส่วนจำกัด ไทยบิซ การพิมพ์ / บริษัท มีเดีย จำกัด"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เลขประจำตัวผู้เสียภาษีอากร (13 หลัก)
              </label>
              <input
                type="text"
                maxLength={13}
                value={formData.tax_id}
                onChange={(e) => setFormData({ ...formData, tax_id: e.target.value.replace(/\D/g, '') })}
                placeholder="เช่น 0105562012345"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ที่อยู่ออกใบกำกับภาษี / ที่อยู่สถานประกอบการ
            </label>
            <textarea
              rows={2}
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="เลขที่ อาคาร ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เบอร์โทรศัพท์ติดต่อ
              </label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="เช่น 02-987-6543, 081-999-8888"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                อีเมลติดต่อ
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="contact@company.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
              />
            </div>
          </div>

          {/* Logo Upload Box */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-blue-600" />
                โลโก้บริษัท / ร้านค้า (Company Logo)
              </label>
              <button
                type="button"
                onClick={() => setShowUrlInput(!showUrlInput)}
                className="text-[11px] text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
              >
                <Link className="w-3 h-3" />
                {showUrlInput ? 'ซ่อนการระบุ URL' : 'หรือใช้ URL รูปภาพ'}
              </button>
            </div>

            {/* Hidden File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png, image/jpeg, image/webp, image/svg+xml"
              onChange={handleFileInputChange}
              className="hidden"
            />

            {/* Main Upload Box / Preview */}
            {formData.logo_url ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-24 h-20 bg-white border border-slate-200 rounded-lg p-2 flex items-center justify-center shadow-2xs overflow-hidden">
                    <img
                      src={formData.logo_url}
                      alt="Company Logo Preview"
                      className="max-h-full max-w-full object-contain"
                      onError={(e) => (e.currentTarget.style.display = 'none')}
                    />
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 mb-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> มีโลโก้ตั้งค่าไว้แล้ว
                    </span>
                    <p className="text-xs font-medium text-slate-700">
                      โลโก้นี้จะปรากฏบนหัวเอกสารทุกฉบับ
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {formData.logo_url.startsWith('data:') ? 'รูปภาพที่อัปโหลด (Base64)' : 'ลิงก์รูปภาพภายนอก'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-lg transition flex items-center gap-1"
                  >
                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                    เปลี่ยนรูปใหม่
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="px-3 py-1.5 text-xs font-semibold bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 rounded-lg transition flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    ลบโลโก้
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50/80 scale-[1.005]'
                    : 'border-slate-300 hover:border-blue-400 bg-slate-50/50 hover:bg-slate-50'
                }`}
              >
                <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shadow-2xs">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    คลิกเพื่ออัปโหลด หรือลากไฟล์โลโก้มาวางที่นี่
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    รองรับไฟล์ PNG, JPG, WEBP, SVG (แนะนำรูปพื้นหลังโปร่งใส)
                  </p>
                </div>
                <button
                  type="button"
                  className="mt-1 px-4 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow-2xs transition"
                >
                  เลือกไฟล์จากคอมพิวเตอร์
                </button>
              </div>
            )}

            {/* Optional URL input toggle */}
            {showUrlInput && (
              <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  ระบุ URL ของโลโก้ภาพโดยตรง (Direct Image URL):
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={formData.logo_url}
                    onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                    placeholder="https://example.com/logo.png"
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-md font-mono focus:ring-2 focus:ring-blue-500 text-slate-900"
                  />
                  {formData.logo_url && (
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, logo_url: '' })}
                      className="px-2.5 py-1 text-xs text-slate-500 hover:text-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Section 2: Payment & Bank details */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider text-blue-600 border-b border-slate-100 pb-2 flex items-center gap-2">
            <CreditCard className="w-4 h-4" />
            ข้อมูลการชำระเงิน / บัญชีธนาคาร
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              รายละเอียดบัญชีธนาคารสำหรับรับชำระเงิน (จะถูกพิมพ์ใต้เอกสาร)
            </label>
            <textarea
              rows={3}
              value={formData.bank_account}
              onChange={(e) => setFormData({ ...formData, bank_account: e.target.value })}
              placeholder="เช่น ธนาคารกสิกรไทย สาขารัชดาภิเษก เลขที่ 123-4-56789-0 ชื่อบัญชี บจก. มีเดีย แอ็ดวานซ์ พรินท์"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
            />
          </div>
        </div>

        {/* Section 3: Signature box defaults */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider text-blue-600 border-b border-slate-100 pb-2 flex items-center gap-2">
            <FileSignature className="w-4 h-4" />
            ผู้มีอำนาจลงนาม (Authorized Person)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ชื่อ-นามสกุล ผู้ผู้ออกเอกสาร / ผู้มีอำนาจลงนาม
              </label>
              <input
                type="text"
                value={formData.signature_name}
                onChange={(e) => setFormData({ ...formData, signature_name: e.target.value })}
                placeholder="เช่น นายสมศักดิ์ มั่นคง"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ตำแหน่ง / บทบาท
              </label>
              <input
                type="text"
                value={formData.signature_title}
                onChange={(e) => setFormData({ ...formData, signature_title: e.target.value })}
                placeholder="เช่น กรรมการผู้จัดการ / ผู้รับเงิน"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold text-sm py-2.5 px-6 rounded-xl transition shadow-md"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'กำลังบันทึกข้อมูล...' : 'บันทึกตั้งค่าโปรไฟล์'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

