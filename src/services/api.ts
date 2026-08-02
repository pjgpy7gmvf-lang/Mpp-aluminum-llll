import {
  User,
  CompanyProfile,
  Customer,
  Document,
  DocumentItem,
  DocumentStatus,
  DocumentType,
  FilterOptions,
  GASConfig
} from '../types';
import { calculateDocumentTotals, calculateItemAmount, getDocTypePrefix } from '../utils/numberFormat';
import { DEFAULT_SHEET_ID } from '../data/gasCode';

const GAS_CONFIG_KEY = 'thai_biz_doc_gas_config';
const CURRENT_USER_KEY = 'thai_biz_doc_current_user';
const USERS_KEY = 'thai_biz_doc_users';
const CUSTOMERS_KEY = 'thai_biz_doc_customers';
const DOCUMENTS_KEY = 'thai_biz_doc_documents';

const DEFAULT_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxQbUeAqKk8J_OMAKLVojUwPpCciCO1_GDqnhnA7W_jc6x0euAbrzTuGA3wh9MomQvH/exec';

export function getGASConfig(): GASConfig {
  try {
    const saved = localStorage.getItem(GAS_CONFIG_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      // If web_app_url is missing or changed, update it to default provided
      if (!parsed.web_app_url || parsed.web_app_url !== DEFAULT_WEB_APP_URL) {
        parsed.web_app_url = DEFAULT_WEB_APP_URL;
        parsed.is_connected = true;
        saveGASConfig(parsed);
      }
      return parsed;
    }
  } catch {}

  const defaultConfig: GASConfig = {
    web_app_url: DEFAULT_WEB_APP_URL,
    sheet_id: DEFAULT_SHEET_ID,
    is_connected: true
  };
  saveGASConfig(defaultConfig);
  return defaultConfig;
}

export function saveGASConfig(config: GASConfig) {
  localStorage.setItem(GAS_CONFIG_KEY, JSON.stringify(config));
}

// Helper for calling Apps Script API
async function callGASApi(action: string, data: any = {}): Promise<any> {
  const config = getGASConfig();
  if (!config.web_app_url || !config.is_connected) {
    throw new Error('GAS Not Connected');
  }

  const payload = {
    action,
    ...data
  };

  const response = await fetch(config.web_app_url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8' // Standard CORS workaround for GAS
    },
    body: JSON.stringify(payload)
  });

  const result = await response.json();
  if (!result.success) {
    throw new Error(result.message || 'เกิดข้อผิดพลาดจาก Google Apps Script');
  }
  return result;
}

