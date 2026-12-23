import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Minus,
  Stethoscope,
  Edit3,
  PackagePlus,
  X,
  Calendar,
  Upload,
  Trash2,
  Sparkles,
  Calculator,
  Package,
  Image as ImageIcon,
  Camera,
  Printer,
  FlaskConical,
} from 'lucide-react';
import { CustomLabRule, Medication, Supplier } from '../types/pharmacy';
import {
  formatBoxEquivalent,
  formatDate,
  formatMoney,
  formatStockDisplay,
  getAllExpiryEntries,
  getMostUrgentExpiry,
  getStockStatus,
  getTodayISO,
  addDaysISO,
  generateId,
} from '../utils/formatters';
import {
  COMMON_CATEGORIES,
  compressImageToDataUrl,
  detectLaboratory,
  findMatchingSupplierId,
  getAllLaboratoryOptions,
} from '../utils/laboratories';
import { MedicalDetailModal } from './MedicalDetailModal';
import { ProductThumbnail } from './ProductThumbnail';

interface InventoryViewProps {
  medications: Medication[];
  suppliers: Supplier[];
  customLabRules: CustomLabRule[];
  canEdit: boolean;
  canPurchase: boolean;
  onSaveMedication: (med: Medication) => void;
  onSaveLabRule: (rule: CustomLabRule) => void;
  onDeleteLabRule: (ruleId: string) => void;
  onQuickAdjustStock: (medId: string, delta: number) => void;
  onRestockShortcut: (medId: string) => void;
  onOpenAlertsReport: (line?: string) => void;
  initialFilter?: InventoryFilter;
}

export type InventoryFilter = 'all' | 'low' | 'out' | 'expiring' | 'rx';

const EMPTY_FORM = (): Omit<Medication, 'id'> => ({
  code: `MED-${String(Math.floor(100 + Math.random() * 900))}`,
  barcode: `777${String(Math.floor(1000000000 + Math.random() * 8999999999))}`,
  name: '',
  genericName: '',
  concentration: '',
  dosageForm: 'Caja x 20 tabletas',
  category: 'Analgésicos',
  laboratory: '',
  requiresPrescription: false,
  controlled: false,
  presentationMode: 'caja_y_unidad',
  unitsPerBox: 20,
  unitLabel: 'tableta',
  boxLabel: 'caja',
  indications: '',
  usualDosage: '',
  contraindications: '',
  interactions: '',
  storageCondition: 'Conservar en lugar fresco y seco a menos de 25 °C.',
  batchNumber: `LOT-${new Date().getFullYear().toString().slice(-2)}A01`,
  expiryLabel1: 'Lote 1',
  expiryDate2: '',
  batchNumber2: '',
  expiryLabel2: 'Lote 2',
  expiryDate3: '',
  batchNumber3: '',
  expiryLabel3: 'Lote 3',
  manufactureDate: getTodayISO(),
  expiryDate: addDaysISO(365),
  lastRestockDate: getTodayISO(),
  stock: 20,
  minStock: 10,
  costPrice: 1,
  salePrice: 2,
  boxCostPrice: 18,
  boxSalePrice: 35,
  taxExempt: false,
  location: 'Estante A-1',
  supplierId: '',
  imageUrl: '',
});

