export type NavSection =
  | 'pos'
  | 'invoices'
  | 'inventory'
  | 'purchases'
  | 'suppliers'
  | 'customers'
  | 'staff';

export type PaymentMethod = 'efectivo' | 'tarjeta' | 'transferencia';

export type RoleCategory = 'Administrador' | 'Empleado' | 'Personalizado';

export interface RolePermissions {
  pos: boolean; // Realizar ventas y cobros
  viewAllSales: boolean; // Ver todas las ventas (si es false, solo ve las propias)
  cancelInvoices: boolean; // Anular facturas
  inventoryView: boolean; // Consultar inventario y apartado médico
  inventoryEdit: boolean; // Crear/editar medicamentos y ajustar stock
  purchases: boolean; // Realizar y ver compras
  suppliers: boolean; // Gestionar proveedores
  customers: boolean; // Gestionar clientes
  manageRolesAndSettings: boolean; // Gestionar usuarios, roles personalizados y ajustes
}

export interface RoleDefinition {
  id: string;
  name: string;
  category: RoleCategory;
  description: string;
  permissions: RolePermissions;
}

export interface AlertConfig {
  desktopEnabled: boolean;
  intervalHours: number; // Cada cuántas horas notificar (1, 2, 4, 8, 12, 24)
  notifyLowStock: boolean;
  notifyExpired: boolean;
  notifyExpiringSoon: boolean;
  lastNotifiedAt: number; // Timestamp ms
}

export type ItemPresentationMode = 'caja_y_unidad' | 'unidad';

export type SellUnitType = 'box' | 'unit';

export type SalesPeriodKey =
  | 'diaria'
  | 'semanal'
  | 'mensual'
  | 'bimestral'
  | 'trimestral'
  | 'semestral'
  | 'anual';

export interface Medication {
  id: string;
  code: string;
  barcode: string;
  name: string;
  genericName: string;
  concentration: string;
  dosageForm: string;
  category: string;
  laboratory: string;
  requiresPrescription: boolean;
  controlled: boolean;
  presentationMode: ItemPresentationMode;
  unitsPerBox: number;
  unitLabel: string;
  boxLabel: string;
  indications: string;
  usualDosage: string;
  contraindications: string;
  interactions: string;
  storageCondition: string;
  batchNumber: string;
  expiryLabel1?: string;
  expiryDate2?: string;
  batchNumber2?: string;
  expiryLabel2?: string;
  expiryDate3?: string;
  batchNumber3?: string;
  expiryLabel3?: string;
  manufactureDate: string;
  expiryDate: string;
  lastRestockDate: string;
  stock: number;
  minStock: number;
  costPrice: number;
  salePrice: number;
  boxCostPrice: number;
  boxSalePrice: number;
  taxExempt: boolean;
  location: string;
  supplierId?: string;
  imageUrl?: string;
}

export interface CustomLabRule {
  id: string;
  keyword: string;
  laboratory: string;
  matchType: 'nombre' | 'codigo';
}

export interface CartItem {
  medicationId: string;
  code: string;
  name: string;
  genericName: string;
  concentration: string;
  dosageForm: string;
  requiresPrescription: boolean;
  sellBy: SellUnitType;
  unitsPerPack: number;
  sellLabel: string;
  unitPrice: number;
  costPrice: number;
  quantity: number;
  discountPercent: number;
  taxExempt: boolean;
  batchNumber: string;
  expiryDate: string;
}

export interface HeldSale {
  id: string;
  label: string;
  createdAt: string;
  customerId: string | null;
  customerName: string;
  items: CartItem[];
  globalDiscountPercent: number;
  notes: string;
  staffId: string;
  staffName: string;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  date: string;
  status: 'emitida' | 'anulada';
  customerId: string | null;
  customerName: string;
  customerDoc: string;
  staffId: string;
  staffName: string;
  items: CartItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  change: number;
  notes?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
}

export interface PurchaseItem {
  medicationId: string;
  name: string;
  code: string;
  buyBy: SellUnitType;
  unitsPerPack: number;
  quantity: number;
  unitCost: number;
  batchNumber: string;
  expiryDate: string;
  manufactureDate?: string;
}

export interface Purchase {
  id: string;
  purchaseNumber: string;
  supplierInvoice: string;
  date: string;
  supplierId: string;
  supplierName: string;
  staffId: string;
  staffName: string;
  status: 'pagada' | 'pendiente' | 'anulada';
  paymentMethod: PaymentMethod | 'credito';
  items: PurchaseItem[];
  total: number;
  notes?: string;
}

export interface Supplier {
  id: string;
  name: string;
  taxId: string;
  contactName: string;
  phone: string;
  email: string;
  category: string;
  address: string;
  creditDays: number;
  active: boolean;
  notes?: string;
}

export interface Customer {
  id: string;
  name: string;
  documentId: string;
  phone: string;
  email: string;
  birthDate?: string;
  allergies: string;
  chronicConditions?: string;
  address?: string;
  totalPurchases: number;
  totalSpent: number;
  lastVisit?: string;
}

export interface StaffMember {
  id: string;
  username: string;
  password: string;
  name: string;
  roleId: string;
  documentId: string;
  phone: string;
  shift: 'Mañana' | 'Tarde' | 'Completo';
  active: boolean;
  hireDate: string;
}

export interface PharmacySettings {
  name: string;
  branchName: string;
  legalName: string;
  taxId: string;
  phone: string;
  address: string;
  taxRate: number;
  paperWidth: '80mm' | '58mm';
  ticketFooter: string;
}