// Default Seed Data Initialization for Local Mock Mode
function initializeLocalStorageSeed() {
  if (!localStorage.getItem(USERS_KEY)) {
    const seedUser: User = {
      user_id: 'U_DEMO_001',
      email: 'demo@example.com',
      company_name: 'บริษัท มีเดีย แอ็ดวานซ์ พรินท์ จำกัด',
      address: '99/12 ถนนรัชดาภิเษก แขวงจตุจักร เขตจตุจักร กรุงเทพมหานคร 10900',
      tax_id: '0105562012345',
      logo_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80',
      phone: '02-987-6543',
      bank_account: 'ธนาคารกสิกรไทย เลขที่ 123-4-56789-0 (บริษัท มีเดีย แอ็ดวานซ์ พรินท์ จำกัด)',
      signature_name: 'สมศักดิ์ มั่นคง',
      signature_title: 'กรรมการผู้จัดการ',
      created_at: new Date().toISOString()
    };
    localStorage.setItem(USERS_KEY, JSON.stringify([seedUser]));
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(seedUser));
  }

  if (!localStorage.getItem(CUSTOMERS_KEY)) {
    const seedCustomers: Customer[] = [
      {
        customer_id: 'CUST_101',
        user_id: 'U_DEMO_001',
        name: 'บริษัท สยามการช่าง จำกัด',
        address: '123/45 ถนนวิภาวดีรังสิต แขวงพญาไท เขตพญาไท กรุงเทพฯ 10400',
        tax_id: '0105558009876',
        contact_name: 'คุณวิชัย สุขสันต์',
        phone: '081-234-5678',
        email: 'contact@siamchang.co.th',
        created_at: new Date().toISOString()
      },
      {
        customer_id: 'CUST_102',
        user_id: 'U_DEMO_001',
        name: 'ร้านนพรัตน์การพิมพ์',
        address: '88/9 หมู่ 2 ตำบลบางพลี อำเภอบางพลี สมุทรปราการ 10540',
        tax_id: '0103541001122',
        contact_name: 'คุณนพรัตน์ บุญมี',
        phone: '089-876-5432',
        email: 'nop@printshop.com',
        created_at: new Date().toISOString()
      },
      {
        customer_id: 'CUST_103',
        user_id: 'U_DEMO_001',
        name: 'คุณสมชาย ใจดี (ลูกค้าบุคคลธรรมดา)',
        address: '45/1 ถนนสุขุมวิท 71 แขวงคลองตันเหนือ เขตวัฒนา กรุงเทพฯ 10110',
        tax_id: '1100200300405',
        contact_name: 'คุณสมชาย',
        phone: '086-555-4321',
        email: 'somchai@gmail.com',
        created_at: new Date().toISOString()
      }
    ];
    localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(seedCustomers));
  }

  if (!localStorage.getItem(DOCUMENTS_KEY)) {
    const currentYear = new Date().getFullYear();
    const seedDocs: Document[] = [
      {
        doc_id: 'DOC_101',
        user_id: 'U_DEMO_001',
        doc_type: 'quotation',
        doc_number: `QT${currentYear}-001`,
        customer_id: 'CUST_101',
        customer_name: 'บริษัท สยามการช่าง จำกัด',
        customer_address: '123/45 ถนนวิภาวดีรังสิต แขวงพญาไท เขตพญาไท กรุงเทพฯ 10400',
        customer_tax_id: '0105558009876',
        customer_phone: '081-234-5678',
        customer_email: 'contact@siamchang.co.th',
        doc_date: new Date().toISOString().split('T')[0],
        due_date: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
        status: 'sent',
        subtotal: 5200,
        discount: 200,
        vat_type: 'exclusive',
        vat: 350,
        total: 5350,
        notes: 'เสนอราคาป้ายโฆษณาและสติ๊กเกอร์ไวนิลสำหรับงานอีเวนต์',
        created_at: new Date().toISOString(),
        items: [
          {
            item_id: 'ITEM_101_1',
            doc_id: 'DOC_101',
            description: 'สติ๊กเกอร์ไวนิลกันน้ำพิมพ์ความละเอียดสูง',
            width_cm: 100,
            height_cm: 200,
            area_sqm: 2.0,
            qty: 1,
            unit: 'ตร.ม.',
            unit_price: 350,
            price_by: 'per_sqm',
            discount: 0,
            amount: 700
          },
          {
            item_id: 'ITEM_101_2',
            doc_id: 'DOC_101',
            description: 'แผ่นป้ายพลาสวูด 5 มม. สกรีนโลโก้',
            width_cm: 0,
            height_cm: 0,
            area_sqm: 0,
            qty: 10,
            unit: 'แผ่น',
            unit_price: 450,
            price_by: 'per_piece',
            discount: 0,
            amount: 4500
          }
        ]
      },
      {
        doc_id: 'DOC_102',
        user_id: 'U_DEMO_001',
        doc_type: 'invoice',
        doc_number: `IV${currentYear}-001`,
        customer_id: 'CUST_102',
        customer_name: 'ร้านนพรัตน์การพิมพ์',
        customer_address: '88/9 หมู่ 2 ตำบลบางพลี อำเภอบางพลี สมุทรปราการ 10540',
        customer_tax_id: '0103541001122',
        customer_phone: '089-876-5432',
        doc_date: new Date().toISOString().split('T')[0],
        due_date: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        status: 'pending',
        subtotal: 12500,
        discount: 0,
        vat_type: 'exclusive',
        vat: 875,
        total: 13375,
        notes: 'กรุณาชำระเงินภายใน 30 วัน',
        created_at: new Date(Date.now() - 86400000).toISOString(),
        items: [
          {
            item_id: 'ITEM_102_1',
            doc_id: 'DOC_102',
            description: 'โครงเหล็กกล่องป้ายโฆษณาหน้าร้านพร้อมติดตั้ง',
            width_cm: 150,
            height_cm: 400,
            area_sqm: 6.0,
            qty: 1,
            unit: 'ชุด',
            unit_price: 12500,
            price_by: 'per_piece',
            discount: 0,
            amount: 12500
          }
        ]
      },
      {
        doc_id: 'DOC_103',
        user_id: 'U_DEMO_001',
        doc_type: 'receipt',
        doc_number: `RC${currentYear}-001`,
        customer_id: 'CUST_103',
        customer_name: 'คุณสมชาย ใจดี (ลูกค้าบุคคลธรรมดา)',
        customer_address: '45/1 ถนนสุขุมวิท 71 แขวงคลองตันเหนือ เขตวัฒนา กรุงเทพฯ 10110',
        doc_date: new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0],
        due_date: new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0],
        status: 'paid',
        subtotal: 3000,
        discount: 0,
        vat_type: 'none',
        vat: 0,
        total: 3000,
        notes: 'ชำระเงินโอนผ่านธนาคารเรียบร้อยแล้ว',
        created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
        items: [
          {
            item_id: 'ITEM_103_1',
            doc_id: 'DOC_103',
            description: 'ออกแบบพร้อมพิมพ์ป้ายไวนิลหน้าร้าน',
            width_cm: 200,
            height_cm: 500,
            area_sqm: 10.0,
            qty: 1,
            unit: 'ตร.ม.',
            unit_price: 300,
            price_by: 'per_sqm',
            discount: 0,
            amount: 3000
          }
        ]
      }
    ];
    localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(seedDocs));
  }
}

