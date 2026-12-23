import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  PauseCircle,
  PlayCircle,
  CreditCard,
  Banknote,
  Smartphone,
  UserPlus,
  Stethoscope,
  AlertTriangle,
  ShoppingBag,
  Printer,
  X,
  Package,
  Upload,
  Sparkles,
  PackagePlus,
} from 'lucide-react';
import {
  CartItem,
  Customer,
  CustomLabRule,
  HeldSale,
  ItemPresentationMode,
  Medication,
  PaymentMethod,
  PharmacySettings,
  SellUnitType,
  StaffMember,
  Supplier,
} from '../types/pharmacy';
import {
  addDaysISO,
  formatDate,
  formatMoney,
  formatStockDisplay,
  generateId,
  getAllExpiryEntries,
  getCartCommittedBaseUnits,
  getMostUrgentExpiry,
  getStockStatus,
  getTodayISO,
  isAllExpiriesExpired,
} from '../utils/formatters';
import {
  COMMON_CATEGORIES,
  compressImageToDataUrl,
  detectLaboratory,
  getAllLaboratoryOptions,
} from '../utils/laboratories';
import { MedicalDetailModal } from './MedicalDetailModal';
import { ProductThumbnail } from './ProductThumbnail';

interface POSViewProps {
  medications: Medication[];
  customers: Customer[];
  suppliers: Supplier[];
  customLabRules: CustomLabRule[];
  heldSales: HeldSale[];
  activeStaff: StaffMember;
  canEditInventory: boolean;
  settings: PharmacySettings;
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  selectedCustomerId: string | null;
  setSelectedCustomerId: React.Dispatch<React.SetStateAction<string | null>>;
  globalDiscount: number;
  setGlobalDiscount: React.Dispatch<React.SetStateAction<number>>;
  onHoldSale: () => void;
  onResumeSale: (heldId: string) => void;
  onDeleteHeldSale: (heldId: string) => void;
  onCompleteSale: (params: {
    paymentMethod: PaymentMethod;
    amountPaid: number;
    notes: string;
  }) => void;
  onQuickAddCustomer: (customer: Omit<Customer, 'id' | 'totalPurchases' | 'totalSpent'>) => Customer;
  onQuickSaveMedication: (med: Medication) => void;
}

