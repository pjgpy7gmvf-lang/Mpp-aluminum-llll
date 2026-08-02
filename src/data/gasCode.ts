export const DEFAULT_SHEET_ID = "1JnhalCC3mP6IfFai2vyxy6smv9Wc7RORvVWpSdF2CPA";

export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * ============================================================================
 * ระบบจัดการเอกสารธุรกิจไทย (Thai Business Document Backend)
 * Google Apps Script Web App for Google Sheets
 * Spreadsheet ID: ${DEFAULT_SHEET_ID}
 * ============================================================================
 */

const SPREADSHEET_ID = "${DEFAULT_SHEET_ID}";

function getDb() {
  if (SPREADSHEET_ID && SPREADSHEET_ID.trim() !== "") {
    try {
      return SpreadsheetApp.openById(SPREADSHEET_ID);
    } catch (e) {
      return SpreadsheetApp.getActiveSpreadsheet();
    }
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Handle HTTP GET / POST Requests
 */
function doGet(e) {
  return handleRequest(e);
}

function doPost(e) {
  return handleRequest(e);
}

function handleRequest(e) {
  let response = { success: false, message: "Invalid request" };
  try {
    let contents = {};
    if (e.postData && e.postData.contents) {
      contents = JSON.parse(e.postData.contents);
    } else if (e.parameter) {
      contents = e.parameter;
      if (contents.data) {
        contents = JSON.parse(contents.data);
      }
    }

    const action = contents.action || (e.parameter ? e.parameter.action : "");

    switch (action) {
      case "initDatabase":
        response = setupDatabaseSheets();
        break;
      case "registerUser":
        response = registerUser(contents.data);
        break;
      case "authenticateUser":
        response = authenticateUser(contents.email, contents.password);
        break;
      case "getCompanyProfile":
        response = getCompanyProfile(contents.userId);
        break;
      case "updateCompanyProfile":
        response = updateCompanyProfile(contents.userId, contents.data);
        break;
      case "getCustomers":
        response = getCustomers(contents.userId);
        break;
      case "addCustomer":
        response = addCustomer(contents.userId, contents.data);
        break;
      case "updateCustomer":
        response = updateCustomer(contents.userId, contents.data);
        break;
      case "deleteCustomer":
        response = deleteCustomer(contents.userId, contents.customerId);
        break;
      case "getDocuments":
        response = getDocuments(contents.userId, contents.filters);
        break;
      case "createDocument":
        response = createDocument(contents.userId, contents.data);
        break;
      case "updateDocument":
        response = updateDocument(contents.userId, contents.data);
        break;
      case "convertDocument":
        response = convertDocument(contents.userId, contents.docId, contents.toType);
        break;
      case "updateDocumentStatus":
        response = updateDocumentStatus(contents.userId, contents.docId, contents.status);
        break;
      case "deleteDocument":
        response = deleteDocument(contents.userId, contents.docId);
        break;
      case "getDocumentForPDF":
        response = getDocumentForPDF(contents.userId, contents.docId);
        break;
      default:
        response = { success: false, message: "Unknown action: " + action };
    }
  } catch (err) {
    response = { success: false, message: err.toString(), stack: err.stack };
  }

  const output = ContentService.createTextOutput(JSON.stringify(response));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

/**
 * Helper: Setup Sheets Database Structure
 */
function setupDatabaseSheets() {
  const ss = getDb();
  const sheets = [
    {
      name: "Users",
      headers: ["user_id", "email", "password_hash", "company_name", "address", "tax_id", "logo_url", "phone", "bank_account", "signature_name", "signature_title", "created_at"]
    },
    {
      name: "Customers",
      headers: ["customer_id", "user_id", "name", "address", "tax_id", "contact_name", "phone", "email", "created_at"]
    },
    {
      name: "Documents",
      headers: ["doc_id", "user_id", "doc_type", "doc_number", "customer_id", "doc_date", "due_date", "status", "subtotal", "discount", "vat_type", "vat", "total", "notes", "converted_from_doc_id", "created_at", "ref_number", "customer_extra", "notes_extra", "notes_image", "payment_terms"]
    },
    {
      name: "DocumentItems",
      headers: ["item_id", "doc_id", "description", "width_cm", "height_cm", "area_sqm", "qty", "unit", "unit_price", "price_by", "discount", "amount"]
    },
    {
      name: "Counters",
      headers: ["user_id", "doc_type", "year", "last_number"]
    }
  ];

  sheets.forEach(function(s) {
    let sheet = ss.getSheetByName(s.name);
    if (!sheet) {
      sheet = ss.insertSheet(s.name);
      sheet.appendRow(s.headers);
      sheet.getRange(1, 1, 1, s.headers.length).setFontWeight("bold").setBackground("#F1F5F9");
    }
  });

  return { success: true, message: "สร้างโครงสร้างตารางข้อมูลใน Google Sheet สำเร็จแล้ว" };
}

/**
 * Hash Password helper (SHA-256)
 */
function hashPassword(password) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, password, Utilities.Charset.UTF_8);
  let hash = "";
  for (let i = 0; i < digest.length; i++) {
    let byteVal = digest[i];
    if (byteVal < 0) byteVal += 256;
    let byteStr = byteVal.toString(16);
    if (byteStr.length == 1) byteStr = "0" + byteStr;
    hash += byteStr;
  }
  return hash;
}

/**
 * Authentication & Profile
 */
function registerUser(data) {
  setupDatabaseSheets();
  const ss = getDb();
  const sheet = ss.getSheetByName("Users");
  const values = sheet.getDataRange().getValues();

  const email = (data.email || "").trim().toLowerCase();
  if (!email || !data.password) {
    return { success: false, message: "กรุณาระบุอีเมลและรหัสผ่าน" };
  }

  for (let i = 1; i < values.length; i++) {
    if (values[i][1] && values[i][1].toString().toLowerCase() === email) {
      return { success: false, message: "อีเมลนี้มีผู้ใช้งานในระบบแล้ว" };
    }
  }

  const userId = "U" + new Date().getTime() + Math.floor(Math.random() * 1000);
  const pwdHash = hashPassword(data.password);
  const now = new Date().toISOString();

  const newRow = [
    userId,
    email,
    pwdHash,
    data.company_name || "บริษัท/ร้านค้า ของฉัน",
    data.address || "",
    data.tax_id || "",
    data.logo_url || "",
    data.phone || "",
    data.bank_account || "",
    data.signature_name || "",
    data.signature_title || "",
    now
  ];

  sheet.appendRow(newRow);

  const userObj = {
    user_id: userId,
    email: email,
    company_name: newRow[3],
    address: newRow[4],
    tax_id: newRow[5],
    logo_url: newRow[6],
    phone: newRow[7],
    bank_account: newRow[8],
    signature_name: newRow[9],
    signature_title: newRow[10],
    created_at: now
  };

  return { success: true, message: "ลงทะเบียนสำเร็จ", user: userObj };
}

function authenticateUser(email, password) {
  const ss = getDb();
  const sheet = ss.getSheetByName("Users");
  if (!sheet) return { success: false, message: "ยังไม่ได้เริ่มต้นระบบตารางข้อมูล" };

  const values = sheet.getDataRange().getValues();
  const cleanEmail = (email || "").trim().toLowerCase();
  const pwdHash = hashPassword(password);

  for (let i = 1; i < values.length; i++) {
    if (values[i][1] && values[i][1].toString().toLowerCase() === cleanEmail) {
      if (values[i][2] === pwdHash) {
        const userObj = {
          user_id: values[i][0],
          email: values[i][1],
          company_name: values[i][3],
          address: values[i][4],
          tax_id: values[i][5],
          logo_url: values[i][6],
          phone: values[i][7],
          bank_account: values[i][8],
          signature_name: values[i][9],
          signature_title: values[i][10],
          created_at: values[i][11]
        };
        return { success: true, message: "เข้าสู่ระบบสำเร็จ", user: userObj };
      } else {
        return { success: false, message: "รหัสผ่านไม่ถูกต้อง" };
      }
    }
  }

  return { success: false, message: "ไม่พบอีเมลผู้ใช้งานนี้ในระบบ" };
}

function getCompanyProfile(userId) {
  const ss = getDb();
  const sheet = ss.getSheetByName("Users");
  if (!sheet) return { success: false, message: "ไม่พบตารางข้อมูล Users" };

  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === userId) {
      return {
        success: true,
        profile: {
          user_id: values[i][0],
          email: values[i][1],
          company_name: values[i][3],
          address: values[i][4],
          tax_id: values[i][5],
          logo_url: values[i][6],
          phone: values[i][7],
          bank_account: values[i][8],
          signature_name: values[i][9],
          signature_title: values[i][10]
        }
      };
    }
  }
  return { success: false, message: "ไม่พบโปรไฟล์ผู้ใช้" };
}