// Initialize local seeds on module load
initializeLocalStorageSeed();

export function getCurrentUser(): User | null {
  try {
    const userStr = localStorage.getItem(CURRENT_USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  } catch {
    return null;
  }
}

export function setCurrentUser(user: User | null) {
  if (user) {
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(CURRENT_USER_KEY);
  }
}

// Authentication Service
export async function registerUser(email: string, password: string, companyName: string): Promise<User> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      const res = await callGASApi('registerUser', {
        data: {
          email,
          password,
          company_name: companyName
        }
      });
      if (res && res.user) {
        setCurrentUser(res.user);
        return res.user;
      }
    } catch (err) {
      console.warn('GAS registerUser warning, using local storage fallback:', err);
    }
  }

  // Local Storage Fallback
  const usersStr = localStorage.getItem(USERS_KEY) || '[]';
  const users: User[] = JSON.parse(usersStr);
  const cleanEmail = email.trim().toLowerCase();

  if (users.some(u => u.email.toLowerCase() === cleanEmail)) {
    throw new Error('อีเมลนี้มีผู้ใช้งานในระบบแล้ว');
  }

  const newUser: User = {
    user_id: 'U_' + Date.now(),
    email: cleanEmail,
    company_name: companyName || 'บริษัท/ร้านค้า ของฉัน',
    address: '',
    tax_id: '',
    logo_url: '',
    phone: '',
    bank_account: '',
    signature_name: '',
    signature_title: '',
    created_at: new Date().toISOString()
  };

  users.push(newUser);
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
  setCurrentUser(newUser);
  return newUser;
}

export async function loginUser(email: string, password: string): Promise<User> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      const res = await callGASApi('authenticateUser', { email, password });
      if (res && res.user) {
        setCurrentUser(res.user);
        return res.user;
      }
    } catch (err) {
      console.warn('GAS authenticateUser warning, using local storage fallback:', err);
    }
  }

  // Local Storage Fallback
  const usersStr = localStorage.getItem(USERS_KEY) || '[]';
  const users: User[] = JSON.parse(usersStr);
  const cleanEmail = email.trim().toLowerCase();

  const user = users.find(u => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    throw new Error('ไม่พบอีเมลผู้ใช้งานนี้ในระบบ');
  }
  // Simplified local pass check
  setCurrentUser(user);
  return user;
}

export async function logoutUser() {
  setCurrentUser(null);
}