export const POSView: React.FC<POSViewProps> = ({
  medications,
  customers,
  suppliers,
  customLabRules,
  heldSales,
  activeStaff,
  canEditInventory,
  settings,
  cart,
  setCart,
  selectedCustomerId,
  setSelectedCustomerId,
  globalDiscount,
  setGlobalDiscount,
  onHoldSale,
  onResumeSale,
  onDeleteHeldSale,
  onCompleteSale,
  onQuickAddCustomer,
  onQuickSaveMedication,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [mobileTab, setMobileTab] = useState<'catalog' | 'cart'>('catalog');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [amountPaidInput, setAmountPaidInput] = useState<string>('');
  const [saleNotes, setSaleNotes] = useState('');
  const [medicalModalMed, setMedicalModalMed] = useState<Medication | null>(null);
  const [showQuickCustomerModal, setShowQuickCustomerModal] = useState(false);
  const [showQuickProductModal, setShowQuickProductModal] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const quickPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const [newCusName, setNewCusName] = useState('');
  const [newCusDoc, setNewCusDoc] = useState('');
  const [newCusPhone, setNewCusPhone] = useState('');
  const [newCusAllergies, setNewCusAllergies] = useState('');

  // Estado para Alta Rápida de Producto (incluye preset Alimentarios) desde Caja
  const [qpName, setQpName] = useState('');
  const [qpCategory, setQpCategory] = useState('Alimentarios / Nutrición');
  const [qpLab, setQpLab] = useState('');
  const [qpLabManual, setQpLabManual] = useState(false);
  const [qpLabReason, setQpLabReason] = useState<string | null>(null);
  const [qpMode, setQpMode] = useState<ItemPresentationMode>('unidad');
  const [qpUnitsPerBox, setQpUnitsPerBox] = useState('20');
  const [qpUnitLabel, setQpUnitLabel] = useState('unidad');
  const [qpSalePrice, setQpSalePrice] = useState('');
  const [qpBoxSalePrice, setQpBoxSalePrice] = useState('');
  const [qpStock, setQpStock] = useState('10');
  const [qpExpiry1, setQpExpiry1] = useState(addDaysISO(365));
  const [qpExpiry2, setQpExpiry2] = useState('');
  const [qpExpiry3, setQpExpiry3] = useState('');
  const [qpImageUrl, setQpImageUrl] = useState('');
  const [qpBarcode, setQpBarcode] = useState('');
  const [qpAddToCart, setQpAddToCart] = useState(true);
  const [qpPhotoBusy, setQpPhotoBusy] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const labOptions = useMemo(
    () => getAllLaboratoryOptions(medications),
    [medications]
  );

  const categories = useMemo(() => {
    const cats = Array.from(new Set(medications.map((m) => m.category)));
    return ['Todas', ...cats.sort()];
  }, [medications]);

  const filteredMeds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medications.filter((m) => {
      const matchesCat = selectedCategory === 'Todas' || m.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        m.barcode.toLowerCase().includes(q)
      );
    });
  }, [medications, search, selectedCategory]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const totals = useMemo(() => {
    const subtotal = cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
    const discountAmount = subtotal * (globalDiscount / 100);
    const taxableBase = cart.reduce((acc, item) => {
      if (item.taxExempt) return acc;
      const lineTotal = item.unitPrice * item.quantity;
      return acc + lineTotal * (1 - globalDiscount / 100);
    }, 0);
    const taxAmount = taxableBase * (settings.taxRate / 100);
    const total = Math.max(0, subtotal - discountAmount + taxAmount);
    return {
      subtotal,
      discountAmount,
      taxAmount,
      total,
    };
  }, [cart, globalDiscount, settings.taxRate]);

  const parsedPaid =
    paymentMethod === 'efectivo'
      ? amountPaidInput === ''
        ? totals.total
        : Math.max(0, Number(amountPaidInput) || 0)
      : totals.total;

  const changeAmount =
    paymentMethod === 'efectivo' ? Math.max(0, parsedPaid - totals.total) : 0;

  const isInsufficientCash =
    paymentMethod === 'efectivo' &&
    amountPaidInput !== '' &&
    parsedPaid < totals.total - 0.001;

  const openQuickProductModal = (prefillName = '', preset: 'alimentario' | 'medicamento' = 'alimentario') => {
    const initialName = prefillName.trim();
    setQpName(initialName);
    setQpCategory(preset === 'alimentario' ? 'Alimentarios / Nutrición' : 'Analgésicos');
    setQpMode(preset === 'alimentario' ? 'unidad' : 'caja_y_unidad');
    setQpUnitsPerBox('20');
    setQpUnitLabel(preset === 'alimentario' ? 'unidad' : 'tableta');
    setQpSalePrice('');
    setQpBoxSalePrice('');
    setQpStock('10');
    setQpExpiry1(addDaysISO(365));
    setQpExpiry2('');
    setQpExpiry3('');
    setQpImageUrl('');
    setQpBarcode('');
    setQpLabManual(false);
    setQpAddToCart(true);

    if (initialName) {
      const det = detectLaboratory({
        name: initialName,
        genericName: '',
        barcode: '',
        existingMeds: medications,
        customRules: customLabRules,
      });
      setQpLab(det?.laboratory || '');
      setQpLabReason(det?.reason || null);
    } else {
      setQpLab('');
      setQpLabReason(null);
    }
    setShowQuickProductModal(true);
  };

  const handleQuickProductFieldAutoLab = (nextName: string, nextBarcode: string) => {
    if (qpLabManual) return;
    const det = detectLaboratory({
      name: nextName,
      genericName: '',
      barcode: nextBarcode,
      existingMeds: medications,
      customRules: customLabRules,
    });
    if (det) {
      setQpLab(det.laboratory);
      setQpLabReason(det.reason);
    }
  };

  const handleQuickProductPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setQpPhotoBusy(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 360, 0.78);
      setQpImageUrl(dataUrl);
    } finally {
      setQpPhotoBusy(false);
    }
  };

  const handleSaveQuickProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qpName.trim()) return;
    const saleUnit = Math.max(0, Number(qpSalePrice) || 0);
    if (saleUnit <= 0 && qpMode === 'unidad') return;

    const isBox = qpMode === 'caja_y_unidad';
    const perBox = isBox ? Math.max(2, Number(qpUnitsPerBox) || 2) : 1;
    const boxSale = isBox
      ? Math.max(0, Number(qpBoxSalePrice) || saleUnit * perBox)
      : saleUnit;
    const effectiveUnitSale = saleUnit > 0 ? saleUnit : Number((boxSale / perBox).toFixed(2));
    const initialStock = Math.max(1, Math.floor(Number(qpStock) || 1));
    const finalLab = qpLab.trim() || 'Genérico / Sin especificar';
    const newMed: Medication = {
      id: generateId('med'),
      code: `${qpCategory.startsWith('Alim') ? 'ALI' : 'MED'}-${String(Math.floor(100 + Math.random() * 900))}`,
      barcode:
        qpBarcode.trim() ||
        `777${String(Math.floor(1000000000 + Math.random() * 8999999999))}`,
      name: qpName.trim(),
      genericName: qpCategory,
      concentration: '',
      dosageForm: isBox ? `Caja x ${perBox} ${qpUnitLabel}(s)` : qpUnitLabel,
      category: qpCategory.trim() || 'Alimentarios / Nutrición',
      laboratory: finalLab,
      requiresPrescription: false,
      controlled: false,
      presentationMode: qpMode,
      unitsPerBox: perBox,
      unitLabel: qpUnitLabel.trim() || 'unidad',
      boxLabel: 'caja',
      indications: '',
      usualDosage: '',
      contraindications: '',
      interactions: '',
      storageCondition: 'Conservar en lugar fresco y seco.',
      batchNumber: `LOT-${new Date().getFullYear().toString().slice(-2)}R01`,
      expiryLabel1: 'Lote 1',
      expiryDate: qpExpiry1 || addDaysISO(365),
      expiryLabel2: 'Lote 2',
      expiryDate2: qpExpiry2 || '',
      batchNumber2: '',
      expiryLabel3: 'Lote 3',
      expiryDate3: qpExpiry3 || '',
      batchNumber3: '',
      manufactureDate: getTodayISO(),
      lastRestockDate: getTodayISO(),
      stock: initialStock,
      minStock: Math.max(2, Math.floor(initialStock / 3)),
      costPrice: Number((effectiveUnitSale * 0.7).toFixed(2)),
      salePrice: effectiveUnitSale,
      boxCostPrice: Number((boxSale * 0.7).toFixed(2)),
      boxSalePrice: boxSale,
      taxExempt: false,
      location: 'Mostrador / Caja',
      supplierId: '',
      imageUrl: qpImageUrl,
    };

    onQuickSaveMedication(newMed);
    if (qpAddToCart) {
      addToCart(newMed, 'unit');
    }
    setShowQuickProductModal(false);
    setSearch('');
  };

  /**
   * Validación estricta de stock compartido entre Cajas y Unidades:
   * Bloquea la venta solo si TODAS las fechas de vencimiento configuradas están vencidas.
   */
  const addToCart = (med: Medication, sellBy: SellUnitType) => {
    if (med.stock <= 0 || isAllExpiriesExpired(med)) return;

    const isBox = sellBy === 'box' && med.presentationMode === 'caja_y_unidad' && med.unitsPerBox > 1;
    const unitsNeeded = isBox ? med.unitsPerBox : 1;

    setCart((prev) => {
      const committedUnits = getCartCommittedBaseUnits(prev, med.id);
      const remainingUnits = med.stock - committedUnits;
      if (remainingUnits < unitsNeeded) {
        return prev;
      }

      const existing = prev.find(
        (i) => i.medicationId === med.id && i.sellBy === (isBox ? 'box' : 'unit')
      );
      if (existing) {
        return prev.map((i) =>
          i.medicationId === med.id && i.sellBy === (isBox ? 'box' : 'unit')
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }

      return [
        ...prev,
        {
          medicationId: med.id,
          code: med.code,
          name: med.name,
          genericName: med.genericName,
          concentration: med.concentration,
          dosageForm: med.dosageForm,
          requiresPrescription: med.requiresPrescription,
          sellBy: isBox ? 'box' : 'unit',
          unitsPerPack: unitsNeeded,
          sellLabel: isBox
            ? `Caja x${med.unitsPerBox}`
            : `Unidad (${med.unitLabel})`,
          unitPrice: isBox ? med.boxSalePrice : med.salePrice,
          costPrice: isBox ? med.boxCostPrice : med.costPrice,
          quantity: 1,
          discountPercent: 0,
          taxExempt: med.taxExempt,
          batchNumber: med.batchNumber,
          expiryDate: med.expiryDate,
        },
      ];
    });
  };

  const setExactQty = (medId: string, sellBy: SellUnitType, rawValue: string) => {
    const med = medications.find((m) => m.id === medId);
    if (!med) return;
    const desired = Math.floor(Number(rawValue));
    if (!Number.isFinite(desired) || desired <= 0) return;

    setCart((prev) => {
      const target = prev.find((i) => i.medicationId === medId && i.sellBy === sellBy);
      if (!target) return prev;
      const otherCommitted = prev
        .filter((i) => i.medicationId === medId && i.sellBy !== sellBy)
        .reduce((acc, i) => acc + i.quantity * i.unitsPerPack, 0);
      const maxQty = Math.floor(Math.max(0, med.stock - otherCommitted) / target.unitsPerPack);
      const clamped = Math.max(1, Math.min(desired, maxQty));
      return prev.map((item) =>
        item.medicationId === medId && item.sellBy === sellBy
          ? { ...item, quantity: clamped }
          : item
      );
    });
  };

  const updateQty = (medId: string, sellBy: SellUnitType, delta: number) => {
    const med = medications.find((m) => m.id === medId);
    if (!med) return;

    setCart((prev) => {
      if (delta > 0) {
        const target = prev.find((i) => i.medicationId === medId && i.sellBy === sellBy);
        if (!target) return prev;
        const committed = getCartCommittedBaseUnits(prev, medId);
        const remaining = med.stock - committed;
        if (remaining < target.unitsPerPack) {
          return prev;
        }
      }

      return prev
        .map((item) => {
          if (item.medicationId !== medId || item.sellBy !== sellBy) return item;
          return { ...item, quantity: item.quantity + delta };
        })
        .filter((item) => item.quantity > 0);
    });
  };

  const removeFromCart = (medId: string, sellBy: SellUnitType) => {
    setCart((prev) =>
      prev.filter((i) => !(i.medicationId === medId && i.sellBy === sellBy))
    );
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      const q = search.trim().toLowerCase();
      const exact = medications.find(
        (m) => m.barcode.toLowerCase() === q || m.code.toLowerCase() === q
      );
      if (exact) {
        addToCart(exact, 'unit');
        setSearch('');
      } else if (filteredMeds.length === 1) {
        addToCart(filteredMeds[0], 'unit');
        setSearch('');
      }
    }
  };

  const handleCheckout = () => {
    if (cart.length === 0 || isInsufficientCash) return;
    onCompleteSale({
      paymentMethod,
      amountPaid: parsedPaid,
      notes: saleNotes,
    });
    setAmountPaidInput('');
    setSaleNotes('');
  };

  const handleSaveQuickCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCusName.trim()) return;
    const created = onQuickAddCustomer({
      name: newCusName.trim(),
      documentId: newCusDoc.trim() || 'S/D',
      phone: newCusPhone.trim() || '—',
      email: '',
      allergies: newCusAllergies.trim() || 'Ninguna conocida',
    });
    setSelectedCustomerId(created.id);
    setShowQuickCustomerModal(false);
    setNewCusName('');
    setNewCusDoc('');
    setNewCusPhone('');
    setNewCusAllergies('');
  };

  const hasPrescriptionItems = cart.some((i) => i.requiresPrescription);

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Barra de Ventas en Espera (Continuar Venta en 1 clic) */}
      {heldSales.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-300">
            <PauseCircle className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0" />
            <span>Ventas en espera ({heldSales.length}):</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {heldSales.map((held) => (
              <div
                key={held.id}
                className="flex items-center overflow-hidden rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 text-xs"
              >
                <button
                  type="button"
                  onClick={() => onResumeSale(held.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap transition-colors hover:bg-amber-50 dark:hover:bg-slate-800"
                >
                  <PlayCircle className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  <span>Continuar: {held.customerName}</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    ({held.items.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteHeldSale(held.id)}
                  className="border-l border-amber-200 dark:border-slate-700 px-2 py-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                  aria-label="Descartar venta en espera"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Selector móvil Catálogo vs Carrito/Cobro */}
      <div className="grid grid-cols-2 gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('catalog')}
          className={`rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
            mobileTab === 'catalog'
              ? 'border-teal-700 bg-teal-700 text-white'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
          }`}
        >
          Medicamentos ({filteredMeds.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('cart')}
          className={`rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
            mobileTab === 'cart'
              ? 'border-teal-700 bg-teal-700 text-white'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
          }`}
        >
          Cobrar ({cart.reduce((a, b) => a + b.quantity, 0)}) · {formatMoney(totals.total)}
        </button>
      </div>

      {/* Workspace Principal 2 Columnas */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Catálogo de Medicamentos */}
        <div
          className={`${
            mobileTab === 'catalog' ? 'flex' : 'hidden'
          } lg:flex min-h-0 flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 lg:col-span-7 xl:col-span-8`}
        >
          <div className="border-b border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Buscar producto, código o escanear barras (F2)..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2.5 pl-10 pr-10 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    aria-label="Limpiar búsqueda"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {canEditInventory && (
                <button
                  type="button"
                  onClick={() => openQuickProductModal(search, 'alimentario')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
                  title="Registrar rápido un producto alimentario o medicamento sin salir de Caja"
                >
                  <PackagePlus className="h-4 w-4" />
                  + Producto Rápido
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    selectedCategory === cat
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {filteredMeds.length === 0 ? (
              <div className="flex h-60 flex-col items-center justify-center text-center space-y-2.5">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No se encontraron productos con "{search}"
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Intenta buscar por principio activo, código o regístralo al instante.
                </p>
                {canEditInventory && (
                  <button
                    type="button"
                    onClick={() => openQuickProductModal(search, 'alimentario')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Plus className="h-4 w-4" />
                    Crear "{search || 'producto nuevo'}" ahora
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {filteredMeds.map((med) => {
                  const stockInfo = getStockStatus(med);
                  const allExps = getAllExpiryEntries(med);
                  const expiryInfo = getMostUrgentExpiry(med);
                  const allExpired = isAllExpiriesExpired(med);
                  const committedUnits = getCartCommittedBaseUnits(cart, med.id);
                  const remainingUnits = Math.max(0, med.stock - committedUnits);
                  const blocked = med.stock <= 0 || allExpired;
                  const isBoxAndUnit =
                    med.presentationMode === 'caja_y_unidad' && med.unitsPerBox > 1;
                  const canAddBox = !blocked && remainingUnits >= med.unitsPerBox;
                  const canAddUnit = !blocked && remainingUnits >= 1;

                  return (
                    <div
                      key={med.id}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 transition-colors ${
                        blocked
                          ? 'border-red-200 dark:border-red-900/60 bg-red-50/30 dark:bg-red-950/20 opacity-85'
                          : committedUnits > 0
                          ? 'border-teal-600 dark:border-teal-500 bg-teal-50/20 dark:bg-teal-950/25'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-start gap-2.5">
                          <ProductThumbnail
                            src={med.imageUrl}
                            alt={med.name}
                            size="md"
                            isBox={isBoxAndUnit}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  <span className="font-mono font-medium text-slate-600 dark:text-slate-300">
                                    {med.code}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate font-medium text-teal-700 dark:text-teal-400">
                                    {isBoxAndUnit ? `Caja x${med.unitsPerBox}` : med.unitLabel}
                                  </span>
                                </div>
                                <h3 className="mt-0.5 text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100 line-clamp-2">
                                  {med.name}
                                </h3>
                              </div>

                              <button
                                type="button"
                                onClick={() => setMedicalModalMed(med)}
                                className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 dark:text-slate-400 transition-colors hover:border-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 hover:text-teal-700 dark:hover:text-teal-400 shrink-0"
                                title="Ver apartado médico, dosis y fechas"
                                aria-label={`Ver ficha médica de ${med.name}`}
                              >
                                <Stethoscope className="h-4 w-4" />
                              </button>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                              {med.genericName} · {med.laboratory}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2.5 space-y-0.5 text-[11px]">
                          <div
                            className={`font-medium tabular-nums ${
                              stockInfo.status === 'agotado' || remainingUnits === 0
                                ? 'text-red-700 dark:text-red-400'
                                : stockInfo.status === 'bajo'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            Stock: {formatStockDisplay(med)}
                            {committedUnits > 0 && (
                              <span className="ml-1 font-mono text-slate-500 dark:text-slate-400">
                                · Disp: {remainingUnits} u.
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 text-slate-500 dark:text-slate-400">
                            <span
                              className={`tabular-nums ${
                                expiryInfo.status === 'vencido'
                                  ? 'font-semibold text-red-700 dark:text-red-400'
                                  : expiryInfo.status === 'critico' ||
                                    expiryInfo.status === 'proximo'
                                  ? 'font-medium text-amber-700 dark:text-amber-400'
                                  : ''
                              }`}
                            >
                              Vence: {formatDate(expiryInfo.date)}
                              {allExps.length > 1 ? ` (+${allExps.length - 1} lote${allExps.length > 2 ? 's' : ''})` : ''}
                            </span>
                            {(med.requiresPrescription || med.controlled) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-amber-700 dark:text-amber-400">
                                  {med.controlled ? 'Controlado' : 'Con receta'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Botones de venta rápida por Caja y/o Unidad */}
                      <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                        {allExpired ? (
                          <div className="rounded-lg bg-red-100 dark:bg-red-950/60 py-1.5 text-center text-xs font-semibold text-red-700 dark:text-red-300">
                            Lotes vencidos · Bloqueado
                          </div>
                        ) : med.stock <= 0 ? (
                          <div className="rounded-lg bg-slate-100 dark:bg-slate-800 py-1.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Sin stock disponible
                          </div>
                        ) : isBoxAndUnit ? (
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={!canAddBox}
                              onClick={() => addToCart(med, 'box')}
                              className="flex flex-col items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 px-2 py-1.5 text-white transition-colors hover:bg-teal-700 dark:hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-200 dark:disabled:bg-slate-800/50 disabled:text-slate-400 dark:disabled:text-slate-600"
                            >
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                                <Package className="h-3 w-3" />
                                + Caja x{med.unitsPerBox}
                              </span>
                              <span className="font-mono text-xs font-bold tabular-nums">
                                {formatMoney(med.boxSalePrice)}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={!canAddUnit}
                              onClick={() => addToCart(med, 'unit')}
                              className="flex flex-col items-center justify-center rounded-lg bg-teal-700 px-2 py-1.5 text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-200 dark:disabled:bg-slate-800/50 disabled:text-slate-400 dark:disabled:text-slate-600"
                            >
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                                <Plus className="h-3 w-3" />
                                + Unidad
                              </span>
                              <span className="font-mono text-xs font-bold tabular-nums">
                                {formatMoney(med.salePrice)}
                              </span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                              {formatMoney(med.salePrice)}
                            </div>
                            <button
                              type="button"
                              disabled={!canAddUnit}
                              onClick={() => addToCart(med, 'unit')}
                              className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              {canAddUnit ? `Agregar ${med.unitLabel}` : 'Límite en carrito'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Columna Derecha: Carrito y Cobro */}
        <div
          className={`${
            mobileTab === 'cart' ? 'flex' : 'hidden'
          } lg:flex min-h-0 flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 lg:col-span-5 xl:col-span-4`}
        >
          <div className="border-b border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Cliente
              </span>
              <button
                type="button"
                onClick={() => setShowQuickCustomerModal(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Nuevo cliente
              </button>
            </div>
            <select
              value={selectedCustomerId || ''}
              onChange={(e) => setSelectedCustomerId(e.target.value || null)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
            >
              <option value="">Público General (Sin registro)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · CI/NIT: {c.documentId}
                </option>
              ))}
            </select>

            {selectedCustomer &&
              selectedCustomer.allergies &&
              selectedCustomer.allergies.toLowerCase() !== 'ninguna conocida' && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-800 dark:text-red-300">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
                  <div>
                    <span className="font-semibold">Alergia registrada:</span>{' '}
                    {selectedCustomer.allergies}
                  </div>
                </div>
              )}

            {hasPrescriptionItems && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-xs text-amber-900 dark:text-amber-300">
                <Stethoscope className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                <span>Incluye medicamentos que requieren receta médica.</span>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3">
            {cart.length === 0 ? (
              <div className="flex h-44 flex-col items-center justify-center text-center">
                <ShoppingBag className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                  Carrito de venta vacío
                </p>
                <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                  Elige "+ Caja" o "+ Unidad" en cualquier medicamento.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {cart.map((item) => {
                  const med = medications.find((m) => m.id === item.medicationId);
                  const committed = med ? getCartCommittedBaseUnits(cart, med.id) : 0;
                  const remaining = med ? med.stock - committed : 0;
                  const canIncrement = remaining >= item.unitsPerPack;

                  return (
                    <div
                      key={`${item.medicationId}-${item.sellBy}`}
                      className="py-2.5 flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <ProductThumbnail
                          src={med?.imageUrl}
                          alt={item.name}
                          size="xs"
                          isBox={item.sellBy === 'box'}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            {item.sellLabel}
                            {item.sellBy === 'box' && item.unitsPerPack > 1
                              ? ` (${item.quantity * item.unitsPerPack} u.)`
                              : ''}{' '}
                            · {formatMoney(item.unitPrice)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateQty(item.medicationId, item.sellBy, -1)}
                          className="rounded-md border border-slate-200 dark:border-slate-700 p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          aria-label="Disminuir cantidad"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) =>
                            setExactQty(item.medicationId, item.sellBy, e.target.value)
                          }
                          aria-label={`Cantidad de ${item.name}`}
                          className="w-11 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-0.5 text-center font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={!canIncrement}
                          onClick={() => updateQty(item.medicationId, item.sellBy, 1)}
                          className="rounded-md border border-slate-200 dark:border-slate-700 p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed"
                          aria-label="Aumentar cantidad"
                          title={canIncrement ? 'Agregar 1 más' : 'Stock máximo alcanzado'}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="w-20 text-right shrink-0">
                        <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatMoney(item.unitPrice * item.quantity)}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.medicationId, item.sellBy)}
                          className="mt-0.5 inline-flex items-center text-[11px] text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3 w-3 mr-0.5" />
                          Quitar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cobro Rápido en Bolivianos */}
          <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Descuento (%)
              </span>
              <div className="flex items-center gap-1">
                {[0, 5, 10, 15].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setGlobalDiscount(pct)}
                    className={`rounded-md px-2 py-1 text-xs font-mono font-medium transition-colors ${
                      globalDiscount === pct
                        ? 'bg-slate-900 dark:bg-teal-700 text-white'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setPaymentMethod('efectivo')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  paymentMethod === 'efectivo'
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Banknote className="h-3.5 w-3.5" />
                Efectivo
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('tarjeta')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  paymentMethod === 'tarjeta'
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <CreditCard className="h-3.5 w-3.5" />
                Tarjeta
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('transferencia')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  paymentMethod === 'transferencia'
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                QR / Transf.
              </button>
            </div>

            {paymentMethod === 'efectivo' && cart.length > 0 && (
              <div className="space-y-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <label
                    htmlFor="cash-paid"
                    className="text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Recibido (Bs):
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    {[10, 20, 50, 100, 200].map((bill) => (
                      <button
                        key={bill}
                        type="button"
                        onClick={() => setAmountPaidInput(String(bill))}
                        className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        {bill}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setAmountPaidInput(totals.total.toFixed(2))}
                      className="rounded border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 px-1.5 py-0.5 text-[11px] font-medium text-teal-800 dark:text-teal-300"
                    >
                      Exacto
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <input
                    id="cash-paid"
                    type="number"
                    min="0"
                    step="0.01"
                    value={amountPaidInput}
                    onChange={(e) => setAmountPaidInput(e.target.value)}
                    placeholder={totals.total.toFixed(2)}
                    className="w-32 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                  />
                  <div className="text-right">
                    <span className="text-xs text-slate-500 dark:text-slate-400 mr-1.5">
                      Cambio:
                    </span>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        isInsufficientCash
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {isInsufficientCash ? 'Falta efectivo' : formatMoney(changeAmount)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1 text-xs tabular-nums">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Subtotal</span>
                <span className="font-mono">{formatMoney(totals.subtotal)}</span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Descuento ({globalDiscount}%)</span>
                  <span className="font-mono">-{formatMoney(totals.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>IVA ({settings.taxRate}%)</span>
                <span className="font-mono">{formatMoney(totals.taxAmount)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-slate-200 dark:border-slate-700 pt-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Total a cobrar
                </span>
                <span className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {formatMoney(totals.total)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 pt-1">
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={onHoldSale}
                className="col-span-5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <PauseCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                En espera
              </button>
              <button
                type="button"
                disabled={cart.length === 0 || isInsufficientCash}
                onClick={handleCheckout}
                className="col-span-7 inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
              >
                <Printer className="h-4 w-4" />
                Cobrar y Ticket
              </button>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
              Operador:{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {activeStaff.name}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Ficha Médica desde POS */}
      <MedicalDetailModal
        medication={medicalModalMed}
        onClose={() => setMedicalModalMed(null)}
        onAddToCart={addToCart}
        remainingUnits={
          medicalModalMed
            ? Math.max(
                0,
                medicalModalMed.stock -
                  getCartCommittedBaseUnits(cart, medicalModalMed.id)
              )
            : undefined
        }
      />

      {/* Modal Alta Rápida de Cliente */}
      {showQuickCustomerModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveQuickCustomer}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Registro Rápido de Cliente
              </h3>
              <button
                type="button"
                onClick={() => setShowQuickCustomerModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={newCusName}
                  onChange={(e) => setNewCusName(e.target.value)}
                  placeholder="Ej. Juan Carlos Quispe"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    CI / NIT
                  </label>
                  <input
                    type="text"
                    value={newCusDoc}
                    onChange={(e) => setNewCusDoc(e.target.value)}
                    placeholder="4819204"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Celular
                  </label>
                  <input
                    type="text"
                    value={newCusPhone}
                    onChange={(e) => setNewCusPhone(e.target.value)}
                    placeholder="71500000"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Alergias médicas conocidas
                </label>
                <input
                  type="text"
                  value={newCusAllergies}
                  onChange={(e) => setNewCusAllergies(e.target.value)}
                  placeholder="Ej. Penicilina, Sulfas (opcional)"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3">
              <button
                type="button"
                onClick={() => setShowQuickCustomerModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Guardar y Seleccionar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Alta Rápida de Producto (Alimentario / Medicamento) desde Caja */}
      {showQuickProductModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveQuickProduct}
            className="flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Alta Rápida de Producto en Caja
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Agrega productos alimentarios o medicamentos en segundos y pásalos directo a la venta.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickProductModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Presets rápidos */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setQpCategory('Alimentarios / Nutrición');
                    setQpMode('unidad');
                    setQpUnitLabel('unidad');
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    qpCategory === 'Alimentarios / Nutrición'
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Alimentario / Nutrición
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQpCategory('Analgésicos');
                    setQpMode('caja_y_unidad');
                    setQpUnitLabel('tableta');
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    qpCategory !== 'Alimentarios / Nutrición'
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Medicamento / Caja y u.
                </button>
              </div>

              {/* Foto + Nombre */}
              <div className="flex items-start gap-3">
                <input
                  ref={quickPhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleQuickProductPhoto}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => quickPhotoInputRef.current?.click()}
                  className="flex flex-col items-center gap-1 shrink-0"
                  title="Subir foto del producto"
                >
                  <ProductThumbnail
                    src={qpImageUrl}
                    alt={qpName || 'Foto'}
                    size="md"
                    isBox={qpMode === 'caja_y_unidad'}
                  />
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-teal-700 dark:text-teal-400">
                    <Upload className="h-3 w-3" />
                    {qpPhotoBusy ? '...' : 'Foto'}
                  </span>
                </button>

                <div className="flex-1 space-y-2 min-w-0">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Nombre del producto *
                    </label>
                    <input
                      type="text"
                      required
                      value={qpName}
                      onChange={(e) => {
                        setQpName(e.target.value);
                        handleQuickProductFieldAutoLab(e.target.value, qpBarcode);
                      }}
                      placeholder="Ej. Ensure Advance 850g, Leche NAN, Paracetamol..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Categoría
                      </label>
                      <input
                        type="text"
                        list="qp-categories"
                        value={qpCategory}
                        onChange={(e) => setQpCategory(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                      />
                      <datalist id="qp-categories">
                        {COMMON_CATEGORIES.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Laboratorio (Auto)
                      </label>
                      <input
                        type="text"
                        list="qp-labs"
                        value={qpLab}
                        onChange={(e) => {
                          setQpLabManual(e.target.value.trim().length > 0);
                          setQpLabReason(null);
                          setQpLab(e.target.value);
                        }}
                        placeholder="Automático..."
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                      />
                      <datalist id="qp-labs">
                        {labOptions.map((l) => (
                          <option key={l} value={l} />
                        ))}
                      </datalist>
                      {qpLabReason && !qpLabManual && (
                        <div className="mt-0.5 flex items-center gap-0.5 text-[10px] text-teal-700 dark:text-teal-400">
                          <Sparkles className="h-2.5 w-2.5" />
                          <span className="truncate">{qpLabReason}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Código, Precio y Stock */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Precio venta u. (Bs) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={qpSalePrice}
                    onChange={(e) => setQpSalePrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Stock inicial (u.) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={qpStock}
                    onChange={(e) => setQpStock(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Cód. barras (opc.)
                  </label>
                  <input
                    type="text"
                    value={qpBarcode}
                    onChange={(e) => {
                      setQpBarcode(e.target.value);
                      handleQuickProductFieldAutoLab(qpName, e.target.value);
                    }}
                    placeholder="Escanear..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              {qpMode === 'caja_y_unidad' && (
                <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Unid./Caja
                    </label>
                    <input
                      type="number"
                      min="2"
                      value={qpUnitsPerBox}
                      onChange={(e) => setQpUnitsPerBox(e.target.value)}
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Etiqueta u.
                    </label>
                    <input
                      type="text"
                      value={qpUnitLabel}
                      onChange={(e) => setQpUnitLabel(e.target.value)}
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Precio Caja (Bs)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={qpBoxSalePrice}
                      onChange={(e) => setQpBoxSalePrice(e.target.value)}
                      placeholder="Auto"
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>
              )}

              {/* Hasta 3 Fechas de Vencimiento */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    Vencimiento 1 *
                  </label>
                  <input
                    type="date"
                    required
                    value={qpExpiry1}
                    onChange={(e) => setQpExpiry1(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Vencimiento 2 (opc.)
                  </label>
                  <input
                    type="date"
                    value={qpExpiry2}
                    onChange={(e) => setQpExpiry2(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Vencimiento 3 (opc.)
                  </label>
                  <input
                    type="date"
                    value={qpExpiry3}
                    onChange={(e) => setQpExpiry3(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={qpAddToCart}
                  onChange={(e) => setQpAddToCart(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                Agregar 1 unidad al carrito inmediatamente al guardar
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-5 py-3">
              <button
                type="button"
                onClick={() => setShowQuickProductModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <Plus className="h-4 w-4" />
                {qpAddToCart ? 'Guardar y Vender' : 'Guardar Producto'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