export const InventoryView: React.FC<InventoryViewProps> = ({
  medications,
  suppliers,
  customLabRules,
  canEdit,
  canPurchase,
  onSaveMedication,
  onSaveLabRule,
  onDeleteLabRule,
  onQuickAdjustStock,
  onRestockShortcut,
  onOpenAlertsReport,
  initialFilter = 'all',
}) => {
  const [activeTab, setActiveTab] = useState<'products' | 'labs'>('products');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<InventoryFilter>(initialFilter);
  const [labFilter, setLabFilter] = useState<string>('ALL');
  const [medicalMed, setMedicalMed] = useState<Medication | null>(null);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [formData, setFormData] = useState<Omit<Medication, 'id'>>(EMPTY_FORM());
  const [labManuallyEdited, setLabManuallyEdited] = useState(false);
  const [autoLabReason, setAutoLabReason] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [boxesToAdd, setBoxesToAdd] = useState<string>('1');
  const [quickPhotoTargetId, setQuickPhotoTargetId] = useState<string | null>(null);
  const [newRuleKeyword, setNewRuleKeyword] = useState('');
  const [newRuleLab, setNewRuleLab] = useState('');
  const [newRuleMatchType, setNewRuleMatchType] = useState<'nombre' | 'codigo'>('nombre');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const quickRowFileInputRef = useRef<HTMLInputElement | null>(null);

  const inventoryLabs = useMemo(() => {
    const labs = Array.from(
      new Set(
        medications
          .map((m) => (m.laboratory || '').trim())
          .filter((l) => l.length > 0)
      )
    );
    return labs.sort((a, b) => a.localeCompare(b, 'es'));
  }, [medications]);

  const labOptions = useMemo(
    () => getAllLaboratoryOptions(medications),
    [medications]
  );

  const labSummary = useMemo(() => {
    const map = new Map<
      string,
      { name: string; total: number; lowOrOut: number; expiringOrExpired: number; value: number }
    >();
    for (const m of medications) {
      const lab = (m.laboratory || 'Sin laboratorio').trim();
      const entry = map.get(lab) || {
        name: lab,
        total: 0,
        lowOrOut: 0,
        expiringOrExpired: 0,
        value: 0,
      };
      const s = getStockStatus(m);
      const urgent = getMostUrgentExpiry(m);
      entry.total += 1;
      if (s.status === 'agotado' || s.status === 'bajo') entry.lowOrOut += 1;
      if (urgent.status !== 'vigente') entry.expiringOrExpired += 1;
      entry.value += m.stock * m.costPrice;
      map.set(lab, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [medications]);

  const stats = useMemo(() => {
    let low = 0;
    let out = 0;
    let expiring = 0;
    let expired = 0;
    let totalValue = 0;

    for (const m of medications) {
      const s = getStockStatus(m);
      const e = getMostUrgentExpiry(m);
      if (s.status === 'agotado') out++;
      else if (s.status === 'bajo') low++;

      if (e.status === 'vencido') expired++;
      else if (e.status === 'critico' || e.status === 'proximo') expiring++;

      totalValue += m.stock * m.costPrice;
    }
    return { total: medications.length, low, out, expiring, expired, totalValue };
  }, [medications]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medications.filter((m) => {
      const s = getStockStatus(m);
      const e = getMostUrgentExpiry(m);

      if (filter === 'low' && s.status !== 'bajo') return false;
      if (filter === 'out' && s.status !== 'agotado') return false;
      if (filter === 'expiring' && e.status === 'vigente') return false;
      if (filter === 'rx' && !m.requiresPrescription && !m.controlled) return false;
      if (labFilter !== 'ALL' && (m.laboratory || '').trim() !== labFilter) return false;

      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        m.barcode.toLowerCase().includes(q) ||
        m.batchNumber.toLowerCase().includes(q) ||
        (m.batchNumber2 || '').toLowerCase().includes(q) ||
        (m.batchNumber3 || '').toLowerCase().includes(q) ||
        m.laboratory.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [medications, search, filter, labFilter]);

  const runAutoLabDetection = (
    draft: Omit<Medication, 'id'>,
    force = false
  ): Omit<Medication, 'id'> => {
    if (!force && labManuallyEdited) return draft;
    const supplierName = suppliers.find((s) => s.id === draft.supplierId)?.name || '';
    const detection = detectLaboratory({
      name: draft.name,
      genericName: draft.genericName,
      barcode: draft.barcode,
      supplierName,
      existingMeds: medications,
      excludeMedId: editingMed?.id,
      customRules: customLabRules,
    });
    if (detection) {
      setAutoLabReason(detection.reason);
      const nextDraft = { ...draft, laboratory: detection.laboratory };
      if (!nextDraft.supplierId) {
        const matchedSup = findMatchingSupplierId(detection.laboratory, suppliers);
        if (matchedSup) {
          nextDraft.supplierId = matchedSup;
        }
      }
      return nextDraft;
    }
    if (force) {
      setAutoLabReason(null);
    }
    return draft;
  };

  const updateFormWithAutoLab = (patch: Partial<Omit<Medication, 'id'>>) => {
    setFormData((prev) => {
      const merged = { ...prev, ...patch };
      return runAutoLabDetection(merged, false);
    });
  };

  const openCreateModal = () => {
    setEditingMed(null);
    setFormData(EMPTY_FORM());
    setLabManuallyEdited(false);
    setAutoLabReason(null);
    setPhotoError(null);
    setBoxesToAdd('1');
    setShowFormModal(true);
  };

  const openEditModal = (med: Medication) => {
    setEditingMed(med);
    const { id: _id, ...rest } = med;
    setFormData({
      ...EMPTY_FORM(),
      ...rest,
      code: rest.code ?? '',
      barcode: rest.barcode ?? '',
      name: rest.name ?? '',
      genericName: rest.genericName ?? '',
      concentration: rest.concentration ?? '',
      dosageForm: rest.dosageForm ?? '',
      category: rest.category ?? '',
      laboratory: rest.laboratory ?? '',
      unitLabel: rest.unitLabel ?? 'unidad',
      boxLabel: rest.boxLabel ?? 'caja',
      indications: rest.indications ?? '',
      usualDosage: rest.usualDosage ?? '',
      contraindications: rest.contraindications ?? '',
      interactions: rest.interactions ?? '',
      storageCondition: rest.storageCondition ?? '',
      batchNumber: rest.batchNumber ?? '',
      expiryLabel1: rest.expiryLabel1 ?? 'Lote 1',
      expiryDate2: rest.expiryDate2 ?? '',
      batchNumber2: rest.batchNumber2 ?? '',
      expiryLabel2: rest.expiryLabel2 ?? 'Lote 2',
      expiryDate3: rest.expiryDate3 ?? '',
      batchNumber3: rest.batchNumber3 ?? '',
      expiryLabel3: rest.expiryLabel3 ?? 'Lote 3',
      manufactureDate: rest.manufactureDate ?? getTodayISO(),
      expiryDate: rest.expiryDate ?? addDaysISO(365),
      lastRestockDate: rest.lastRestockDate ?? getTodayISO(),
      location: rest.location ?? '',
      supplierId: rest.supplierId ?? '',
      imageUrl: rest.imageUrl ?? '',
    });
    setLabManuallyEdited(Boolean(rest.laboratory?.trim()));
    setAutoLabReason(null);
    setPhotoError(null);
    setBoxesToAdd('1');
    setShowFormModal(true);
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 360, 0.78);
      setFormData((prev) => ({ ...prev, imageUrl: dataUrl }));
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'No se pudo cargar la imagen.'
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const triggerQuickRowPhoto = (medId: string) => {
    if (!canEdit) return;
    setQuickPhotoTargetId(medId);
    quickRowFileInputRef.current?.click();
  };

  const handleQuickRowPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = quickPhotoTargetId;
    setQuickPhotoTargetId(null);
    if (!file || !targetId) return;
    const targetMed = medications.find((m) => m.id === targetId);
    if (!targetMed) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 360, 0.78);
      onSaveMedication({ ...targetMed, imageUrl: dataUrl });
    } catch {
      // Silencioso si no es imagen válida
    }
  };

  const handleAddLabRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleKeyword.trim() || !newRuleLab.trim()) return;
    onSaveLabRule({
      id: generateId('lr'),
      keyword: newRuleKeyword.trim(),
      laboratory: newRuleLab.trim(),
      matchType: newRuleMatchType,
    });
    setNewRuleKeyword('');
    setNewRuleLab('');
  };

  const handleApplyBoxToUnitPrices = () => {
    const perBox = Math.max(1, formData.unitsPerBox || 1);
    const unitCost = Number((Math.max(0, formData.boxCostPrice || 0) / perBox).toFixed(2));
    const unitSale = Number((Math.max(0, formData.boxSalePrice || 0) / perBox).toFixed(2));
    setFormData((prev) => ({
      ...prev,
      costPrice: unitCost > 0 ? unitCost : prev.costPrice,
      salePrice: unitSale > 0 ? unitSale : prev.salePrice,
    }));
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    const isUnitOnly = formData.presentationMode === 'unidad';
    const normalizedUnitsPerBox = isUnitOnly ? 1 : Math.max(2, formData.unitsPerBox || 2);
    const finalMed = runAutoLabDetection(formData, false);
    onSaveMedication({
      id: editingMed ? editingMed.id : generateId('med'),
      ...finalMed,
      laboratory: (finalMed.laboratory || '').trim() || 'Genérico / Sin especificar',
      imageUrl: (formData.imageUrl || '').trim(),
      unitsPerBox: normalizedUnitsPerBox,
      boxCostPrice: isUnitOnly ? formData.costPrice : formData.boxCostPrice,
      boxSalePrice: isUnitOnly ? formData.salePrice : formData.boxSalePrice,
    });
    setShowFormModal(false);
  };

  return (
    <div className="space-y-4">
      <input
        ref={quickRowFileInputRef}
        type="file"
        accept="image/*"
        onChange={handleQuickRowPhotoChange}
        className="hidden"
      />

      {/* Selector de Apartado: Productos vs Laboratorios Automáticos */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'products'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Productos e Inventario ({medications.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('labs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'labs'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Laboratorios Automáticos ({labSummary.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenAlertsReport('ALL')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100 whitespace-nowrap"
        >
          <Printer className="h-4 w-4" />
          Cargar Stock Bajo / Imprimir Alertas
        </button>
      </div>

      {activeTab === 'labs' ? (
        <div className="space-y-4">
          {/* Reglas Automáticas de Laboratorio */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex items-start gap-2.5">
              <Sparkles className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  Reglas de Laboratorio Automático
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Al crear un producto en Inventario o en Caja Rápida, el sistema asigna el laboratorio automáticamente según estas reglas, el nombre, el principio activo o el código de barras.
                </p>
              </div>
            </div>

            {canEdit && (
              <form
                onSubmit={handleAddLabRule}
                className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-3">
                  <select
                    value={newRuleMatchType}
                    onChange={(e) =>
                      setNewRuleMatchType(e.target.value as 'nombre' | 'codigo')
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                  >
                    <option value="nombre">Si nombre contiene</option>
                    <option value="codigo">Si código empieza por</option>
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    required
                    value={newRuleKeyword}
                    onChange={(e) => setNewRuleKeyword(e.target.value)}
                    placeholder={
                      newRuleMatchType === 'codigo' ? 'Ej. 777123' : 'Ej. ensure / mentisan'
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    required
                    list="laboratories-datalist-panel"
                    value={newRuleLab}
                    onChange={(e) => setNewRuleLab(e.target.value)}
                    placeholder="Laboratorio a asignar"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                  />
                  <datalist id="laboratories-datalist-panel">
                    {labOptions.map((lab) => (
                      <option key={lab} value={lab} />
                    ))}
                  </datalist>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              {customLabRules.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No hay reglas personalizadas registradas todavía.
                </p>
              ) : (
                customLabRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-teal-200 dark:border-teal-900/70 bg-teal-50/70 dark:bg-teal-950/40 px-3 py-1.5 text-xs"
                  >
                    <span className="text-slate-600 dark:text-slate-300">
                      {rule.matchType === 'codigo' ? 'Código' : 'Texto'}{' '}
                      <strong className="font-mono text-slate-900 dark:text-slate-100">
                        "{rule.keyword}"
                      </strong>
                    </span>
                    <span className="text-teal-700 dark:text-teal-400 font-bold">→</span>
                    <span className="font-semibold text-teal-900 dark:text-teal-200">
                      {rule.laboratory}
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onDeleteLabRule(rule.id)}
                        className="ml-1 text-slate-400 hover:text-red-600"
                        title="Eliminar regla"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Resumen por Línea / Laboratorio */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 sm:px-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Líneas / Laboratorios en tu Inventario
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Consulta el estado de cada línea o imprime directamente su lista de stock bajo, faltantes y vencimientos.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="px-4 py-3">Línea / Laboratorio</th>
                    <th className="px-4 py-3 text-center">Productos</th>
                    <th className="px-4 py-3 text-center">Stock Bajo / Agotado</th>
                    <th className="px-4 py-3 text-center">Vencim. en Alerta</th>
                    <th className="px-4 py-3 text-right">Valor Costo</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {labSummary.map((lab) => (
                    <tr
                      key={lab.name}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                        {lab.name}
                      </td>
                      <td className="px-4 py-3 text-center font-mono tabular-nums">
                        {lab.total}
                      </td>
                      <td className="px-4 py-3 text-center font-mono tabular-nums">
                        <span
                          className={
                            lab.lowOrOut > 0
                              ? 'font-bold text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }
                        >
                          {lab.lowOrOut}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-mono tabular-nums">
                        <span
                          className={
                            lab.expiringOrExpired > 0
                              ? 'font-bold text-red-600 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }
                        >
                          {lab.expiringOrExpired}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatMoney(lab.value)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setLabFilter(lab.name);
                              setActiveTab('products');
                            }}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            Ver productos
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenAlertsReport(lab.name)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100 whitespace-nowrap"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Imprimir Línea
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>
      {/* KPIs de Inventario y Alertas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Productos Activos
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {stats.total}
          </div>
          {canEdit && (
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Valor costo: {formatMoney(stats.totalValue)}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setFilter(filter === 'low' ? 'all' : 'low')}
          className={`rounded-xl border p-4 text-left transition-colors ${
            filter === 'low'
              ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-300'
          }`}
        >
          <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
            Stock Bajo
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {stats.low}
          </div>
          <div className="mt-0.5 text-xs text-amber-700 dark:text-amber-400">
            Bajo mínimo
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter(filter === 'out' ? 'all' : 'out')}
          className={`rounded-xl border p-4 text-left transition-colors ${
            filter === 'out'
              ? 'border-red-500 bg-red-50 dark:bg-red-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-red-300'
          }`}
        >
          <div className="text-xs font-medium text-red-800 dark:text-red-300">
            Agotados / Nulo
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
            {stats.out}
          </div>
          <div className="mt-0.5 text-xs text-red-600 dark:text-red-400">
            Stock en cero
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter(filter === 'expiring' ? 'all' : 'expiring')}
          className={`rounded-xl border p-4 text-left transition-colors ${
            filter === 'expiring'
              ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-300'
          }`}
        >
          <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
            Por Vencer (≤ 90d)
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {stats.expiring}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Hasta 3 fechas/prod.
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter(filter === 'expiring' ? 'all' : 'expiring')}
          className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left transition-colors hover:border-red-300"
        >
          <div className="text-xs font-medium text-red-800 dark:text-red-300">
            Vencidos
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
            {stats.expired}
          </div>
          <div className="mt-0.5 text-xs text-red-600 dark:text-red-400">
            Revisar lotes
          </div>
        </button>
      </div>

      {/* Tabla de Inventario */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 p-4">
          <div className="flex flex-1 flex-wrap items-center gap-3 min-w-0">
            <div className="relative w-full sm:flex-1 sm:min-w-[220px] sm:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar medicamento, principio activo, lote..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
            </div>

            <div className="flex w-full sm:w-auto items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'low', label: 'Stock Bajo' },
                  { id: 'out', label: 'Agotados' },
                  { id: 'expiring', label: 'Por Vencer / Vencidos' },
                  { id: 'rx', label: 'Receta / Controlados' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    filter === tab.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={labFilter}
              onChange={(e) => setLabFilter(e.target.value)}
              aria-label="Filtrar por laboratorio o línea"
              className="w-full sm:w-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-teal-600 focus:outline-none"
            >
              <option value="ALL">Todas las líneas / labs</option>
              {inventoryLabs.map((lab) => (
                <option key={lab} value={lab}>
                  Línea: {lab}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenAlertsReport(labFilter)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-300 whitespace-nowrap hover:bg-amber-100"
            >
              <PackagePlus className="h-4 w-4" />
              {labFilter !== 'ALL' ? `Imprimir Línea ${labFilter}` : 'Imprimir Faltantes / Alertas'}
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-teal-800"
              >
                <Plus className="h-4 w-4" />
                Nuevo Medicamento
              </button>
            )}
          </div>
        </div>

        {/* Lista Móvil */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No hay medicamentos que coincidan con el filtro seleccionado.
            </div>
          ) : (
            filtered.map((med) => {
              const stockInfo = getStockStatus(med);
              const allExpiries = getAllExpiryEntries(med);
              const expiryInfo = getMostUrgentExpiry(med);
              const isBoxAndUnit =
                med.presentationMode === 'caja_y_unidad' && med.unitsPerBox > 1;

              return (
                <div key={med.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => triggerQuickRowPhoto(med.id)}
                        className="group relative shrink-0 rounded-lg focus:outline-none disabled:cursor-default"
                        title={canEdit ? 'Toca para subir o cambiar la foto de este producto' : med.name}
                      >
                        <ProductThumbnail
                          src={med.imageUrl}
                          alt={med.name}
                          size="sm"
                          isBox={isBoxAndUnit}
                        />
                        {canEdit && (
                          <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-900/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
                            <Camera className="h-4 w-4" />
                          </span>
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                            {med.code}
                          </span>
                          <span>·</span>
                          <span className="font-semibold text-teal-700 dark:text-teal-400">
                            {isBoxAndUnit
                              ? `Caja x${med.unitsPerBox} ${med.unitLabel}(s)`
                              : `Unidad (${med.unitLabel})`}
                          </span>
                          <span>·</span>
                          <span>{med.location}</span>
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                          {med.name}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {med.genericName} · <span className="font-medium text-slate-800 dark:text-slate-200">{med.laboratory}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono tabular-nums shrink-0">
                      {isBoxAndUnit ? (
                        <>
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            C: {formatMoney(med.boxSalePrice)}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300">
                            U: {formatMoney(med.salePrice)}
                          </div>
                        </>
                      ) : (
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {formatMoney(med.salePrice)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs">
                    <div className="space-y-0.5">
                      {allExpiries.map((exp) => (
                        <div
                          key={exp.slot}
                          className={`flex items-center gap-1 font-mono text-[11px] tabular-nums ${
                            exp.status === 'vencido'
                              ? 'font-bold text-red-600 dark:text-red-400'
                              : exp.status === 'critico' || exp.status === 'proximo'
                              ? 'font-semibold text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          <Calendar className="h-3 w-3 shrink-0" />
                          <span>
                            {exp.label}: {formatDate(exp.date)} ({exp.statusLabel})
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onQuickAdjustStock(med.id, -1)}
                          disabled={med.stock <= 0}
                          className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-500 disabled:opacity-35"
                          title="Descontar 1 unidad"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <div className="text-right">
                        <div
                          className={`font-mono text-xs font-bold tabular-nums ${
                            stockInfo.status === 'agotado'
                              ? 'text-red-600 dark:text-red-400'
                              : stockInfo.status === 'bajo'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {formatStockDisplay(med)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {stockInfo.label} (mín {med.minStock})
                        </div>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onQuickAdjustStock(med.id, 1)}
                          className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-500"
                          title="Sumar 1 unidad"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canEdit && isBoxAndUnit && (
                        <button
                          type="button"
                          onClick={() => onQuickAdjustStock(med.id, med.unitsPerBox)}
                          className="rounded border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 px-1.5 py-1 text-[10px] font-bold text-teal-800 dark:text-teal-300 whitespace-nowrap"
                          title={`Sumar 1 caja (${med.unitsPerBox} u.)`}
                        >
                          +1C
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setMedicalMed(med)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400"
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      Ficha médica
                    </button>

                    <div className="flex items-center gap-1.5">
                      {canPurchase &&
                        (stockInfo.status !== 'optimo' ||
                          expiryInfo.status !== 'vigente') && (
                          <button
                            type="button"
                            onClick={() => onRestockShortcut(med.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300 whitespace-nowrap"
                          >
                            <PackagePlus className="h-3.5 w-3.5" />
                            Reponer
                          </button>
                        )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(med)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Tabla Escritorio */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="px-4 py-3">Medicamento y Presentación</th>
                <th className="px-4 py-3">Lote y Fechas</th>
                <th className="px-4 py-3 text-center">Stock Disponible</th>
                <th className="px-4 py-3">Apartado Médico</th>
                <th className="px-4 py-3 text-right">Precios (Bs)</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-slate-500 dark:text-slate-400"
                  >
                    No hay medicamentos que coincidan con el filtro seleccionado.
                  </td>
                </tr>
              ) : (
                filtered.map((med) => {
                  const stockInfo = getStockStatus(med);
                  const allExpiries = getAllExpiryEntries(med);
                  const expiryInfo = getMostUrgentExpiry(med);
                  const isBoxAndUnit =
                    med.presentationMode === 'caja_y_unidad' && med.unitsPerBox > 1;

                  return (
                    <tr
                      key={med.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => triggerQuickRowPhoto(med.id)}
                            className="group relative shrink-0 rounded-lg focus:outline-none disabled:cursor-default"
                            title={
                              canEdit
                                ? 'Clic para subir o cambiar la foto de este producto'
                                : med.name
                            }
                          >
                            <ProductThumbnail
                              src={med.imageUrl}
                              alt={med.name}
                              size="sm"
                              isBox={isBoxAndUnit}
                            />
                            {canEdit && (
                              <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-900/55 text-white opacity-0 transition-opacity group-hover:opacity-100">
                                <Camera className="h-4 w-4" />
                              </span>
                            )}
                          </button>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                                {med.code}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-teal-700 dark:text-teal-400">
                                {isBoxAndUnit
                                  ? `Caja x${med.unitsPerBox} ${med.unitLabel}(s)`
                                  : `Por Unidad (${med.unitLabel})`}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{med.location}</span>
                            </div>
                            <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                              {med.name}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-400">
                              {med.genericName} · {med.dosageForm} ·{' '}
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                Lab. {med.laboratory}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <div className="space-y-1">
                          {allExpiries.map((exp) => (
                            <div
                              key={exp.slot}
                              className={`flex items-center gap-1 font-mono text-[11px] tabular-nums ${
                                exp.status === 'vencido'
                                  ? 'font-bold text-red-600 dark:text-red-400'
                                  : exp.status === 'critico' || exp.status === 'proximo'
                                  ? 'font-semibold text-amber-700 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              <Calendar className="h-3 w-3 shrink-0" />
                              <span>
                                <strong>{exp.label}:</strong> {formatDate(exp.date)}
                              </span>
                              <span className="text-[10px] opacity-80">
                                ({exp.statusLabel})
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                          Ing: {formatDate(med.lastRestockDate)}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top text-center">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onQuickAdjustStock(med.id, -1)}
                              disabled={med.stock <= 0}
                              className="rounded border border-slate-200 dark:border-slate-700 p-1 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                              title="Descontar 1 unidad"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                          )}
                          <span
                            className={`font-mono text-xs font-bold tabular-nums ${
                              stockInfo.status === 'agotado'
                                ? 'text-red-600 dark:text-red-400'
                                : stockInfo.status === 'bajo'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {formatStockDisplay(med)}
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onQuickAdjustStock(med.id, 1)}
                              className="rounded border border-slate-200 dark:border-slate-700 p-1 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Sumar 1 unidad"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        {canEdit && isBoxAndUnit && (
                          <div className="mt-1 flex items-center justify-center gap-1">
                            <button
                              type="button"
                              disabled={med.stock < med.unitsPerBox}
                              onClick={() => onQuickAdjustStock(med.id, -med.unitsPerBox)}
                              className="rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                              title={`Restar 1 caja (${med.unitsPerBox} u.)`}
                            >
                              -1 caja
                            </button>
                            <button
                              type="button"
                              onClick={() => onQuickAdjustStock(med.id, med.unitsPerBox)}
                              className="rounded border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100"
                              title={`Sumar 1 caja (${med.unitsPerBox} u.)`}
                            >
                              +1 caja ({med.unitsPerBox} u.)
                            </button>
                          </div>
                        )}
                        <div
                          className={`mt-1 text-[11px] font-medium ${
                            stockInfo.status === 'agotado'
                              ? 'text-red-600 dark:text-red-400'
                              : stockInfo.status === 'bajo'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {stockInfo.label} (mín {med.minStock} u.)
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {med.controlled
                            ? 'Psicotrópico / Controlado'
                            : med.requiresPrescription
                            ? 'Venta bajo receta'
                            : 'Venta libre (OTC)'}
                        </div>
                        <p className="mt-0.5 max-w-[210px] truncate text-xs text-slate-500 dark:text-slate-400">
                          {med.indications || 'Sin indicaciones'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setMedicalMed(med)}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800"
                        >
                          <Stethoscope className="h-3.5 w-3.5" />
                          Ver ficha clínica
                        </button>
                      </td>

                      <td className="px-4 py-3 align-top text-right font-mono tabular-nums">
                        {isBoxAndUnit ? (
                          <>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              Caja: {formatMoney(med.boxSalePrice)}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-300">
                              Unid: {formatMoney(med.salePrice)}
                            </div>
                          </>
                        ) : (
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {formatMoney(med.salePrice)}
                          </div>
                        )}
                        {canEdit && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Costo u: {formatMoney(med.costPrice)}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canPurchase &&
                            (stockInfo.status !== 'optimo' ||
                              expiryInfo.status !== 'vigente') && (
                              <button
                                type="button"
                                onClick={() => onRestockShortcut(med.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300 whitespace-nowrap hover:bg-amber-100"
                              >
                                <PackagePlus className="h-3.5 w-3.5" />
                                Reponer
                              </button>
                            )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(med)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Editar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {/* Modal de Ficha Médica */}
      <MedicalDetailModal medication={medicalMed} onClose={() => setMedicalMed(null)} />

      {/* Modal Alta / Edición de Medicamento */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitForm}
            className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {editingMed
                    ? 'Editar Medicamento / Nombre / Presentación'
                    : 'Nuevo Medicamento en Inventario'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configura si el producto se maneja por Caja + Unidad o solo por Unidad, fechas y ficha médica.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Bloque 0: Foto del Producto */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <ProductThumbnail
                    src={formData.imageUrl}
                    alt={formData.name || 'Vista previa del producto'}
                    size="lg"
                    isBox={formData.presentationMode === 'caja_y_unidad'}
                  />
                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div>
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <ImageIcon className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                        Foto del Producto
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Sube una foto desde tu PC o celular (se optimiza automáticamente) o pega un enlace de imagen.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={photoBusy}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-teal-50 dark:bg-teal-950/50 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100 disabled:opacity-50"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {photoBusy ? 'Optimizando...' : 'Subir foto / Cámara'}
                      </button>

                      {formData.imageUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setFormData((prev) => ({ ...prev, imageUrl: '' }));
                            setPhotoError(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Quitar foto
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      value={
                        formData.imageUrl?.startsWith('data:')
                          ? ''
                          : formData.imageUrl || ''
                      }
                      onChange={(e) => {
                        setPhotoError(null);
                        setFormData((prev) => ({ ...prev, imageUrl: e.target.value }));
                      }}
                      placeholder={
                        formData.imageUrl?.startsWith('data:')
                          ? 'Imagen cargada desde tu dispositivo (puedes pegar una URL para reemplazarla)'
                          : 'O pegar URL de imagen: https://...'
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                    />
                    {photoError && (
                      <p className="text-xs font-medium text-red-600 dark:text-red-400">
                        {photoError}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Bloque 1: Tipo de ítem (Por Caja y Unidad vs Solo Unidad) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Tipo de Presentación y Unidades por Caja
                </h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        presentationMode: 'caja_y_unidad',
                        unitsPerBox: Math.max(2, formData.unitsPerBox || 10),
                      })
                    }
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      formData.presentationMode === 'caja_y_unidad'
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-200'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-sm font-bold">Por Caja y Unidad</div>
                    <div className="text-xs opacity-80">
                      Ej. Paracetamol o tabletas: compras/vendes por caja completa o por unidades sueltas.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        presentationMode: 'unidad',
                        unitsPerBox: 1,
                      })
                    }
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      formData.presentationMode === 'unidad'
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-200'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-sm font-bold">Solo por Unidad</div>
                    <div className="text-xs opacity-80">
                      Ej. Jarabes, inhaladores o cremas: se compran y venden por unidad individual.
                    </div>
                  </button>
                </div>

                {formData.presentationMode === 'caja_y_unidad' && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Unidades por caja *
                        </label>
                        <input
                          type="number"
                          min="2"
                          value={formData.unitsPerBox}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              unitsPerBox: Math.max(2, Number(e.target.value) || 2),
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Nombre de unidad
                        </label>
                        <input
                          type="text"
                          value={formData.unitLabel}
                          onChange={(e) =>
                            setFormData({ ...formData, unitLabel: e.target.value })
                          }
                          placeholder="tableta / blíster"
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Costo Caja (Bs)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={formData.boxCostPrice}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              boxCostPrice: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Precio Venta Caja (Bs) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={formData.boxSalePrice}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              boxSalePrice: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 dark:border-teal-900/60 bg-white dark:bg-slate-900 px-3 py-2 text-xs">
                      <div className="text-slate-600 dark:text-slate-300 tabular-nums">
                        Por {formData.unitLabel || 'unidad'} (dividiendo entre{' '}
                        <strong className="font-mono">{Math.max(2, formData.unitsPerBox || 2)}</strong>):{' '}
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          Costo {formatMoney((formData.boxCostPrice || 0) / Math.max(2, formData.unitsPerBox || 2))}
                        </span>{' '}
                        ·{' '}
                        <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                          Venta {formatMoney((formData.boxSalePrice || 0) / Math.max(2, formData.unitsPerBox || 2))}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleApplyBoxToUnitPrices}
                        className="inline-flex items-center gap-1 rounded-md border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100 whitespace-nowrap"
                      >
                        <Calculator className="h-3 w-3" />
                        Aplicar a costo/venta unitario
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Bloque 2: Identificación, Stock y Precios */}
              <div>
                <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  1. Datos Comerciales, Stock (en Unidades Totales) y Precios (Bs)
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Nombre del medicamento *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => updateFormWithAutoLab({ name: e.target.value })}
                      placeholder="Ej. Paracetamol INTI 500mg, Broncoxan..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Código interno
                    </label>
                    <input
                      type="text"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Principio activo *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.genericName}
                      onChange={(e) =>
                        updateFormWithAutoLab({ genericName: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Concentración
                    </label>
                    <input
                      type="text"
                      value={formData.concentration}
                      onChange={(e) =>
                        setFormData({ ...formData, concentration: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Forma farmacéutica
                    </label>
                    <input
                      type="text"
                      value={formData.dosageForm}
                      onChange={(e) =>
                        setFormData({ ...formData, dosageForm: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Categoría
                    </label>
                    <input
                      type="text"
                      list="categories-datalist"
                      value={formData.category}
                      onChange={(e) =>
                        setFormData({ ...formData, category: e.target.value })
                      }
                      placeholder="Ej. Alimentarios / Nutrición..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                    <datalist id="categories-datalist">
                      {COMMON_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Laboratorio (Automático)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setLabManuallyEdited(false);
                          setFormData((prev) => runAutoLabDetection(prev, true));
                        }}
                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800"
                        title="Detectar laboratorio automáticamente"
                      >
                        <Sparkles className="h-3 w-3" />
                        Detectar
                      </button>
                    </div>
                    <input
                      type="text"
                      list="laboratories-datalist"
                      value={formData.laboratory}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLabManuallyEdited(val.trim().length > 0);
                        setAutoLabReason(null);
                        setFormData({ ...formData, laboratory: val });
                      }}
                      placeholder="Se detecta al escribir el nombre..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                    <datalist id="laboratories-datalist">
                      {labOptions.map((lab) => (
                        <option key={lab} value={lab} />
                      ))}
                    </datalist>
                    {autoLabReason && !labManuallyEdited && (
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-teal-700 dark:text-teal-400">
                        <Sparkles className="h-3 w-3 shrink-0" />
                        <span className="truncate">Auto: {autoLabReason}</span>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Código de barras
                    </label>
                    <input
                      type="text"
                      value={formData.barcode}
                      onChange={(e) =>
                        updateFormWithAutoLab({ barcode: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Stock total (en unidades)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.stock}
                      onChange={(e) =>
                        setFormData({ ...formData, stock: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                    />
                    {formData.presentationMode === 'caja_y_unidad' &&
                      formData.unitsPerBox > 1 && (
                        <div className="mt-1 space-y-1">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                            ={' '}
                            {formatBoxEquivalent(
                              formData.stock,
                              formData.unitsPerBox,
                              formData.boxLabel,
                              formData.unitLabel
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="1"
                              value={boxesToAdd}
                              onChange={(e) => setBoxesToAdd(e.target.value)}
                              className="w-14 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[11px] font-mono focus:outline-none"
                              aria-label="Cantidad de cajas a sumar"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const qty = Math.max(1, Number(boxesToAdd) || 1);
                                setFormData((prev) => ({
                                  ...prev,
                                  stock:
                                    (prev.stock || 0) +
                                    qty * Math.max(2, prev.unitsPerBox || 2),
                                }));
                              }}
                              className="inline-flex items-center gap-1 rounded border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 text-[10px] font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100 whitespace-nowrap"
                            >
                              <Package className="h-3 w-3" />
                              + Sumar cajas
                            </button>
                          </div>
                        </div>
                      )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Stock mínimo (alerta en u.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.minStock}
                      onChange={(e) =>
                        setFormData({ ...formData, minStock: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                    />
                    {formData.presentationMode === 'caja_y_unidad' &&
                      formData.unitsPerBox > 1 && (
                        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          ={' '}
                          {formatBoxEquivalent(
                            formData.minStock,
                            formData.unitsPerBox,
                            formData.boxLabel,
                            formData.unitLabel
                          )}
                        </div>
                      )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Ubicación / Estante
                    </label>
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) =>
                        setFormData({ ...formData, location: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Costo por unidad (Bs)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.costPrice}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          costPrice: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Precio venta unidad (Bs) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={formData.salePrice}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          salePrice: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Proveedor habitual
                    </label>
                    <select
                      value={formData.supplierId || ''}
                      onChange={(e) =>
                        updateFormWithAutoLab({ supplierId: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    >
                      <option value="">Seleccionar...</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Bloque 3: Hasta 3 Fechas de Vencimiento y Lotes */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    2. Fechas de Vencimiento (Hasta 3 lotes / fechas por producto)
                  </h4>
                  <div className="flex items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      Fab:
                      <input
                        type="date"
                        value={formData.manufactureDate}
                        onChange={(e) =>
                          setFormData({ ...formData, manufactureDate: e.target.value })
                        }
                        className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      Últ. ingreso:
                      <input
                        type="date"
                        value={formData.lastRestockDate}
                        onChange={(e) =>
                          setFormData({ ...formData, lastRestockDate: e.target.value })
                        }
                        className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {/* Fecha 1 */}
                  <div className="rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50/40 dark:bg-teal-950/25 p-3 space-y-2">
                    <div className="text-xs font-bold text-teal-800 dark:text-teal-300">
                      Vencimiento 1 (Principal *)
                    </div>
                    <input
                      type="text"
                      value={formData.expiryLabel1 ?? 'Lote 1'}
                      onChange={(e) =>
                        setFormData({ ...formData, expiryLabel1: e.target.value })
                      }
                      placeholder="Etiqueta (ej. Exhibición)"
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={formData.batchNumber}
                      onChange={(e) =>
                        setFormData({ ...formData, batchNumber: e.target.value })
                      }
                      placeholder="N° de Lote 1"
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono focus:border-teal-600 focus:outline-none"
                    />
                    <input
                      type="date"
                      required
                      value={formData.expiryDate}
                      onChange={(e) =>
                        setFormData({ ...formData, expiryDate: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  {/* Fecha 2 */}
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Vencimiento 2 (Opcional)
                      </span>
                      {formData.expiryDate2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({ ...formData, expiryDate2: '', batchNumber2: '' })
                          }
                          className="text-[11px] text-red-600 hover:underline"
                        >
                          Limpiar
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={formData.expiryLabel2 ?? 'Lote 2'}
                      onChange={(e) =>
                        setFormData({ ...formData, expiryLabel2: e.target.value })
                      }
                      placeholder="Etiqueta (ej. Reserva)"
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={formData.batchNumber2 ?? ''}
                      onChange={(e) =>
                        setFormData({ ...formData, batchNumber2: e.target.value })
                      }
                      placeholder="N° de Lote 2"
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono focus:border-teal-600 focus:outline-none"
                    />
                    <input
                      type="date"
                      value={formData.expiryDate2 ?? ''}
                      onChange={(e) =>
                        setFormData({ ...formData, expiryDate2: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  {/* Fecha 3 */}
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Vencimiento 3 (Opcional)
                      </span>
                      {formData.expiryDate3 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({ ...formData, expiryDate3: '', batchNumber3: '' })
                          }
                          className="text-[11px] text-red-600 hover:underline"
                        >
                          Limpiar
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={formData.expiryLabel3 ?? 'Lote 3'}
                      onChange={(e) =>
                        setFormData({ ...formData, expiryLabel3: e.target.value })
                      }
                      placeholder="Etiqueta (ej. Almacén)"
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={formData.batchNumber3 ?? ''}
                      onChange={(e) =>
                        setFormData({ ...formData, batchNumber3: e.target.value })
                      }
                      placeholder="N° de Lote 3"
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono focus:border-teal-600 focus:outline-none"
                    />
                    <input
                      type="date"
                      value={formData.expiryDate3 ?? ''}
                      onChange={(e) =>
                        setFormData({ ...formData, expiryDate3: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Bloque 4: Apartado Médico */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  3. Apartado Médico y Regulación
                </h4>

                <div className="flex flex-wrap gap-5 pt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.requiresPrescription}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          requiresPrescription: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    Requiere receta médica
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.controlled}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          controlled: e.target.checked,
                          requiresPrescription: e.target.checked
                            ? true
                            : formData.requiresPrescription,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    Medicamento controlado / Psicotrópico
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Indicaciones terapéuticas
                    </label>
                    <textarea
                      rows={2}
                      value={formData.indications}
                      onChange={(e) =>
                        setFormData({ ...formData, indications: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Posología y dosis usual
                    </label>
                    <textarea
                      rows={2}
                      value={formData.usualDosage}
                      onChange={(e) =>
                        setFormData({ ...formData, usualDosage: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Contraindicaciones y advertencias
                    </label>
                    <textarea
                      rows={2}
                      value={formData.contraindications}
                      onChange={(e) =>
                        setFormData({ ...formData, contraindications: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Interacciones y almacenamiento
                    </label>
                    <textarea
                      rows={2}
                      value={formData.interactions}
                      onChange={(e) =>
                        setFormData({ ...formData, interactions: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                {editingMed ? 'Guardar Cambios' : 'Registrar Medicamento'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