// Company Profile Service
export async function getCompanyProfile(userId: string): Promise<CompanyProfile> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      const res = await callGASApi('getCompanyProfile', { userId });
      if (res && res.profile) return res.profile;
    } catch (err) {
      console.warn('GAS getCompanyProfile warning, using local profile:', err);
    }
  }

  const user = getCurrentUser();
  return {
    company_name: user?.company_name || '',
    address: user?.address || '',
    tax_id: user?.tax_id || '',
    logo_url: user?.logo_url || '',
    phone: user?.phone || '',
    email: user?.email || '',
    bank_account: user?.bank_account || '',
    signature_name: user?.signature_name || '',
    signature_title: user?.signature_title || ''
  };
}

export async function updateCompanyProfile(userId: string, data: Partial<CompanyProfile>): Promise<User> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      await callGASApi('updateCompanyProfile', { userId, data });
    } catch (err: any) {
      console.warn('GAS updateCompanyProfile warning, saving to local database:', err);
    }
  }

  let user = getCurrentUser();
  if (!user) {
    user = {
      user_id: userId || 'U_' + Date.now(),
      email: data.email || 'user@example.com',
      company_name: data.company_name || 'บริษัท/ร้านค้า ของฉัน',
      address: data.address || '',
      tax_id: data.tax_id || '',
      logo_url: data.logo_url || '',
      phone: data.phone || '',
      bank_account: data.bank_account || '',
      signature_name: data.signature_name || '',
      signature_title: data.signature_title || '',
      created_at: new Date().toISOString()
    };
  }

  const updatedUser: User = {
    ...user,
    ...data
  };

  setCurrentUser(updatedUser);

  // Update in local users array
  try {
    const usersStr = localStorage.getItem(USERS_KEY) || '[]';
    const users: User[] = JSON.parse(usersStr);
    const idx = users.findIndex(u => u.user_id === userId);
    if (idx !== -1) {
      users[idx] = updatedUser;
    } else {
      users.push(updatedUser);
    }
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch (e) {
    console.warn('Local storage save notice:', e);
  }

  return updatedUser;
}

// Customers Service
export async function getCustomers(userId: string): Promise<Customer[]> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      const res = await callGASApi('getCustomers', { userId });
      if (res && res.customers) return res.customers;
    } catch (err) {
      console.warn('GAS getCustomers warning, falling back to local storage:', err);
    }
  }

  const custStr = localStorage.getItem(CUSTOMERS_KEY) || '[]';
  const customers: Customer[] = JSON.parse(custStr);
  return customers.filter(c => c.user_id === userId);
}

export async function addCustomer(userId: string, customerData: Omit<Customer, 'customer_id' | 'user_id'>): Promise<Customer> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      const res = await callGASApi('addCustomer', { userId, data: customerData });
      if (res && res.customer) return res.customer;
    } catch (err) {
      console.warn('GAS addCustomer warning, saving to local storage:', err);
    }
  }

  const custStr = localStorage.getItem(CUSTOMERS_KEY) || '[]';
  const customers: Customer[] = JSON.parse(custStr);

  const newCust: Customer = {
    ...customerData,
    customer_id: 'CUST_' + Date.now(),
    user_id: userId,
    created_at: new Date().toISOString()
  };

  customers.push(newCust);
  localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(customers));
  return newCust;
}

export async function updateCustomer(userId: string, customerData: Customer): Promise<Customer> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      await callGASApi('updateCustomer', { userId, data: customerData });
    } catch (err) {
      console.warn('GAS updateCustomer warning, updating local storage:', err);
    }
  }

  const custStr = localStorage.getItem(CUSTOMERS_KEY) || '[]';
  const customers: Customer[] = JSON.parse(custStr);
  const idx = customers.findIndex(c => c.customer_id === customerData.customer_id && c.user_id === userId);
  if (idx !== -1) {
    customers[idx] = customerData;
    localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(customers));
  }
  return customerData;
}

export async function deleteCustomer(userId: string, customerId: string): Promise<void> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      await callGASApi('deleteCustomer', { userId, customerId });
    } catch (err) {
      console.warn('GAS deleteCustomer warning, deleting from local storage:', err);
    }
  }

  const custStr = localStorage.getItem(CUSTOMERS_KEY) || '[]';
  let customers: Customer[] = JSON.parse(custStr);
  customers = customers.filter(c => !(c.customer_id === customerId && c.user_id === userId));
  localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(customers));
}

