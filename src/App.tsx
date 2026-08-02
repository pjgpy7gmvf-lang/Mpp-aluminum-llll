import React, { useState, useEffect } from 'react';
import { User, Document, Customer, GASConfig, DocumentType } from './types';
import {
  getCurrentUser,
  setCurrentUser,
  getGASConfig,
  getDocuments,
  getCustomers,
  getCompanyProfile,
  createDocument,
  updateDocument,
  convertDocument,
  deleteDocument,
  logoutUser
} from './services/api';

import { Navbar } from './components/Navbar';
import { Sidebar, TabType } from './components/Sidebar';
import { AuthModal } from './components/Auth/AuthModal';
import { DashboardView } from './components/Dashboard/DashboardView';
import { DocumentList } from './components/Documents/DocumentList';
import { DocumentForm } from './components/Documents/DocumentForm';
import { DocumentPrintView } from './components/Documents/DocumentPrintView';
import { CustomerManagement } from './components/Customers/CustomerManagement';
import { CompanyProfileView } from './components/Profile/CompanyProfile';
import { GASSetupModal } from './components/GASSetup/GASSetupModal';

export default function App() {
  const [user, setUser] = useState<User | null>(getCurrentUser());
  const [gasConfig, setGasConfig] = useState<GASConfig>(getGASConfig());
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');

  const [documents, setDocuments] = useState<Document[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<Date | null>(null);

  // View / Print Document Modal State
  const [selectedViewDoc, setSelectedViewDoc] = useState<Document | null>(null);

  // Edit Document Form State
  const [editingDoc, setEditingDoc] = useState<Document | null>(null);
  const [createDefaultType, setCreateDefaultType] = useState<DocumentType>('quotation');

  // Load Data from Google Sheets
  const loadAppData = async () => {
    if (!user) return;
    setIsSyncing(true);
    setIsLoadingData(true);
    try {
      const [docs, custs, profile] = await Promise.all([
        getDocuments(user.user_id),
        getCustomers(user.user_id),
        getCompanyProfile(user.user_id)
      ]);
      setDocuments(docs);
      setCustomers(custs);
      if (profile) {
        const updatedUser: User = {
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
        setUser(updatedUser);
        setCurrentUser(updatedUser);
      }
      setLastSyncedTime(new Date());
    } catch (err) {
      console.error('Error loading app data from Google Sheets:', err);
    } finally {
      setIsLoadingData(false);
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadAppData();

      // Automatic background sync polling every 20 seconds
      const timer = setInterval(() => {
        loadAppData();
      }, 20000);

      // Automatic sync when switching back to tab
      const handleFocus = () => {
        loadAppData();
      };
      window.addEventListener('focus', handleFocus);

      return () => {
        clearInterval(timer);
        window.removeEventListener('focus', handleFocus);
      };
    }
  }, [user, gasConfig]);

  const handleLogout = async () => {
    await logoutUser();
    setUser(null);
  };

  const handleCreateDocClick = (type: DocumentType = 'quotation') => {
    setEditingDoc(null);
    setCreateDefaultType(type);
    setActiveTab('create_doc');
  };

  const handleEditDocClick = (doc: Document) => {
    setEditingDoc(doc);
    setActiveTab('create_doc');
  };

  const handleSaveDoc = async (docData: Document) => {
    if (!user) return;
    try {
      if (editingDoc) {
        await updateDocument(user.user_id, docData);
      } else {
        await createDocument(user.user_id, docData);
      }
      await loadAppData();
      setActiveTab('documents');
      setEditingDoc(null);
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาดในการบันทึกเอกสาร');
    }
  };

  const handleConvertDoc = async (doc: Document, targetType: DocumentType) => {
    if (!user) return;
    const targetLabel = targetType === 'invoice' ? 'ใบแจ้งหนี้' : 'ใบเสร็จรับเงิน';
    if (!confirm(`คุณต้องการแปลงเอกสาร ${doc.doc_number} ไปเป็น "${targetLabel}" ใช่หรือไม่?`)) return;

    try {
      const newDoc = await convertDocument(user.user_id, doc.doc_id, targetType);
      alert(`แปลงเป็น "${targetLabel}" (${newDoc.doc_number}) เรียบร้อยแล้ว!`);
      await loadAppData();
      setSelectedViewDoc(newDoc);
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาดในการแปลงเอกสาร');
    }
  };

  const handleDeleteDoc = async (doc: Document) => {
    if (!user) return;
    const typeLabel = doc.doc_type === 'quotation' ? 'ใบเสนอราคา' : doc.doc_type === 'invoice' ? 'ใบแจ้งหนี้' : 'ใบเสร็จรับเงิน';
    if (!confirm(`คุณต้องการลบ${typeLabel} เลขที่ ${doc.doc_number} ใช่หรือไม่?`)) return;

    try {
      await deleteDocument(user.user_id, doc.doc_id);
      alert(`ลบ${typeLabel} เลขที่ ${doc.doc_number} เรียบร้อยแล้ว`);
      await loadAppData();
      if (selectedViewDoc?.doc_id === doc.doc_id) {
        setSelectedViewDoc(null);
      }
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาดในการลบเอกสาร');
    }
  };

  if (!user) {
    return <AuthModal onSuccess={(u) => setUser(u)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900 antialiased">
      {/* Top Navbar */}
      <Navbar
        user={user}
        gasConfig={gasConfig}
        onOpenGASSetup={() => setActiveTab('gas_setup')}
        onOpenProfile={() => setActiveTab('profile')}
        onLogout={handleLogout}
        lastSyncedTime={lastSyncedTime}
        isSyncing={isSyncing}
        onRefreshData={loadAppData}
      />

      {/* Main Container */}
      <div className="flex-1 flex flex-col md:flex-row w-full min-w-0">
        {/* Sidebar Navigation */}
        <Sidebar
          user={user}
          activeTab={activeTab}
          onTabChange={(tab) => {
            setSelectedViewDoc(null);
            if (tab === 'create_doc' && activeTab !== 'create_doc') {
              setEditingDoc(null);
            }
            setActiveTab(tab);
          }}
          documentCount={documents.length}
          customerCount={customers.length}
        />

        {/* Content View Area */}
        <main className="flex-1 p-6 sm:p-8 min-w-0 overflow-y-auto bg-slate-50 print:p-0 print:m-0 print:bg-white print:overflow-visible">
          <div className="max-w-6xl mx-auto print:max-w-none print:w-full print:m-0 print:p-0">
            {/* Print View Overlay */}
            {selectedViewDoc ? (
              <DocumentPrintView
                document={selectedViewDoc}
                company={user}
                onBack={() => setSelectedViewDoc(null)}
                onConvertDoc={handleConvertDoc}
                onEditDoc={(doc) => {
                  setSelectedViewDoc(null);
                  handleEditDocClick(doc);
                }}
                onDeleteDoc={handleDeleteDoc}
                onRefresh={loadAppData}
                onViewDoc={(doc) => setSelectedViewDoc(doc)}
              />
            ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  user={user}
                  documents={documents}
                  customers={customers}
                  onCreateDoc={handleCreateDocClick}
                  onViewDoc={(doc) => setSelectedViewDoc(doc)}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === 'create_doc' && (
                <DocumentForm
                  user={user}
                  customers={customers}
                  initialDoc={editingDoc}
                  defaultDocType={createDefaultType}
                  onSave={handleSaveDoc}
                  onCancel={() => {
                    setEditingDoc(null);
                    setActiveTab('documents');
                  }}
                  onRefreshCustomers={loadAppData}
                  onPreviewPrint={(doc) => setSelectedViewDoc(doc)}
                />
              )}

              {activeTab === 'documents' && (
                <DocumentList
                  user={user}
                  documents={documents}
                  customers={customers}
                  onViewDoc={(doc) => setSelectedViewDoc(doc)}
                  onEditDoc={handleEditDocClick}
                  onDeleteDoc={handleDeleteDoc}
                  onCreateDoc={handleCreateDocClick}
                  onRefresh={loadAppData}
                />
              )}

              {activeTab === 'customers' && (
                <CustomerManagement
                  user={user}
                  customers={customers}
                  onRefresh={loadAppData}
                />
              )}

              {activeTab === 'profile' && (
                <CompanyProfileView
                  user={user}
                  onUpdateUser={(u) => setUser(u)}
                />
              )}

              {activeTab === 'gas_setup' && (
                <GASSetupModal
                  config={gasConfig}
                  onUpdateConfig={(cfg) => setGasConfig(cfg)}
                />
              )}
            </>
          )}
          </div>
        </main>
      </div>
    </div>
  );
}
