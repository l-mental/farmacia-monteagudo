import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShoppingCart,
  Receipt,
  Package,
  Truck,
  Building2,
  Users,
  UserCog,
  Menu,
  X,
  Cross,
  CheckCircle2,
  Moon,
  Sun,
  Bell,
  ShieldCheck,
  UserCheck,
  Sliders,
  LogOut,
} from 'lucide-react';
import {
  AlertConfig,
  CartItem,
  Customer,
  CustomLabRule,
  HeldSale,
  Medication,
  NavSection,
  PaymentMethod,
  PharmacySettings,
  Purchase,
  PurchaseItem,
  RoleDefinition,
  RolePermissions,
  Sale,
  SalesPeriodKey,
  StaffMember,
  Supplier,
} from './types/pharmacy';
import {
  initialAlertConfig,
  initialCustomers,
  initialMedications,
  initialPurchases,
  initialRoles,
  initialSales,
  initialSettings,
  initialStaff,
  initialSuppliers,
} from './data/seedData';
import {
  SALES_PERIODS,
  computePeriodSales,
  formatMoney,
  generateId,
  getMostUrgentExpiry,
  getStockStatus,
  getTodayISO,
} from './utils/formatters';
import { LoginView } from './components/LoginView';
import { POSView } from './components/POSView';
import { SalesInvoicesView } from './components/SalesInvoicesView';
import { InventoryFilter, InventoryView } from './components/InventoryView';
import { PurchasesView } from './components/PurchasesView';
import { SuppliersView } from './components/SuppliersView';
import { CustomersView } from './components/CustomersView';
import { StaffView } from './components/StaffView';
import { ThermalTicketModal } from './components/ThermalTicketModal';
import { AlertsCenterModal } from './components/AlertsCenterModal';
import {
  LOGIN_PATH,
  getSectionPath,
  getSectionTitle,
  normalizePathname,
  pathToSection,
  syncBrowserUrl,
} from './utils/router';

const STORAGE_PREFIX = 'farmagestion_bo_v3_';