function updateCompanyProfile(userId, data) {
  const ss = getDb();
  let sheet = ss.getSheetByName("Users");
  if (!sheet) {
    setupDatabaseSheets();
    sheet = ss.getSheetByName("Users");
  }
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === userId) {
      const rowIndex = i + 1;
      if (data.company_name !== undefined) sheet.getRange(rowIndex, 4).setValue(data.company_name);
      if (data.address !== undefined) sheet.getRange(rowIndex, 5).setValue(data.address);
      if (data.tax_id !== undefined) sheet.getRange(rowIndex, 6).setValue(data.tax_id);
      if (data.logo_url !== undefined) sheet.getRange(rowIndex, 7).setValue(data.logo_url);
      if (data.phone !== undefined) sheet.getRange(rowIndex, 8).setValue(data.phone);
      if (data.bank_account !== undefined) sheet.getRange(rowIndex, 9).setValue(data.bank_account);
      if (data.signature_name !== undefined) sheet.getRange(rowIndex, 10).setValue(data.signature_name);
      if (data.signature_title !== undefined) sheet.getRange(rowIndex, 11).setValue(data.signature_title);

      return { success: true, message: "บันทึกข้อมูลบริษัทสำเร็จ" };
    }
  }

  // If userId not found in sheet, append user row automatically
  const now = new Date().toISOString();
  const newRow = [
    userId,
    data.email || "user@example.com",
    "",
    data.company_name || "บริษัท/ร้านค้า ของฉัน",
    data.address || "",
    data.tax_id || "",
    data.logo_url || "",
    data.phone || "",
    data.bank_account || "",
    data.signature_name || "",
    data.signature_title || "",
    now
  ];
  sheet.appendRow(newRow);
  return { success: true, message: "สร้างและบันทึกข้อมูลบริษัทสำเร็จ" };
}

