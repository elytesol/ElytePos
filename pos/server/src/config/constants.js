export const PERMISSIONS = [
  'pos.create',
  'pos.void',
  'pos.refund',
  'products.read',
  'products.write',
  'products.delete',
  'stock.read',
  'stock.write',
  'stock.adjust',
  'suppliers.read',
  'suppliers.write',
  'sales.read',
  'sales.void',
  'sales.refund',
  'reports.read',
  'customers.read',
  'customers.write',
  'users.read',
  'users.write',
  'roles.read',
  'roles.write',
  'settings.read',
  'settings.write',
  'branches.read',
  'branches.write',
  'transfers.read',
  'transfers.write',
  'audit.read',
  'shifts.read',
  'shifts.write',
  'expenses.read',
  'expenses.write'
];

const ALL = [...PERMISSIONS];

const BRANCH_OPERATIONS = [
  'pos.create', 'pos.void', 'pos.refund',
  'products.read', 'products.write',
  'stock.read', 'stock.write', 'stock.adjust',
  'suppliers.read', 'suppliers.write',
  'sales.read', 'sales.void', 'sales.refund',
  'reports.read',
  'customers.read', 'customers.write',
  'transfers.read', 'transfers.write',
  'branches.read',
  'shifts.read', 'shifts.write',
  'expenses.read', 'expenses.write',
  'settings.read', 'settings.write'
];

export const DEFAULT_ROLES = [
  {
    name: 'superuser',
    description: 'Highest level. Manages all accounts, branches and settings across every branch.',
    permissions: ALL,
    is_system: 1
  },
  {
    name: 'administrator',
    description: 'Manages user accounts and operations from the main branch, across all branches.',
    permissions: ALL,
    is_system: 1
  },
  {
    name: 'manager',
    description: 'Manages daily operations, staff, stock and reports in their own branch',
    permissions: BRANCH_OPERATIONS,
    is_system: 1
  },
  {
    name: 'cashier',
    description: 'Sells at the till and manages customers in their own branch',
    permissions: [
      'pos.create',
      'products.read',
      'sales.read',
      'customers.read', 'customers.write',
      'branches.read',
      'shifts.read', 'shifts.write',
      'expenses.read', 'expenses.write',
      'settings.read'
    ],
    is_system: 1
  },
  {
    name: 'stockkeeper',
    description: 'Receives stock, transfers stock and tracks suppliers in their own branch',
    permissions: [
      'products.read', 'products.write',
      'stock.read', 'stock.write', 'stock.adjust',
      'suppliers.read', 'suppliers.write',
      'reports.read',
      'transfers.read', 'transfers.write',
      'branches.read',
      'shifts.read', 'expenses.read',
      'settings.read'
    ],
    is_system: 1
  }
];

export const TENDER_METHODS = ['CASH', 'MPESA', 'BANK', 'OTHER'];

export const STOCK_MOVEMENT_TYPES = ['RECEIPT', 'SALE', 'ADJUSTMENT', 'VOID', 'RETURN', 'DAMAGE', 'STORE_ORDER'];

export const DEFAULT_SETTINGS = {
  businessName: 'TenWi Boutique',
  businessNameSw: '',
  address: 'Nairobi, Kenya',
  phone: '',
  email: '',
  currency: 'KES',
  currencySymbol: 'KSh',
  taxRate: 0,
  taxLabel: 'VAT',
  receiptFooter: 'Thank you for choosing us. Karibu tena!',
  receiptHeader: '',
  lowStockThreshold: 10,
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',
  allowNegativeStock: false,
  autoPrintReceipt: false,
  requireShift: false,
  invoicePrefix: 'POS',
  mpesa_consumer_key: '',
  mpesa_consumer_secret: '',
  mpesa_shortcode: '',
  mpesa_passkey: '',
  mpesa_env: 'sandbox',
  mpesa_enabled: false,
  mpesa_stk_enabled: false,
  whatsapp_token: '',
  whatsapp_phone_id: ''
};

export const ROLE_ADMIN = 'admin';

// Printed on every receipt below the store's own footer message.
export const RECEIPT_POWERED_BY = 'Powered by Elytesol Limited';
export const RECEIPT_POWERED_BY_CONTACT = 'elytesol.com · 0729161741';