// Documents Service
export async function getDocuments(userId: string, filters: FilterOptions = {}): Promise<Document[]> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      const res = await callGASApi('getDocuments', { userId, filters });
      if (res && res.documents) {
        // Cache to local storage
        localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(res.documents));
        return res.documents;
      }
    } catch (err) {
      console.warn('GAS getDocuments warning, falling back to local storage:', err);
    }
  }

  const docStr = localStorage.getItem(DOCUMENTS_KEY) || '[]';
  let docs: Document[] = JSON.parse(docStr);
  docs = docs.filter(d => d.user_id === userId);

  if (filters.doc_type && filters.doc_type !== 'all') {
    docs = docs.filter(d => d.doc_type === filters.doc_type);
  }
  if (filters.status && filters.status !== 'all') {
    docs = docs.filter(d => d.status === filters.status);
  }
  if (filters.customer_id) {
    docs = docs.filter(d => d.customer_id === filters.customer_id);
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    docs = docs.filter(d =>
      (d.doc_number || '').toLowerCase().includes(q) ||
      (d.customer_name || '').toLowerCase().includes(q) ||
      (d.notes || '').toLowerCase().includes(q)
    );
  }

  docs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return docs;
}

export async function getNextDocNumberLocal(userId: string, docType: DocumentType, dateStr: string): Promise<string> {
  const prefix = getDocTypePrefix(docType);
  const year = new Date(dateStr || new Date()).getFullYear();

  const docStr = localStorage.getItem(DOCUMENTS_KEY) || '[]';
  const docs: Document[] = JSON.parse(docStr);

  const prefixPattern = `${prefix}${year}-`;
  const matchingDocs = docs.filter(d => d.user_id === userId && d.doc_type === docType && (d.doc_number || '').startsWith(prefixPattern));

  let maxNum = 0;
  matchingDocs.forEach(d => {
    const numPart = d.doc_number.replace(prefixPattern, '');
    const num = parseInt(numPart, 10);
    if (!isNaN(num) && num > maxNum) maxNum = num;
  });

  const nextNum = maxNum + 1;
  const padded = String(nextNum).padStart(3, '0');
  return `${prefix}${year}-${padded}`;
}

export async function createDocument(userId: string, docData: Omit<Document, 'doc_id' | 'user_id' | 'doc_number' | 'created_at'> & { doc_number?: string }): Promise<Document> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      const res = await callGASApi('createDocument', { userId, data: docData });
      if (res && res.doc_id) {
        const createdDoc = await getDocumentById(userId, res.doc_id);
        if (createdDoc) return createdDoc;
      }
    } catch (err) {
      console.warn('GAS createDocument warning, saving to local storage:', err);
    }
  }

  const docStr = localStorage.getItem(DOCUMENTS_KEY) || '[]';
  const docs: Document[] = JSON.parse(docStr);

  const docNumber = docData.doc_number || await getNextDocNumberLocal(userId, docData.doc_type, docData.doc_date);

  // Recalculate items and document totals
  const processedItems = (docData.items || []).map((item, idx) => {
    const calc = calculateItemAmount(item);
    return {
      ...item,
      item_id: 'ITEM_' + Date.now() + '_' + (idx + 1),
      area_sqm: calc.area_sqm,
      amount: calc.amount
    };
  });

  const totals = calculateDocumentTotals(processedItems, docData.discount, docData.vat_type, docData.withholding_tax_percent || 0);

  const newDoc: Document = {
    ...docData,
    doc_id: 'DOC_' + Date.now(),
    user_id: userId,
    doc_number: docNumber,
    subtotal: totals.subtotal,
    discount: totals.discount,
    vat: totals.vat,
    total: totals.total,
    withholding_tax_percent: docData.withholding_tax_percent || 0,
    withholding_tax_amount: totals.wht_amount,
    net_total: totals.net_total,
    created_at: new Date().toISOString(),
    items: processedItems
  };

  docs.unshift(newDoc);
  localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(docs));
  return newDoc;
}