/**
 * Customer Management
 */
function getCustomers(userId) {
  const ss = getDb();
  const sheet = ss.getSheetByName("Customers");
  if (!sheet) return { success: true, customers: [] };

  const values = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i][1] === userId) {
      list.push({
        customer_id: values[i][0],
        user_id: values[i][1],
        name: values[i][2],
        address: values[i][3],
        tax_id: values[i][4],
        contact_name: values[i][5],
        phone: values[i][6],
        email: values[i][7],
        created_at: values[i][8]
      });
    }
  }

  return { success: true, customers: list };
}

function addCustomer(userId, data) {
  const ss = getDb();
  let sheet = ss.getSheetByName("Customers");
  if (!sheet) {
    setupDatabaseSheets();
    sheet = ss.getSheetByName("Customers");
  }

  const custId = "CUST" + new Date().getTime();
  const now = new Date().toISOString();

  sheet.appendRow([
    custId,
    userId,
    data.name || "",
    data.address || "",
    data.tax_id || "",
    data.contact_name || "",
    data.phone || "",
    data.email || "",
    now
  ]);

  return {
    success: true,
    message: "เพิ่มข้อมูลลูกค้าสำเร็จ",
    customer: {
      customer_id: custId,
      user_id: userId,
      name: data.name,
      address: data.address,
      tax_id: data.tax_id,
      contact_name: data.contact_name,
      phone: data.phone,
      email: data.email,
      created_at: now
    }
  };
}