function loadState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveState<T>(key: string, value: T): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>(
    () => pathToSection(window.location.pathname) || 'pos'
  );
  const [intendedSection, setIntendedSection] = useState<NavSection | null>(
    () => pathToSection(window.location.pathname)
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modo Nocturno (descanso de ojos)
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    loadState('darkMode', false)
  );

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveState('darkMode', darkMode);
  }, [darkMode]);

  // Estado persistente del sistema con normalización defensiva
  const [medications, setMedications] = useState<Medication[]>(() =>
    loadState('medications', initialMedications).map((m) => ({
      ...initialMedications[0],
      ...m,
      presentationMode: m.presentationMode || 'unidad',
      unitsPerBox: m.unitsPerBox ?? 1,
      unitLabel: m.unitLabel ?? 'unidad',
      boxLabel: m.boxLabel ?? 'caja',
      boxCostPrice: m.boxCostPrice ?? m.costPrice ?? 0,
      boxSalePrice: m.boxSalePrice ?? m.salePrice ?? 0,
      indications: m.indications ?? '',
      usualDosage: m.usualDosage ?? '',
      contraindications: m.contraindications ?? '',
      interactions: m.interactions ?? '',
      storageCondition: m.storageCondition ?? '',
      supplierId: m.supplierId ?? '',
      imageUrl: m.imageUrl ?? '',
      expiryLabel1: m.expiryLabel1 ?? 'Lote 1',
      expiryDate2: m.expiryDate2 ?? '',
      batchNumber2: m.batchNumber2 ?? '',
      expiryLabel2: m.expiryLabel2 ?? 'Lote 2',
      expiryDate3: m.expiryDate3 ?? '',
      batchNumber3: m.batchNumber3 ?? '',
      expiryLabel3: m.expiryLabel3 ?? 'Lote 3',
    }))
  );
  const [customLabRules, setCustomLabRules] = useState<CustomLabRule[]>(() =>
    loadState<CustomLabRule[]>('customLabRules', [
      { id: 'lr_inti', keyword: 'inti', laboratory: 'INTI', matchType: 'nombre' },
      { id: 'lr_bago', keyword: 'bago', laboratory: 'Bagó', matchType: 'nombre' },
      { id: 'lr_cofar', keyword: 'cofar', laboratory: 'Cofar', matchType: 'nombre' },
    ])
  );
  const [sales, setSales] = useState<Sale[]>(() => loadState('sales', initialSales));
  const [heldSales, setHeldSales] = useState<HeldSale[]>(() =>
    loadState('heldSales', [])
  );
  const [purchases, setPurchases] = useState<Purchase[]>(() =>
    loadState('purchases', initialPurchases)
  );
  const [suppliers, setSuppliers] = useState<Supplier[]>(() =>
    loadState('suppliers', initialSuppliers)
  );
  const [customers, setCustomers] = useState<Customer[]>(() =>
    loadState('customers', initialCustomers)
  );
  const [roles, setRoles] = useState<RoleDefinition[]>(() => {
    const loaded = loadState('roles', initialRoles);
    return loaded.length > 0 ? loaded : initialRoles;
  });
  const [staff, setStaff] = useState<StaffMember[]>(() => {
    const loaded = loadState('staff', initialStaff);
    return loaded.map((s, idx) => ({
      ...initialStaff[0],
      ...s,
      username: s.username || `usuario${idx + 1}`,
      password: s.password || '123',
      roleId: s.roleId || (idx === 0 ? 'rol_admin' : 'rol_empleado'),
      documentId: s.documentId ?? '',
      phone: s.phone ?? '',
    }));
  });
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    loadState<string | null>('currentUserId', null)
  );
  const [settings, setSettings] = useState<PharmacySettings>(() => ({
    ...initialSettings,
    ...loadState('settings', initialSettings),
  }));
  const [alertConfig, setAlertConfig] = useState<AlertConfig>(() => ({
    ...initialAlertConfig,
    ...loadState('alertConfig', initialAlertConfig),
  }));

  // Período activo en el apartado central superior de ventas
  const [salesPeriod, setSalesPeriod] = useState<SalesPeriodKey>('diaria');

  // Centro de Alertas y Reporte Imprimible
  const [showAlertsCenter, setShowAlertsCenter] = useState(false);
  const [alertsInitialLine, setAlertsInitialLine] = useState<string>('ALL');
  const [inventoryInitialFilter, setInventoryInitialFilter] =
    useState<InventoryFilter>('all');

  // Estado del carrito actual en POS
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [globalDiscount, setGlobalDiscount] = useState<number>(0);

  // Atajos entre secciones
  const [preselectSupplierId, setPreselectSupplierId] = useState<string | null>(null);
  const [preselectMedId, setPreselectMedId] = useState<string | null>(null);
  const [preselectMedIds, setPreselectMedIds] = useState<string[] | null>(null);

  // Ticket térmico en pantalla
  const [ticketSale, setTicketSale] = useState<Sale | null>(null);

  // Notificación breve
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => saveState('medications', medications), [medications]);
  useEffect(() => saveState('sales', sales), [sales]);
  useEffect(() => saveState('heldSales', heldSales), [heldSales]);
  useEffect(() => saveState('purchases', purchases), [purchases]);
  useEffect(() => saveState('suppliers', suppliers), [suppliers]);
  useEffect(() => saveState('customers', customers), [customers]);
  useEffect(() => saveState('roles', roles), [roles]);
  useEffect(() => saveState('staff', staff), [staff]);
  useEffect(() => saveState('currentUserId', currentUserId), [currentUserId]);
  useEffect(() => saveState('settings', settings), [settings]);
  useEffect(() => saveState('alertConfig', alertConfig), [alertConfig]);
  useEffect(() => saveState('customLabRules', customLabRules), [customLabRules]);

  // Usuario autenticado actual (null => muestra LoginView)
  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    const found = staff.find((s) => s.id === currentUserId && s.active);
    return found || null;
  }, [staff, currentUserId]);

  const activeRole = useMemo<RoleDefinition>(() => {
    if (!currentUser) return roles[0] || initialRoles[0];
    return roles.find((r) => r.id === currentUser.roleId) || roles[0] || initialRoles[0];
  }, [currentUser, roles]);

  const permissions: RolePermissions = activeRole.permissions;

  // Permisos de navegación según el rol (Administrador, Empleado o Personalizado)
  const isSectionAllowed = useCallback(
    (section: NavSection): boolean => {
      switch (section) {
        case 'pos':
          return permissions.pos;
        case 'invoices':
          return (
            permissions.pos ||
            permissions.viewAllSales ||
            permissions.cancelInvoices
          );
        case 'inventory':
          return permissions.inventoryView;
        case 'purchases':
          return permissions.purchases;
        case 'suppliers':
          return permissions.suppliers;
        case 'customers':
          return permissions.customers;
        case 'staff':
          return permissions.manageRolesAndSettings;
        default:
          return false;
      }
    },
    [permissions]
  );

  // Navegación centralizada que actualiza estado + URL del navegador
  const navigateToSection = useCallback(
    (section: NavSection, replace = false) => {
      if (!isSectionAllowed(section)) {
        const order: NavSection[] = [
          'pos',
          'invoices',
          'inventory',
          'purchases',
          'suppliers',
          'customers',
          'staff',
        ];
        const fallback = order.find((s) => isSectionAllowed(s)) || 'pos';
        setActiveSection(fallback);
        syncBrowserUrl(
          getSectionPath(fallback),
          `${getSectionTitle(fallback)} — ${settings.name}`,
          true
        );
        return;
      }
      setActiveSection(section);
      syncBrowserUrl(
        getSectionPath(section),
        `${getSectionTitle(section)} — ${settings.name}`,
        replace
      );
    },
    [isSectionAllowed, settings.name]
  );

  // Sincronizar URL con estado de autenticación, permisos y ruta inicial
  useEffect(() => {
    const currentPath = normalizePathname(window.location.pathname);

    if (!currentUser) {
      if (currentPath !== LOGIN_PATH) {
        const requested = pathToSection(currentPath);
        if (requested) setIntendedSection(requested);
        syncBrowserUrl(
          LOGIN_PATH,
          `Iniciar Sesión — ${settings.name}`,
          true
        );
      } else {
        document.title = `Iniciar Sesión — ${settings.name}`;
      }
      return;
    }

    // Usuario autenticado: resolver ruta desde URL o sección permitida
    const fromPath = pathToSection(currentPath);
    if (fromPath && isSectionAllowed(fromPath)) {
      if (activeSection !== fromPath) setActiveSection(fromPath);
      syncBrowserUrl(
        getSectionPath(fromPath),
        `${getSectionTitle(fromPath)} — ${settings.name}`,
        true
      );
      return;
    }

    if (isSectionAllowed(activeSection) && currentPath !== '/' && currentPath !== LOGIN_PATH && !fromPath) {
      // Ruta desconocida -> redirigir a la sección activa válida
      navigateToSection(activeSection, true);
      return;
    }

    const order: NavSection[] = [
      'pos',
      'invoices',
      'inventory',
      'purchases',
      'suppliers',
      'customers',
      'staff',
    ];
    const target = isSectionAllowed(activeSection)
      ? activeSection
      : order.find((s) => isSectionAllowed(s)) || 'pos';
    navigateToSection(target, true);
  }, [currentUser, activeSection, isSectionAllowed, navigateToSection, settings.name]);

  // Soportar botones Atrás / Adelante del navegador
  useEffect(() => {
    const handlePopState = () => {
      if (!currentUser) {
        syncBrowserUrl(LOGIN_PATH, `Iniciar Sesión — ${settings.name}`, true);
        return;
      }
      const next = pathToSection(window.location.pathname);
      if (next && isSectionAllowed(next)) {
        setActiveSection(next);
        document.title = `${getSectionTitle(next)} — ${settings.name}`;
      } else {
        navigateToSection(activeSection, true);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser, activeSection, isSectionAllowed, navigateToSection, settings.name]);

  // Ventas visibles: quienes tienen viewAllSales ven TODAS; los demás solo las propias
  const visibleSales = useMemo(() => {
    if (!currentUser) return [];
    if (permissions.viewAllSales) return sales;
    return sales.filter((s) => s.staffId === currentUser.id);
  }, [sales, permissions.viewAllSales, currentUser]);

  // Cálculo del apartado central superior de ventas por período
  const periodMetrics = useMemo(
    () => computePeriodSales(visibleSales, salesPeriod),
    [visibleSales, salesPeriod]
  );

  const todaySalesTotal = useMemo(
    () => computePeriodSales(visibleSales, 'diaria').total,
    [visibleSales]
  );

  // Listado de alertas de inventario (evalúa stock y cualquiera de las 3 fechas de vencimiento)
  const alertItems = useMemo(() => {
    return medications
      .map((med) => {
        const stockInfo = getStockStatus(med);
        const urgentExpiry = getMostUrgentExpiry(med);
        const expiryInfo = {
          status: urgentExpiry.status,
          days: urgentExpiry.days,
          label: urgentExpiry.statusLabel,
        };
        const hasStockIssue = stockInfo.status === 'agotado' || stockInfo.status === 'bajo';
        const hasExpiryIssue =
          expiryInfo.status === 'vencido' ||
          expiryInfo.status === 'critico' ||
          expiryInfo.status === 'proximo';
        if (!hasStockIssue && !hasExpiryIssue) return null;
        return { med, stockInfo, expiryInfo, hasStockIssue, hasExpiryIssue };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [medications]);

  // Envío de notificación de escritorio para computadora
  const fireDesktopNotification = useCallback(
    (isTest = false) => {
      const matching = alertItems.filter((item) => {
        if (item.hasStockIssue && alertConfig.notifyLowStock) return true;
        if (item.expiryInfo.status === 'vencido' && alertConfig.notifyExpired) return true;
        if (
          (item.expiryInfo.status === 'critico' || item.expiryInfo.status === 'proximo') &&
          alertConfig.notifyExpiringSoon
        ) {
          return true;
        }
        return false;
      });

      const lowCount = matching.filter((m) => m.hasStockIssue).length;
      const expCount = matching.filter((m) => m.expiryInfo.status === 'vencido').length;
      const soonCount = matching.filter(
        (m) => m.expiryInfo.status === 'critico' || m.expiryInfo.status === 'proximo'
      ).length;

      if (!isTest && matching.length === 0) return;

      const body =
        matching.length === 0
          ? 'Tu inventario no presenta productos con stock bajo ni vencidos.'
          : `${lowCount} con stock bajo/nulo · ${expCount} vencido(s) · ${soonCount} por vencer. Haz clic para revisar o imprimir la lista de compra.`;

      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const notif = new Notification(`${settings.name} · Alerta de Inventario`, {
          body,
        });
        notif.onclick = () => {
          window.focus();
          setShowAlertsCenter(true);
        };
        setAlertConfig((prev) => ({ ...prev, lastNotifiedAt: Date.now() }));
      } else if (isTest) {
        showToast('Permiso de notificaciones de escritorio no concedido en el navegador.');
      }
    },
    [
      alertItems,
      alertConfig.notifyLowStock,
      alertConfig.notifyExpired,
      alertConfig.notifyExpiringSoon,
      settings.name,
      showToast,
    ]
  );

  // Temporizador automático cada X horas configuradas
  useEffect(() => {
    if (!currentUser || !alertConfig.desktopEnabled) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const intervalMs = Math.max(1, alertConfig.intervalHours) * 3600 * 1000;

    const checkAndNotify = () => {
      const elapsed = Date.now() - (alertConfig.lastNotifiedAt || 0);
      if (elapsed >= intervalMs) {
        fireDesktopNotification(false);
      }
    };

    checkAndNotify();
    const timer = window.setInterval(checkAndNotify, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [
    currentUser,
    alertConfig.desktopEnabled,
    alertConfig.intervalHours,
    alertConfig.lastNotifiedAt,
    fireDesktopNotification,
  ]);

  // --- Handlers de Venta y Cobro ---
  const handleHoldSale = () => {
    if (cart.length === 0 || !currentUser) return;
    const customer = customers.find((c) => c.id === selectedCustomerId);
    const held: HeldSale = {
      id: generateId('hold'),
      label: `Espera #${heldSales.length + 1}`,
      createdAt: new Date().toISOString(),
      customerId: selectedCustomerId,
      customerName: customer ? customer.name : 'Público General',
      items: cart,
      globalDiscountPercent: globalDiscount,
      notes: '',
      staffId: currentUser.id,
      staffName: currentUser.name,
    };
    setHeldSales((prev) => [held, ...prev]);
    setCart([]);
    setSelectedCustomerId(null);
    setGlobalDiscount(0);
    showToast('Venta guardada en espera.');
  };

  const handleResumeSale = (heldId: string) => {
    if (!currentUser) return;
    const target = heldSales.find((h) => h.id === heldId);
    if (!target) return;

    if (cart.length > 0) {
      const currentCus = customers.find((c) => c.id === selectedCustomerId);
      const swapHeld: HeldSale = {
        id: generateId('hold'),
        label: `Espera #${heldSales.length + 1}`,
        createdAt: new Date().toISOString(),
        customerId: selectedCustomerId,
        customerName: currentCus ? currentCus.name : 'Público General',
        items: cart,
        globalDiscountPercent: globalDiscount,
        notes: '',
        staffId: currentUser.id,
        staffName: currentUser.name,
      };
      setHeldSales((prev) => [swapHeld, ...prev.filter((h) => h.id !== heldId)]);
    } else {
      setHeldSales((prev) => prev.filter((h) => h.id !== heldId));
    }

    setCart(target.items);
    setSelectedCustomerId(target.customerId);
    setGlobalDiscount(target.globalDiscountPercent);
    showToast(`Continuando venta de ${target.customerName}`);
  };

  const handleDeleteHeldSale = (heldId: string) => {
    setHeldSales((prev) => prev.filter((h) => h.id !== heldId));
  };

  const handleCompleteSale = ({
    paymentMethod,
    amountPaid,
    notes,
  }: {
    paymentMethod: PaymentMethod;
    amountPaid: number;
    notes: string;
  }) => {
    if (cart.length === 0 || !currentUser) return;

    const subtotal = cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
    const discountAmount = subtotal * (globalDiscount / 100);
    const taxableBase = cart.reduce((acc, item) => {
      if (item.taxExempt) return acc;
      const lineTotal = item.unitPrice * item.quantity;
      return acc + lineTotal * (1 - globalDiscount / 100);
    }, 0);
    const taxAmount = taxableBase * (settings.taxRate / 100);
    const total = Math.max(0, subtotal - discountAmount + taxAmount);
    const change = paymentMethod === 'efectivo' ? Math.max(0, amountPaid - total) : 0;

    const customer = customers.find((c) => c.id === selectedCustomerId);
    const nextNum = 101 + sales.length;
    const invoiceNumber = `FAC-${String(nextNum).padStart(6, '0')}`;

    const newSale: Sale = {
      id: generateId('sal'),
      invoiceNumber,
      date: new Date().toISOString(),
      status: 'emitida',
      customerId: customer ? customer.id : null,
      customerName: customer ? customer.name : 'Público General',
      customerDoc: customer ? customer.documentId : '0',
      staffId: currentUser.id,
      staffName: currentUser.name,
      items: cart,
      subtotal,
      discountAmount,
      taxAmount,
      total,
      paymentMethod,
      amountPaid,
      change,
      notes,
    };

    setSales((prev) => [newSale, ...prev]);

    setMedications((prev) =>
      prev.map((med) => {
        const unitsSold = cart
          .filter((c) => c.medicationId === med.id)
          .reduce((acc, c) => acc + c.quantity * c.unitsPerPack, 0);
        if (unitsSold === 0) return med;
        return {
          ...med,
          stock: Math.max(0, med.stock - unitsSold),
        };
      })
    );

    if (customer) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === customer.id
            ? {
                ...c,
                totalPurchases: c.totalPurchases + 1,
                totalSpent: c.totalSpent + total,
                lastVisit: getTodayISO(),
              }
            : c
        )
      );
    }

    setCart([]);
    setSelectedCustomerId(null);
    setGlobalDiscount(0);
    setTicketSale(newSale);
    showToast(`Cobro exitoso · ${invoiceNumber}`);
  };

  const handleCancelInvoice = (saleId: string, reason: string) => {
    if (!currentUser || !permissions.cancelInvoices) return;
    const target = sales.find((s) => s.id === saleId);
    if (!target || target.status === 'anulada') return;

    setSales((prev) =>
      prev.map((s) =>
        s.id === saleId
          ? {
              ...s,
              status: 'anulada',
              cancelledAt: new Date().toISOString(),
              cancelledBy: currentUser.name,
              cancelReason: reason,
            }
          : s
      )
    );

    setMedications((prev) =>
      prev.map((med) => {
        const unitsRestored = target.items
          .filter((i) => i.medicationId === med.id)
          .reduce((acc, i) => acc + i.quantity * i.unitsPerPack, 0);
        if (unitsRestored === 0) return med;
        return {
          ...med,
          stock: med.stock + unitsRestored,
        };
      })
    );

    if (target.customerId) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === target.customerId
            ? {
                ...c,
                totalPurchases: Math.max(0, c.totalPurchases - 1),
                totalSpent: Math.max(0, c.totalSpent - target.total),
              }
            : c
        )
      );
    }

    showToast(`Factura ${target.invoiceNumber} anulada y stock reintegrado.`);
  };

  // --- Inventario ---
  const handleSaveMedication = (med: Medication) => {
    setMedications((prev) => {
      const exists = prev.some((m) => m.id === med.id);
      return exists ? prev.map((m) => (m.id === med.id ? med : m)) : [med, ...prev];
    });
    showToast(`Medicamento "${med.name}" guardado.`);
  };

  const handleQuickAdjustStock = (medId: string, delta: number) => {
    setMedications((prev) =>
      prev.map((m) =>
        m.id === medId
          ? {
              ...m,
              stock: Math.max(0, m.stock + delta),
              lastRestockDate: delta > 0 ? getTodayISO() : m.lastRestockDate,
            }
          : m
      )
    );
  };

  const handleApplyRestockBatch = (
    entries: Array<{ medicationId: string; addBaseUnits: number }>
  ) => {
    if (entries.length === 0) return;
    const map = new Map(entries.map((e) => [e.medicationId, e.addBaseUnits]));
    setMedications((prev) =>
      prev.map((m) => {
        const add = map.get(m.id) || 0;
        if (add <= 0) return m;
        return {
          ...m,
          stock: m.stock + add,
          lastRestockDate: getTodayISO(),
        };
      })
    );
    showToast(`Stock cargado para ${entries.length} producto(s) en inventario.`);
  };

  const handleSaveLabRule = (rule: CustomLabRule) => {
    setCustomLabRules((prev) => {
      const exists = prev.some((r) => r.id === rule.id);
      return exists ? prev.map((r) => (r.id === rule.id ? rule : r)) : [rule, ...prev];
    });
    showToast(`Regla automática "${rule.keyword}" → ${rule.laboratory} guardada.`);
  };

  const handleDeleteLabRule = (ruleId: string) => {
    setCustomLabRules((prev) => prev.filter((r) => r.id !== ruleId));
    showToast('Regla automática eliminada.');
  };

  // --- Compras ---
  const handleRegisterPurchase = ({
    supplierId,
    supplierInvoice,
    paymentMethod,
    items,
    notes,
  }: {
    supplierId: string;
    supplierInvoice: string;
    paymentMethod: PaymentMethod | 'credito';
    items: PurchaseItem[];
    notes: string;
  }) => {
    if (!currentUser) return;
    const supplier = suppliers.find((s) => s.id === supplierId);
    const total = items.reduce((acc, i) => acc + i.quantity * i.unitCost, 0);
    const nextNum = 41 + purchases.length;
    const purchaseNumber = `COM-${String(nextNum).padStart(6, '0')}`;

    const newPurchase: Purchase = {
      id: generateId('pur'),
      purchaseNumber,
      supplierInvoice,
      date: getTodayISO(),
      supplierId,
      supplierName: supplier?.name || 'Proveedor',
      staffId: currentUser.id,
      staffName: currentUser.name,
      status: paymentMethod === 'credito' ? 'pendiente' : 'pagada',
      paymentMethod,
      items,
      total,
      notes,
    };

    setPurchases((prev) => [newPurchase, ...prev]);

    setMedications((prev) =>
      prev.map((med) => {
        const boughtLines = items.filter((i) => i.medicationId === med.id);
        if (boughtLines.length === 0) return med;
        const addedBaseUnits = boughtLines.reduce(
          (acc, b) => acc + b.quantity * b.unitsPerPack,
          0
        );
        const lastBought = boughtLines[boughtLines.length - 1];
        return {
          ...med,
          stock: med.stock + addedBaseUnits,
          costPrice:
            lastBought.buyBy === 'unit'
              ? lastBought.unitCost
              : lastBought.unitCost / Math.max(1, lastBought.unitsPerPack),
          boxCostPrice:
            lastBought.buyBy === 'box' ? lastBought.unitCost : med.boxCostPrice,
          batchNumber: lastBought.batchNumber || med.batchNumber,
          expiryDate: lastBought.expiryDate || med.expiryDate,
          lastRestockDate: getTodayISO(),
        };
      })
    );

    showToast(`Compra ${purchaseNumber} registrada e ingresada al inventario.`);
  };

  const handleMarkPurchasePaid = (purchaseId: string) => {
    setPurchases((prev) =>
      prev.map((p) => (p.id === purchaseId ? { ...p, status: 'pagada' } : p))
    );
    showToast('Compra marcada como pagada.');
  };

  const handleCancelPurchase = (purchaseId: string) => {
    const target = purchases.find((p) => p.id === purchaseId);
    if (!target || target.status === 'anulada') return;
    setPurchases((prev) =>
      prev.map((p) => (p.id === purchaseId ? { ...p, status: 'anulada' } : p))
    );
    setMedications((prev) =>
      prev.map((med) => {
        const boughtUnits = target.items
          .filter((i) => i.medicationId === med.id)
          .reduce((acc, i) => acc + i.quantity * i.unitsPerPack, 0);
        if (boughtUnits === 0) return med;
        return {
          ...med,
          stock: Math.max(0, med.stock - boughtUnits),
        };
      })
    );
    showToast(`Compra ${target.purchaseNumber} anulada.`);
  };

  const handleSaveSupplier = (sup: Supplier) => {
    setSuppliers((prev) => {
      const exists = prev.some((s) => s.id === sup.id);
      return exists ? prev.map((s) => (s.id === sup.id ? sup : s)) : [sup, ...prev];
    });
    showToast(`Proveedor "${sup.name}" guardado.`);
  };

  const handleSaveCustomer = (cus: Customer) => {
    setCustomers((prev) => {
      const exists = prev.some((c) => c.id === cus.id);
      return exists ? prev.map((c) => (c.id === cus.id ? cus : c)) : [cus, ...prev];
    });
    showToast(`Cliente "${cus.name}" guardado.`);
  };

  const handleQuickAddCustomer = (
    data: Omit<Customer, 'id' | 'totalPurchases' | 'totalSpent'>
  ): Customer => {
    const created: Customer = {
      id: generateId('cus'),
      totalPurchases: 0,
      totalSpent: 0,
      ...data,
    };
    setCustomers((prev) => [created, ...prev]);
    showToast(`Cliente "${created.name}" registrado.`);
    return created;
  };

  const handleSaveStaff = (member: StaffMember) => {
    setStaff((prev) => {
      const exists = prev.some((s) => s.id === member.id);
      return exists
        ? prev.map((s) => (s.id === member.id ? member : s))
        : [member, ...prev];
    });
    showToast(`Usuario "${member.name}" guardado.`);
  };

  const handleSaveRole = (role: RoleDefinition) => {
    setRoles((prev) => {
      const exists = prev.some((r) => r.id === role.id);
      return exists ? prev.map((r) => (r.id === role.id ? role : r)) : [...prev, role];
    });
    showToast(`Rol "${role.name}" guardado.`);
  };

  const handleDeleteRole = (roleId: string) => {
    const inUse = staff.some((s) => s.roleId === roleId);
    if (inUse) {
      showToast('No puedes eliminar un rol asignado a usuarios activos.');
      return;
    }
    setRoles((prev) => prev.filter((r) => r.id !== roleId));
    showToast('Rol personalizado eliminado.');
  };

  const handleResetDemoData = () => {
    setMedications(initialMedications);
    setSales(initialSales);
    setHeldSales([]);
    setPurchases(initialPurchases);
    setSuppliers(initialSuppliers);
    setCustomers(initialCustomers);
    setRoles(initialRoles);
    setStaff(initialStaff);
    setSettings(initialSettings);
    setAlertConfig(initialAlertConfig);
    setCart([]);
    setSelectedCustomerId(null);
    showToast('Datos restaurados.');
  };

  const handleLogout = () => {
    setCurrentUserId(null);
    setIntendedSection(null);
    setCart([]);
    setSelectedCustomerId(null);
    setGlobalDiscount(0);
    setMobileMenuOpen(false);
    syncBrowserUrl(LOGIN_PATH, `Iniciar Sesión — ${settings.name}`, false);
  };

  // Si no hay sesión iniciada, mostrar pantalla de Login
  if (!currentUser) {
    return (
      <LoginView
        settings={settings}
        staff={staff}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onLogin={(member) => {
          const userRole =
            roles.find((r) => r.id === member.roleId) || roles[0] || initialRoles[0];
          const perms = userRole.permissions;
          const canAccess = (sec: NavSection) => {
            if (sec === 'pos') return perms.pos;
            if (sec === 'invoices')
              return perms.pos || perms.viewAllSales || perms.cancelInvoices;
            if (sec === 'inventory') return perms.inventoryView;
            if (sec === 'purchases') return perms.purchases;
            if (sec === 'suppliers') return perms.suppliers;
            if (sec === 'customers') return perms.customers;
            if (sec === 'staff') return perms.manageRolesAndSettings;
            return false;
          };
          const order: NavSection[] = [
            'pos',
            'invoices',
            'inventory',
            'purchases',
            'suppliers',
            'customers',
            'staff',
          ];
          const destination =
            intendedSection && canAccess(intendedSection)
              ? intendedSection
              : order.find((s) => canAccess(s)) || 'pos';

          setCurrentUserId(member.id);
          setIntendedSection(null);
          setActiveSection(destination);
          syncBrowserUrl(
            getSectionPath(destination),
            `${getSectionTitle(destination)} — ${settings.name}`,
            true
          );
          showToast(`Bienvenido, ${member.name}`);
        }}
      />
    );
  }

  const navItems: {
    id: NavSection;
    label: string;
    icon: React.FC<{ className?: string }>;
    counter?: number;
  }[] = [
    {
      id: 'pos',
      label: 'Punto de Venta',
      icon: ShoppingCart,
      counter: heldSales.length > 0 ? heldSales.length : undefined,
    },
    { id: 'invoices', label: 'Facturas y Cobros', icon: Receipt },
    {
      id: 'inventory',
      label: 'Inventario Médico',
      icon: Package,
      counter: alertItems.length > 0 ? alertItems.length : undefined,
    },
    { id: 'purchases', label: 'Compras', icon: Truck },
    { id: 'suppliers', label: 'Proveedores', icon: Building2 },
    { id: 'customers', label: 'Clientes', icon: Users },
    { id: 'staff', label: 'Acceso, Roles y Ajustes', icon: UserCog },
  ];

  const visibleNavItems = navItems.filter((item) => isSectionAllowed(item.id));

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-transform duration-200 lg:static lg:w-60 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 sm:h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white shrink-0">
              <Cross className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                {settings.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {settings.branchName} · Bolivia
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-slate-400 lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const href = getSectionPath(item.id);
            return (
              <a
                key={item.id}
                href={href}
                onClick={(e) => {
                  e.preventDefault();
                  if (item.id === 'inventory') setInventoryInitialFilter('all');
                  navigateToSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>

                {item.counter !== undefined && (
                  <span className="ml-2 font-mono text-xs font-bold tabular-nums text-amber-700 dark:text-amber-400">
                    {item.counter}
                  </span>
                )}
              </a>
            );
          })}
        </nav>

        {/* Pie del sidebar: sesión actual, ventas de hoy y cerrar sesión */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-3 shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            <div>
              {permissions.viewAllSales ? 'Ventas de hoy (Total)' : 'Tus ventas de hoy'}
            </div>
            <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoney(todaySalesTotal)}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2.5">
            <div className="flex items-center gap-1.5 min-w-0">
              {activeRole.category === 'Administrador' ? (
                <ShieldCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
              ) : activeRole.category === 'Personalizado' ? (
                <Sliders className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              ) : (
                <UserCheck className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {currentUser.name}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {activeRole.name}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 shrink-0"
              title="Cerrar sesión"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Barra Superior responsiva */}
        <header className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 sm:px-5 shrink-0">
          {/* Izquierda: Menú móvil + Nombre compacto */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {activeSection === 'pos'
                  ? 'Punto de Venta'
                  : activeSection === 'invoices'
                  ? 'Facturas'
                  : activeSection === 'inventory'
                  ? 'Inventario'
                  : activeSection === 'purchases'
                  ? 'Compras'
                  : activeSection === 'suppliers'
                  ? 'Proveedores'
                  : activeSection === 'customers'
                  ? 'Clientes'
                  : 'Acceso y Roles'}
              </div>
              <div className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {currentUser.name} · {activeRole.name}
              </div>
            </div>
          </div>

          {/* CENTRO SUPERIOR: Apartado de Ventas (7 períodos) */}
          <div className="order-3 w-full lg:order-none lg:w-auto flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1.5 min-w-0">
            <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-0.5 sm:pb-0">
              {SALES_PERIODS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setSalesPeriod(p.key)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    salesPeriod === p.key
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex items-baseline gap-1.5 sm:border-l sm:border-slate-200 sm:dark:border-slate-700 sm:pl-2.5 shrink-0 ml-auto">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {permissions.viewAllSales ? 'Total:' : 'Tuyo:'}
              </span>
              <span className="font-mono text-sm font-bold tabular-nums text-teal-700 dark:text-teal-400 whitespace-nowrap">
                {formatMoney(periodMetrics.total)}
              </span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                ({periodMetrics.count})
              </span>
            </div>
          </div>

          {/* DERECHA SUPERIOR: Alertas (PC + Impresión), Modo Nocturno y Cerrar Sesión */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAlertsInitialLine('ALL');
                setShowAlertsCenter(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                alertItems.length > 0
                  ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
              title="Abrir Centro de Alertas, Notificaciones PC e Impresión de Faltantes"
            >
              <Bell className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Alertas</span>
              <span className="font-mono font-bold tabular-nums">
                ({alertItems.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-100 dark:hover:bg-slate-700"
              title="Activar o desactivar modo nocturno para descanso de ojos"
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden xl:inline">Modo Claro</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-600" />
                  <span className="hidden xl:inline">Modo Nocturno</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 hover:border-red-300 hover:text-red-700 dark:hover:text-red-400"
              title="Cerrar sesión"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </header>

        {/* Contenido principal */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-5">
          {activeSection === 'pos' && permissions.pos && (
            <POSView
              medications={medications}
              customers={customers}
              suppliers={suppliers}
              customLabRules={customLabRules}
              heldSales={heldSales}
              activeStaff={currentUser}
              canEditInventory={permissions.inventoryEdit}
              settings={settings}
              cart={cart}
              setCart={setCart}
              selectedCustomerId={selectedCustomerId}
              setSelectedCustomerId={setSelectedCustomerId}
              globalDiscount={globalDiscount}
              setGlobalDiscount={setGlobalDiscount}
              onHoldSale={handleHoldSale}
              onResumeSale={handleResumeSale}
              onDeleteHeldSale={handleDeleteHeldSale}
              onCompleteSale={handleCompleteSale}
              onQuickAddCustomer={handleQuickAddCustomer}
              onQuickSaveMedication={handleSaveMedication}
            />
          )}

          {activeSection === 'invoices' && isSectionAllowed('invoices') && (
            <SalesInvoicesView
              sales={visibleSales}
              canViewAll={permissions.viewAllSales}
              canCancel={permissions.cancelInvoices}
              roleName={activeRole.name}
              currentStaffName={currentUser.name}
              onViewTicket={(sale) => setTicketSale(sale)}
              onCancelInvoice={handleCancelInvoice}
              onGoToPOS={() => navigateToSection('pos')}
            />
          )}

          {activeSection === 'inventory' && permissions.inventoryView && (
            <InventoryView
              medications={medications}
              suppliers={suppliers}
              customLabRules={customLabRules}
              canEdit={permissions.inventoryEdit}
              canPurchase={permissions.purchases}
              initialFilter={inventoryInitialFilter}
              onSaveMedication={handleSaveMedication}
              onSaveLabRule={handleSaveLabRule}
              onDeleteLabRule={handleDeleteLabRule}
              onQuickAdjustStock={handleQuickAdjustStock}
              onRestockShortcut={(medId) => {
                setPreselectMedId(medId);
                navigateToSection('purchases');
              }}
              onOpenAlertsReport={(line) => {
                setAlertsInitialLine(line || 'ALL');
                setShowAlertsCenter(true);
              }}
            />
          )}

          {activeSection === 'purchases' && permissions.purchases && (
            <PurchasesView
              purchases={purchases}
              suppliers={suppliers}
              medications={medications}
              preselectedSupplierId={preselectSupplierId}
              preselectedMedId={preselectMedId}
              preselectedMedIds={preselectMedIds}
              onClearPreselect={() => {
                setPreselectSupplierId(null);
                setPreselectMedId(null);
                setPreselectMedIds(null);
              }}
              onRegisterPurchase={handleRegisterPurchase}
              onMarkPurchasePaid={handleMarkPurchasePaid}
              onCancelPurchase={handleCancelPurchase}
            />
          )}

          {activeSection === 'suppliers' && permissions.suppliers && (
            <SuppliersView
              suppliers={suppliers}
              purchases={purchases}
              onSaveSupplier={handleSaveSupplier}
              onStartPurchaseForSupplier={(supId) => {
                setPreselectSupplierId(supId);
                navigateToSection('purchases');
              }}
            />
          )}

          {activeSection === 'customers' && permissions.customers && (
            <CustomersView
              customers={customers}
              onSaveCustomer={handleSaveCustomer}
              onSellToCustomer={(cusId) => {
                setSelectedCustomerId(cusId);
                navigateToSection('pos');
              }}
            />
          )}

          {activeSection === 'staff' && permissions.manageRolesAndSettings && (
            <StaffView
              staff={staff}
              roles={roles}
              currentUserId={currentUser.id}
              settings={settings}
              onSaveStaff={handleSaveStaff}
              onSaveRole={handleSaveRole}
              onDeleteRole={handleDeleteRole}
              onSaveSettings={(newSettings) => {
                setSettings(newSettings);
                showToast('Configuración guardada.');
              }}
              onResetDemoData={handleResetDemoData}
            />
          )}
        </main>
      </div>

      <AlertsCenterModal
        isOpen={showAlertsCenter}
        onClose={() => setShowAlertsCenter(false)}
        medications={medications}
        suppliers={suppliers}
        settings={settings}
        alertConfig={alertConfig}
        canPurchase={permissions.purchases}
        canEditInventory={permissions.inventoryEdit}
        initialSelectedLine={alertsInitialLine}
        onUpdateAlertConfig={setAlertConfig}
        onTestDesktopNotification={() => fireDesktopNotification(true)}
        onApplyRestockBatch={handleApplyRestockBatch}
        onCreatePurchaseFromAlerts={(medIds) => {
          setPreselectMedIds(medIds);
          navigateToSection('purchases');
        }}
      />

      <ThermalTicketModal
        sale={ticketSale}
        settings={settings}
        onClose={() => setTicketSale(null)}
        onNewSale={activeSection === 'pos' ? () => setTicketSale(null) : undefined}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-slate-800 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