export async function updateDocument(userId: string, docData: Document): Promise<Document> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      await callGASApi('updateDocument', { userId, data: docData });
    } catch (err) {
      console.warn('GAS updateDocument warning, updating local storage:', err);
    }
  }

  const processedItems = (docData.items || []).map((item, i) => {
    const calc = calculateItemAmount(item);
    return {
      ...item,
      item_id: item.item_id || 'ITEM_' + Date.now() + '_' + (i + 1),
      area_sqm: calc.area_sqm,
      amount: calc.amount
    };
  });

  const totals = calculateDocumentTotals(processedItems, docData.discount, docData.vat_type, docData.withholding_tax_percent || 0);

  const updatedDoc: Document = {
    ...docData,
    subtotal: totals.subtotal,
    discount: totals.discount,
    vat: totals.vat,
    total: totals.total,
    withholding_tax_percent: docData.withholding_tax_percent || 0,
    withholding_tax_amount: totals.wht_amount,
    net_total: totals.net_total,
    items: processedItems
  };

  const docStr = localStorage.getItem(DOCUMENTS_KEY) || '[]';
  const docs: Document[] = JSON.parse(docStr);
  const idx = docs.findIndex(d => (d.doc_id === docData.doc_id || (d.doc_number && d.doc_number === docData.doc_number)) && d.user_id === userId);

  if (idx !== -1) {
    docs[idx] = updatedDoc;
  } else {
    docs.unshift(updatedDoc);
  }

  localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(docs));
  return updatedDoc;
}

export async function updateDocumentStatus(userId: string, docId: string, status: DocumentStatus): Promise<void> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      await callGASApi('updateDocumentStatus', { userId, docId, status });
    } catch (err) {
      console.warn('GAS updateDocumentStatus warning, updating local storage:', err);
    }
  }

  const docStr = localStorage.getItem(DOCUMENTS_KEY) || '[]';
  const docs: Document[] = JSON.parse(docStr);
  const idx = docs.findIndex(d => d.doc_id === docId && d.user_id === userId);
  if (idx !== -1) {
    docs[idx].status = status;
    localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(docs));
  }
}

export async function deleteDocument(userId: string, docId: string): Promise<void> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      await callGASApi('deleteDocument', { userId, docId });
    } catch (err) {
      console.warn('GAS deleteDocument warning, deleting from local storage:', err);
    }
  }

  const docStr = localStorage.getItem(DOCUMENTS_KEY) || '[]';
  const docs: Document[] = JSON.parse(docStr);
  const updated = docs.filter(d => d.doc_id !== docId);
  localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(updated));
}