function updateCustomer(userId, data) {
  const ss = getDb();
  const sheet = ss.getSheetByName("Customers");
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === data.customer_id && values[i][1] === userId) {
      const rowIndex = i + 1;
      sheet.getRange(rowIndex, 3, 1, 6).setValues([[
        data.name || "",
        data.address || "",
        data.tax_id || "",
        data.contact_name || "",
        data.phone || "",
        data.email || ""
      ]]);
      return { success: true, message: "อัปเดตข้อมูลลูกค้าเรียบร้อยแล้ว" };
    }
  }
  return { success: false, message: "ไม่พบลูกค้าดังกล่าว" };
}

function deleteCustomer(userId, customerId) {
  const ss = getDb();
  const sheet = ss.getSheetByName("Customers");
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === customerId && values[i][1] === userId) {
      sheet.deleteRow(i + 1);
      return { success: true, message: "ลบข้อมูลลูกค้าเรียบร้อยแล้ว" };
    }
  }
  return { success: false, message: "ไม่พบลูกค้า" };
}

/**
 * Auto Document Numbering with LockService
 */
function getNextDocNumber(userId, docType, year) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000); // 10 seconds timeout

  try {
    const ss = getDb();
    let sheet = ss.getSheetByName("Counters");
    if (!sheet) {
      setupDatabaseSheets();
      sheet = ss.getSheetByName("Counters");
    }

    const values = sheet.getDataRange().getValues();
    let prefix = "QT";
    if (docType === "invoice") prefix = "IV";
    if (docType === "receipt") prefix = "RC";

    let lastNum = 0;
    let targetRowIndex = -1;

    for (let i = 1; i < values.length; i++) {
      if (values[i][0] === userId && values[i][1] === docType && Number(values[i][2]) === Number(year)) {
        lastNum = Number(values[i][3]) || 0;
        targetRowIndex = i + 1;
        break;
      }
    }

    const newNum = lastNum + 1;
    const paddedNum = ("000" + newNum).slice(-3);
    const docNumber = prefix + year + "-" + paddedNum;

    if (targetRowIndex > 0) {
      sheet.getRange(targetRowIndex, 4).setValue(newNum);
    } else {
      sheet.appendRow([userId, docType, year, newNum]);
    }

    return docNumber;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Document Operations
 */
function getDocuments(userId, filters) {
  const ss = getDb();
  const docSheet = ss.getSheetByName("Documents");
  const itemSheet = ss.getSheetByName("DocumentItems");
  const custSheet = ss.getSheetByName("Customers");

  if (!docSheet) return { success: true, documents: [] };

  const docValues = docSheet.getDataRange().getValues();
  const itemValues = itemSheet ? itemSheet.getDataRange().getValues() : [];
  const custValues = custSheet ? custSheet.getDataRange().getValues() : [];

  // Map customers
  const custMap = {};
  for (let c = 1; c < custValues.length; c++) {
    custMap[custValues[c][0]] = {
      name: custValues[c][2],
      address: custValues[c][3],
      tax_id: custValues[c][4],
      contact_name: custValues[c][5],
      phone: custValues[c][6],
      email: custValues[c][7]
    };
  }

  // Map items by doc_id
  const itemsMap = {};
  for (let m = 1; m < itemValues.length; m++) {
    const docId = itemValues[m][1];
    if (!itemsMap[docId]) itemsMap[docId] = [];
    itemsMap[docId].push({
      item_id: itemValues[m][0],
      doc_id: docId,
      description: itemValues[m][2],
      width_cm: Number(itemValues[m][3]) || 0,
      height_cm: Number(itemValues[m][4]) || 0,
      area_sqm: Number(itemValues[m][5]) || 0,
      qty: Number(itemValues[m][6]) || 1,
      unit: itemValues[m][7] || "ชิ้น",
      unit_price: Number(itemValues[m][8]) || 0,
      price_by: itemValues[m][9] || "per_piece",
      discount: Number(itemValues[m][10]) || 0,
      amount: Number(itemValues[m][11]) || 0
    });
  }

  const docs = [];
  for (let i = 1; i < docValues.length; i++) {
    if (docValues[i][1] === userId) {
      const docId = docValues[i][0];
      const custId = docValues[i][4];
      const customer = custMap[custId] || {};

      const docObj = {
        doc_id: docId,
        user_id: docValues[i][1],
        doc_type: docValues[i][2],
        doc_number: docValues[i][3],
        customer_id: custId,
        customer_name: customer.name || "",
        customer_address: customer.address || "",
        customer_tax_id: customer.tax_id || "",
        customer_phone: customer.phone || "",
        customer_email: customer.email || "",
        doc_date: docValues[i][5],
        due_date: docValues[i][6],
        status: docValues[i][7],
        subtotal: Number(docValues[i][8]) || 0,
        discount: Number(docValues[i][9]) || 0,
        vat_type: docValues[i][10] || "exclusive",
        vat: Number(docValues[i][11]) || 0,
        total: Number(docValues[i][12]) || 0,
        notes: docValues[i][13] || "",
        converted_from_doc_id: docValues[i][14] || "",
        created_at: docValues[i][15] || "",
        ref_number: docValues[i][16] || "",
        customer_extra: docValues[i][17] || "",
        notes_extra: docValues[i][18] || "",
        notes_image: docValues[i][19] || "",
        payment_terms: docValues[i][20] || "none",
        items: itemsMap[docId] || []
      };

      // Filter check
      let matches = true;
      if (filters) {
        if (filters.doc_type && filters.doc_type !== "all" && docObj.doc_type !== filters.doc_type) matches = false;
        if (filters.status && filters.status !== "all" && docObj.status !== filters.status) matches = false;
        if (filters.customer_id && docObj.customer_id !== filters.customer_id) matches = false;
        if (filters.search) {
          const q = filters.search.toLowerCase();
          const searchable = (docObj.doc_number + " " + docObj.customer_name + " " + docObj.notes).toLowerCase();
          if (searchable.indexOf(q) === -1) matches = false;
        }
      }

      if (matches) docs.push(docObj);
    }
  }

  docs.sort(function(a, b) { return new Date(b.created_at) - new Date(a.created_at); });

  return { success: true, documents: docs };
}

function createDocument(userId, data) {
  setupDatabaseSheets();
  const ss = getDb();
  const docSheet = ss.getSheetByName("Documents");
  const itemSheet = ss.getSheetByName("DocumentItems");

  const docId = "DOC" + new Date().getTime();
  const year = new Date(data.doc_date || new Date()).getFullYear();
  const docNumber = data.doc_number || getNextDocNumber(userId, data.doc_type, year);
  const now = new Date().toISOString();

  // Recalculate server-side to ensure precision
  const items = data.items || [];
  let subtotal = 0;
  items.forEach(function(item) {
    const w = Number(item.width_cm) || 0;
    const h = Number(item.height_cm) || 0;
    const area = w > 0 && h > 0 ? (w * h) / 10000 : (Number(item.area_sqm) || 0);
    const qty = Number(item.qty) || 1;
    const price = Number(item.unit_price) || 0;
    const disc = Number(item.discount) || 0;

    let base = item.price_by === "per_sqm" ? area * qty * price : qty * price;
    item.amount = Math.max(0, base - disc);
    item.area_sqm = area;
    subtotal += item.amount;
  });

  const docDiscount = Number(data.discount) || 0;
  const afterDiscount = Math.max(0, subtotal - docDiscount);
  const vatType = data.vat_type || "exclusive";
  let vat = 0;
  let total = afterDiscount;

  if (vatType === "exclusive") {
    vat = Math.round(afterDiscount * 0.07 * 100) / 100;
    total = Math.round((afterDiscount + vat) * 100) / 100;
  } else if (vatType === "inclusive") {
    vat = Math.round((afterDiscount * 7 / 107) * 100) / 100;
    total = Math.round(afterDiscount * 100) / 100;
  }

  docSheet.appendRow([
    docId,
    userId,
    data.doc_type,
    docNumber,
    data.customer_id,
    data.doc_date,
    data.due_date,
    data.status || "draft",
    subtotal,
    docDiscount,
    vatType,
    vat,
    total,
    data.notes || "",
    data.converted_from_doc_id || "",
    now,
    data.ref_number || "",
    data.customer_extra || "",
    data.notes_extra || "",
    data.notes_image || "",
    data.payment_terms || "none"
  ]);

  items.forEach(function(item, idx) {
    const itemId = "ITEM" + docId + "_" + (idx + 1);
    itemSheet.appendRow([
      itemId,
      docId,
      item.description || "",
      item.width_cm || 0,
      item.height_cm || 0,
      item.area_sqm || 0,
      item.qty || 1,
      item.unit || "ชิ้น",
      item.unit_price || 0,
      item.price_by || "per_piece",
      item.discount || 0,
      item.amount || 0
    ]);
  });

  return { success: true, message: "บันทึกเอกสารสำเร็จ", doc_id: docId, doc_number: docNumber };
}

function updateDocument(userId, data) {
  const ss = getDb();
  const docSheet = ss.getSheetByName("Documents");
  const itemSheet = ss.getSheetByName("DocumentItems");

  const docValues = docSheet.getDataRange().getValues();
  for (let i = 1; i < docValues.length; i++) {
    if ((docValues[i][0] === data.doc_id || (data.doc_number && docValues[i][3] === data.doc_number)) && docValues[i][1] === userId) {
      if (docValues[i][7] === "paid" && data.status !== "paid") {
        return { success: false, message: "ไม่อนุญาตให้แก้ไขเอกสารที่ชำระเงินแล้ว" };
      }

      const rowIndex = i + 1;
      const items = data.items || [];
      let subtotal = 0;
      items.forEach(function(item) {
        const w = Number(item.width_cm) || 0;
        const h = Number(item.height_cm) || 0;
        const area = w > 0 && h > 0 ? (w * h) / 10000 : (Number(item.area_sqm) || 0);
        const qty = Number(item.qty) || 1;
        const price = Number(item.unit_price) || 0;
        const disc = Number(item.discount) || 0;

        let base = item.price_by === "per_sqm" ? area * qty * price : qty * price;
        item.amount = Math.max(0, base - disc);
        item.area_sqm = area;
        subtotal += item.amount;
      });

      const docDiscount = Number(data.discount) || 0;
      const afterDiscount = Math.max(0, subtotal - docDiscount);
      const vatType = data.vat_type || "exclusive";
      let vat = 0;
      let total = afterDiscount;

      if (vatType === "exclusive") {
        vat = Math.round(afterDiscount * 0.07 * 100) / 100;
        total = Math.round((afterDiscount + vat) * 100) / 100;
      } else if (vatType === "inclusive") {
        vat = Math.round((afterDiscount * 7 / 107) * 100) / 100;
        total = Math.round(afterDiscount * 100) / 100;
      }

      docSheet.getRange(rowIndex, 5, 1, 17).setValues([[
        data.customer_id,
        data.doc_date,
        data.due_date,
        data.status,
        subtotal,
        docDiscount,
        vatType,
        vat,
        total,
        data.notes || "",
        data.converted_from_doc_id || "",
        docValues[i][15] || new Date().toISOString(),
        data.ref_number || "",
        data.customer_extra || "",
        data.notes_extra || "",
        data.notes_image || "",
        data.payment_terms || "none"
      ]]);

      // Delete existing items for this doc
      const itemValues = itemSheet.getDataRange().getValues();
      for (let k = itemValues.length - 1; k >= 1; k--) {
        if (itemValues[k][1] === data.doc_id) {
          itemSheet.deleteRow(k + 1);
        }
      }

      // Re-insert items
      items.forEach(function(item, idx) {
        const itemId = "ITEM" + data.doc_id + "_" + (idx + 1);
        itemSheet.appendRow([
          itemId,
          data.doc_id,
          item.description || "",
          item.width_cm || 0,
          item.height_cm || 0,
          item.area_sqm || 0,
          item.qty || 1,
          item.unit || "ชิ้น",
          item.unit_price || 0,
          item.price_by || "per_piece",
          item.discount || 0,
          item.amount || 0
        ]);
      });

      return { success: true, message: "อัปเดตเอกสารเรียบร้อยแล้ว" };
    }
  }
  return { success: false, message: "ไม่พบเอกสาร" };
}

function convertDocument(userId, docId, toType) {
  const docsRes = getDocuments(userId, {});
  if (!docsRes.success) return docsRes;

  const sourceDoc = docsRes.documents.find(function(d) { return d.doc_id === docId; });
  if (!sourceDoc) return { success: false, message: "ไม่พบเอกสารต้นทาง" };

  const today = new Date().toISOString().split("T")[0];
  const dueDate = new Date(new Date().setDate(new Date().getDate() + 15)).toISOString().split("T")[0];

  const newDocData = {
    doc_type: toType,
    customer_id: sourceDoc.customer_id,
    doc_date: today,
    due_date: dueDate,
    status: "draft",
    subtotal: sourceDoc.subtotal,
    discount: sourceDoc.discount,
    vat_type: sourceDoc.vat_type,
    vat: sourceDoc.vat,
    total: sourceDoc.total,
    notes: "อ้างอิงเลขที่ " + sourceDoc.doc_number,
    converted_from_doc_id: sourceDoc.doc_id,
    items: sourceDoc.items
  };

  return createDocument(userId, newDocData);
}

function deleteDocument(userId, docId) {
  try {
    const ss = getDb();
    const sheet = ss.getSheetByName("Documents");
    if (!sheet) return { success: false, message: "ไม่พบชีท Documents" };

    let deleted = false;
    const values = sheet.getDataRange().getValues();
    for (let i = values.length - 1; i >= 1; i--) {
      if (values[i][0] === docId && values[i][1] === userId) {
        sheet.deleteRow(i + 1);
        deleted = true;
        break;
      }
    }

    const itemSheet = ss.getSheetByName("DocumentItems");
    if (itemSheet) {
      const itemValues = itemSheet.getDataRange().getValues();
      for (let k = itemValues.length - 1; k >= 1; k--) {
        if (itemValues[k][1] === docId) {
          itemSheet.deleteRow(k + 1);
        }
      }
    }

    if (deleted) {
      return { success: true, message: "ลบเอกสารสำเร็จ" };
    }
    return { success: false, message: "ไม่พบเอกสารที่ต้องการลบ" };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function updateDocumentStatus(userId, docId, status) {
  const ss = getDb();
  const sheet = ss.getSheetByName("Documents");
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === docId && values[i][1] === userId) {
      sheet.getRange(i + 1, 8).setValue(status);
      return { success: true, message: "อัปเดตสถานะเอกสารเป็น " + status + " สำเร็จ" };
    }
  }
  return { success: false, message: "ไม่พบเอกสาร" };
}

function getDocumentForPDF(userId, docId) {
  const docsRes = getDocuments(userId, {});
  if (!docsRes.success) return docsRes;

  const doc = docsRes.documents.find(function(d) { return d.doc_id === docId; });
  if (!doc) return { success: false, message: "ไม่พบเอกสาร" };

  const profileRes = getCompanyProfile(userId);

  return {
    success: true,
    document: doc,
    company: profileRes.profile || {}
  };
}
`;