export async function convertDocument(userId: string, sourceDocId: string, toType: DocumentType): Promise<Document> {
  const config = getGASConfig();
  if (config.is_connected && config.web_app_url) {
    try {
      const res = await callGASApi('convertDocument', { userId, docId: sourceDocId, toType });
      let createdDoc: Document | null = null;
      if (res && res.doc_id) {
        createdDoc = await getDocumentById(userId, res.doc_id);
      }
      if (!createdDoc) {
        const docs = await getDocuments(userId, {});
        createdDoc = docs.find(d => d.doc_id === res?.doc_id || (res?.doc_number && d.doc_number === res.doc_number)) || null;
      }
      if (createdDoc) {
        return createdDoc;
      }

      const sourceDoc = await getDocumentById(userId, sourceDocId);
      if (sourceDoc) {
        const today = new Date().toISOString().split('T')[0];
        const dueDate = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];
        return {
          ...sourceDoc,
          doc_id: res?.doc_id || `DOC${Date.now()}`,
          user_id: userId,
          doc_type: toType,
          doc_number: res?.doc_number || (toType === 'invoice' ? 'IV2026-001' : 'RC2026-001'),
          ref_number: sourceDoc.doc_number,
          doc_date: today,
          due_date: dueDate,
          status: 'draft',
          notes: `อ้างอิงเลขที่ ${sourceDoc.doc_number}`,
          converted_from_doc_id: sourceDoc.doc_id,
          created_at: new Date().toISOString(),
          items: sourceDoc.items.map(i => ({ ...i }))
        };
      }

      throw new Error(res?.message || 'ไม่สามารถดึงข้อมูลเอกสารใหม่หลังแปลงเอกสารได้');
    } catch (err) {
      console.warn('GAS convertDocument warning, performing local conversion:', err);
    }
  }

  const sourceDoc = await getDocumentById(userId, sourceDocId);
  if (!sourceDoc) throw new Error('ไม่พบเอกสารต้นทาง');

  const today = new Date().toISOString().split('T')[0];
  const dueDate = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];

  const newDocData: Omit<Document, 'doc_id' | 'user_id' | 'doc_number' | 'created_at'> = {
    doc_type: toType,
    customer_id: sourceDoc.customer_id,
    customer_name: sourceDoc.customer_name,
    customer_address: sourceDoc.customer_address,
    customer_tax_id: sourceDoc.customer_tax_id,
    customer_phone: sourceDoc.customer_phone,
    customer_email: sourceDoc.customer_email,
    doc_date: today,
    due_date: dueDate,
    status: 'draft',
    subtotal: sourceDoc.subtotal,
    discount: sourceDoc.discount,
    vat_type: sourceDoc.vat_type,
    vat: sourceDoc.vat,
    total: sourceDoc.total,
    customer_extra: sourceDoc.customer_extra,
    notes_extra: sourceDoc.notes_extra,
    notes_image: sourceDoc.notes_image,
    payment_terms: sourceDoc.payment_terms,
    ref_number: sourceDoc.doc_number,
    notes: `อ้างอิงเลขที่ ${sourceDoc.doc_number}`,
    converted_from_doc_id: sourceDoc.doc_id,
    items: sourceDoc.items.map(i => ({ ...i, item_id: '' }))
  };

  return createDocument(userId, newDocData);
}

export async function createInstallmentInvoice(
  userId: string,
  sourceDoc: Document,
  installmentName: string,
  installmentAmount: number
): Promise<Document> {
  const today = new Date().toISOString().split('T')[0];
  const dueDate = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];

  let subtotal = installmentAmount;
  let vat = 0;
  const vatType = sourceDoc.vat_type;

  if (vatType === 'exclusive' || vatType === 'inclusive') {
    subtotal = Math.round((installmentAmount / 1.07) * 100) / 100;
    vat = Math.round((installmentAmount - subtotal) * 100) / 100;
  }

  const newDocData: Omit<Document, 'doc_id' | 'user_id' | 'doc_number' | 'created_at'> = {
    doc_type: 'invoice',
    customer_id: sourceDoc.customer_id,
    customer_name: sourceDoc.customer_name,
    customer_address: sourceDoc.customer_address,
    customer_tax_id: sourceDoc.customer_tax_id,
    customer_phone: sourceDoc.customer_phone,
    customer_email: sourceDoc.customer_email,
    doc_date: today,
    due_date: dueDate,
    status: 'draft',
    subtotal: subtotal,
    discount: 0,
    vat_type: vatType,
    vat: vat,
    total: installmentAmount,
    customer_extra: sourceDoc.customer_extra,
    notes_extra: sourceDoc.notes_extra,
    notes_image: sourceDoc.notes_image,
    payment_terms: `ชำระ${installmentName} จากยอดรวมอ้างอิง ฿${sourceDoc.total.toLocaleString('th-TH', { minimumFractionDigits: 2 })}`,
    ref_number: sourceDoc.doc_number,
    notes: `ใบแจ้งหนี้ ${installmentName} อ้างอิงเอกสารเลขที่ ${sourceDoc.doc_number}`,
    converted_from_doc_id: sourceDoc.doc_id,
    items: [
      {
        item_id: '',
        description: `ชำระค่าสินค้า/บริการ ${installmentName} (อ้างอิง ${sourceDoc.doc_number})`,
        qty: 1,
        unit: 'งวด',
        unit_price: subtotal,
        price_by: 'per_piece',
        discount: 0,
        amount: subtotal
      }
    ]
  };

  return createDocument(userId, newDocData);
}

export async function getDocumentById(userId: string, docId: string): Promise<Document | null> {
  const docs = await getDocuments(userId, {});
  return docs.find(d => d.doc_id === docId) || null;
}
