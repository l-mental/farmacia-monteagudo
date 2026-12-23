import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Printer,
  ShoppingCart,
  X,
  Clock,
  AlertTriangle,
  Layers,
  List,
  PackageCheck,
} from 'lucide-react';
import {
  AlertConfig,
  Medication,
  PharmacySettings,
  Supplier,
} from '../types/pharmacy';
import {
  ExpiryStatus,
  StockStatus,
  formatDate,
  formatDateTime,
  formatMoney,
  formatStockDisplay,
  getAllExpiryEntries,
  getMostUrgentExpiry,
  getStockStatus,
} from '../utils/formatters';
import { ProductThumbnail } from './ProductThumbnail';

export interface AlertItemEntry {
  med: Medication;
  stockInfo: { status: StockStatus; label: string };
  expiryInfo: { status: ExpiryStatus; days: number; label: string };
  isBox: boolean;
  suggestedPacks: number;
  suggestedLabel: string;
  estimatedCost: number;
  hasStockIssue: boolean;
  hasExpiryIssue: boolean;
}

interface AlertsCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  medications: Medication[];
  suppliers: Supplier[];
  settings: PharmacySettings;
  alertConfig: AlertConfig;
  canPurchase: boolean;
  canEditInventory: boolean;
  initialSelectedLine?: string;
  onUpdateAlertConfig: (cfg: AlertConfig) => void;
  onTestDesktopNotification: () => void;
  onApplyRestockBatch: (entries: Array<{ medicationId: string; addBaseUnits: number }>) => void;
  onCreatePurchaseFromAlerts: (medIds: string[]) => void;
}

type AlertFilterTab = 'all' | 'low' | 'out' | 'expired' | 'expiring';
type ReportGroupMode = 'general' | 'line' | 'category';

export const AlertsCenterModal: React.FC<AlertsCenterModalProps> = ({
  isOpen,
  onClose,
  medications,
  suppliers,
  settings,
  alertConfig,
  canPurchase,
  canEditInventory,
  initialSelectedLine = 'ALL',
  onUpdateAlertConfig,
  onTestDesktopNotification,
  onApplyRestockBatch,
  onCreatePurchaseFromAlerts,
}) => {
  const [filterTab, setFilterTab] = useState<AlertFilterTab>('all');
  const [selectedLine, setSelectedLine] = useState<string>(initialSelectedLine || 'ALL');
  const [groupMode, setGroupMode] = useState<ReportGroupMode>('general');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [customPacks, setCustomPacks] = useState<Record<string, number>>({});
  const [permState, setPermState] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedLine(initialSelectedLine || 'ALL');
    }
  }, [isOpen, initialSelectedLine]);

  const items = useMemo<AlertItemEntry[]>(() => {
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

        const isBox = med.presentationMode === 'caja_y_unidad' && med.unitsPerBox > 1;
        const targetUnits = Math.max(med.minStock * 2, isBox ? med.unitsPerBox : 5);
        const missingUnits =
          expiryInfo.status === 'vencido'
            ? targetUnits
            : Math.max(isBox ? med.unitsPerBox : 5, targetUnits - med.stock);

        const suggestedPacks = isBox
          ? Math.max(1, Math.ceil(missingUnits / med.unitsPerBox))
          : Math.max(1, missingUnits);

        const suggestedLabel = isBox
          ? `${suggestedPacks} caja(s) (${suggestedPacks * med.unitsPerBox} u.)`
          : `${suggestedPacks} ${med.unitLabel}(s)`;

        const estimatedCost =
          suggestedPacks * (isBox ? med.boxCostPrice : med.costPrice);

        return {
          med,
          stockInfo,
          expiryInfo,
          isBox,
          hasStockIssue,
          hasExpiryIssue,
          suggestedPacks,
          suggestedLabel,
          estimatedCost,
        };
      })
      .filter((x): x is AlertItemEntry => x !== null);
  }, [medications]);

  const getEffectivePacks = (it: AlertItemEntry): number => {
    const val = customPacks[it.med.id];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 1) return Math.floor(val);
    return it.suggestedPacks;
  };

  const isChecked = (medId: string): boolean => selectedIds[medId] !== false;

  const availableLines = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of items) {
      const lab = (it.med.laboratory || 'Sin laboratorio').trim();
      map.set(lab, (map.get(lab) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'es'));
  }, [items]);

  const itemsByType = useMemo(() => {
    return items.filter((it) => {
      if (filterTab === 'low') return it.stockInfo.status === 'bajo';
      if (filterTab === 'out') return it.stockInfo.status === 'agotado';
      if (filterTab === 'expired') return it.expiryInfo.status === 'vencido';
      if (filterTab === 'expiring') {
        return (
          it.expiryInfo.status === 'critico' || it.expiryInfo.status === 'proximo'
        );
      }
      return true;
    });
  }, [items, filterTab]);

  const filteredItems = useMemo(() => {
    if (selectedLine === 'ALL') return itemsByType;
    return itemsByType.filter(
      (it) => (it.med.laboratory || 'Sin laboratorio').trim() === selectedLine
    );
  }, [itemsByType, selectedLine]);

  const checkedItems = useMemo(
    () => filteredItems.filter((it) => isChecked(it.med.id)),
    [filteredItems, selectedIds]
  );

  const groupedSections = useMemo(() => {
    if (groupMode === 'general') {
      return [
        {
          key: 'ALL',
          title: selectedLine === 'ALL' ? 'Listado General' : `Línea: ${selectedLine}`,
          entries: filteredItems,
          subtotal: filteredItems
            .filter((it) => isChecked(it.med.id))
            .reduce(
              (acc, it) =>
                acc +
                getEffectivePacks(it) * (it.isBox ? it.med.boxCostPrice : it.med.costPrice),
              0
            ),
        },
      ];
    }

    const groups = new Map<string, AlertItemEntry[]>();
    for (const it of filteredItems) {
      const key =
        groupMode === 'line'
          ? (it.med.laboratory || 'Sin laboratorio').trim()
          : (it.med.category || 'Sin categoría').trim();
      const bucket = groups.get(key) || [];
      bucket.push(it);
      groups.set(key, bucket);
    }

    return Array.from(groups.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'es'))
      .map(([key, entries]) => ({
        key,
        title: groupMode === 'line' ? `Línea / Laboratorio: ${key}` : `Categoría: ${key}`,
        entries,
        subtotal: entries
          .filter((it) => isChecked(it.med.id))
          .reduce(
            (acc, it) =>
              acc +
              getEffectivePacks(it) * (it.isBox ? it.med.boxCostPrice : it.med.costPrice),
            0
          ),
      }));
  }, [filteredItems, groupMode, selectedLine, selectedIds, customPacks]);

  if (!isOpen) return null;

  const requestDesktopPermission = async () => {
    if (typeof Notification === 'undefined') {
      setPermState('unsupported');
      return;
    }
    const result = await Notification.requestPermission();
    setPermState(result);
    if (result === 'granted') {
      onUpdateAlertConfig({ ...alertConfig, desktopEnabled: true });
      onTestDesktopNotification();
    } else {
      onUpdateAlertConfig({ ...alertConfig, desktopEnabled: false });
    }
  };

  const getSupplierName = (supId?: string) =>
    suppliers.find((s) => s.id === supId)?.name || 'Proveedor general';

  const totalEstimatedRestock = checkedItems.reduce(
    (acc, it) =>
      acc + getEffectivePacks(it) * (it.isBox ? it.med.boxCostPrice : it.med.costPrice),
    0
  );

  const countOut = filteredItems.filter((i) => i.stockInfo.status === 'agotado').length;
  const countLow = filteredItems.filter((i) => i.stockInfo.status === 'bajo').length;
  const countExpired = filteredItems.filter(
    (i) => i.expiryInfo.status === 'vencido'
  ).length;
  const countExpiring = filteredItems.filter(
    (i) => i.expiryInfo.status === 'critico' || i.expiryInfo.status === 'proximo'
  ).length;

  const reportTypeLabel: Record<AlertFilterTab, string> = {
    all: 'Stock Bajo, Faltantes y Vencimientos',
    low: 'Stock Bajo',
    out: 'Faltantes / Agotados',
    expired: 'Productos Vencidos',
    expiring: 'Productos por Vencer (≤ 90d)',
  };

  const reportTitle = `${reportTypeLabel[filterTab]}${
    selectedLine !== 'ALL'
      ? ` — Línea: ${selectedLine}`
      : groupMode === 'line'
      ? ' — Agrupado por Línea'
      : groupMode === 'category'
      ? ' — Agrupado por Categoría'
      : ' — General'
  }`;

  const printButtonLabel =
    selectedLine !== 'ALL'
      ? `Imprimir Línea ${selectedLine}`
      : groupMode === 'line'
      ? 'Imprimir por Línea'
      : groupMode === 'category'
      ? 'Imprimir por Categoría'
      : 'Imprimir Documento';

  const allVisibleChecked =
    filteredItems.length > 0 && filteredItems.every((it) => isChecked(it.med.id));

  const toggleSelectAllVisible = () => {
    const next = { ...selectedIds };
    for (const it of filteredItems) {
      next[it.med.id] = !allVisibleChecked;
    }
    setSelectedIds(next);
  };

  const handleLoadStockDirectly = () => {
    if (checkedItems.length === 0) return;
    const payload = checkedItems.map((it) => {
      const packs = getEffectivePacks(it);
      const baseUnits = it.isBox ? packs * it.med.unitsPerBox : packs;
      return { medicationId: it.med.id, addBaseUnits: baseUnits };
    });
    onApplyRestockBatch(payload);
    onClose();
  };

  const renderTable = (entries: AlertItemEntry[]) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 font-semibold text-slate-600 dark:text-slate-300">
            <th className="w-9 px-3 py-2.5 text-center">
              <span className="print:hidden">Sel</span>
              <span className="hidden print:inline">[ ]</span>
            </th>
            <th className="px-3 py-2.5">Producto y Línea</th>
            <th className="px-2.5 py-2.5">Presentación</th>
            <th className="px-2.5 py-2.5">Stock Actual</th>
            <th className="px-2.5 py-2.5">Vencimientos (hasta 3)</th>
            <th className="px-2.5 py-2.5">Proveedor</th>
            <th className="px-2.5 py-2.5">Cant. a Cargar / Pedir</th>
            <th className="px-3 py-2.5 text-right">Costo Est.</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {entries.map((it) => {
            const checked = isChecked(it.med.id);
            const packs = getEffectivePacks(it);
            const lineCost =
              packs * (it.isBox ? it.med.boxCostPrice : it.med.costPrice);
            const allExps = getAllExpiryEntries(it.med);
            return (
              <tr
                key={it.med.id}
                className={checked ? '' : 'opacity-45 print:hidden'}
              >
                <td className="px-3 py-2.5 text-center align-top">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSelectedIds((prev) => ({
                        ...prev,
                        [it.med.id]: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 print:hidden"
                  />
                  <span className="hidden print:inline font-mono">☐</span>
                </td>
                <td className="px-3 py-2.5 align-top">
                  <div className="flex items-start gap-2.5">
                    <ProductThumbnail
                      src={it.med.imageUrl}
                      alt={it.med.name}
                      size="xs"
                      isBox={it.isBox}
                      className="print:hidden"
                    />
                    <div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {it.med.code} · {it.med.laboratory || 'Sin lab.'}
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {it.med.name}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-2.5 py-2.5 align-top font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {it.isBox
                    ? `Caja x${it.med.unitsPerBox} ${it.med.unitLabel}(s)`
                    : `Unidad (${it.med.unitLabel})`}
                </td>
                <td className="px-2.5 py-2.5 align-top">
                  <div
                    className={`font-mono font-bold ${
                      it.stockInfo.status === 'agotado'
                        ? 'text-red-600 dark:text-red-400'
                        : it.stockInfo.status === 'bajo'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {formatStockDisplay(it.med)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {it.stockInfo.label} (mín {it.med.minStock} u.)
                  </div>
                </td>
                <td className="px-2.5 py-2.5 align-top font-mono space-y-0.5">
                  {allExps.map((exp) => (
                    <div
                      key={exp.slot}
                      className={`text-[11px] ${
                        exp.status === 'vencido'
                          ? 'font-bold text-red-600 dark:text-red-400'
                          : exp.status !== 'vigente'
                          ? 'font-semibold text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {exp.label}: {formatDate(exp.date)} ({exp.statusLabel})
                    </div>
                  ))}
                </td>
                <td className="px-2.5 py-2.5 align-top text-slate-700 dark:text-slate-300">
                  {getSupplierName(it.med.supplierId)}
                </td>
                <td className="px-2.5 py-2.5 align-top">
                  <div className="flex items-center gap-1 print:hidden">
                    <input
                      type="number"
                      min="1"
                      value={packs}
                      onChange={(e) =>
                        setCustomPacks((prev) => ({
                          ...prev,
                          [it.med.id]: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono font-bold focus:border-teal-600 focus:outline-none"
                    />
                    <span className="text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {it.isBox ? `caja(s)` : `${it.med.unitLabel}(s)`}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-teal-700 dark:text-teal-400">
                    {it.isBox
                      ? `${packs} caja(s) = ${packs * it.med.unitsPerBox} u.`
                      : `${packs} ${it.med.unitLabel}(s)`}
                  </div>
                </td>
                <td className="px-3 py-2.5 align-top text-right font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatMoney(lineCost)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alerts-center-title"
    >
      <div className="flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <h2
                id="alerts-center-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                Alertas, Carga de Stock Bajo e Impresión de Documento
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Selecciona los productos faltantes o por vencer, ajusta cantidades, imprime tu documento o carga el stock directo al inventario.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenido scrollable */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Panel de Configuración de Notificaciones para Computadora */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <BellRing className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Alertas para Computadora (Notificaciones de Escritorio)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Estado:{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {permState === 'granted'
                        ? 'Permitidas'
                        : permState === 'denied'
                        ? 'Bloqueadas en el navegador'
                        : permState === 'unsupported'
                        ? 'No soportado'
                        : 'Pendiente de permiso'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {permState !== 'granted' ? (
                  <button
                    type="button"
                    onClick={requestDesktopPermission}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Permitir Alertas en PC
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAlertConfig({
                          ...alertConfig,
                          desktopEnabled: !alertConfig.desktopEnabled,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                        alertConfig.desktopEnabled
                          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {alertConfig.desktopEnabled
                        ? 'Notificaciones Activas'
                        : 'Notificaciones Pausadas'}
                    </button>
                    <button
                      type="button"
                      onClick={onTestDesktopNotification}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Probar aviso ahora
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-200 dark:border-slate-700 pt-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  <span>¿Cada cuántas horas deseas recibir la alerta?</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[1, 2, 4, 8, 12, 24].map((hrs) => (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() =>
                        onUpdateAlertConfig({ ...alertConfig, intervalHours: hrs })
                      }
                      className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                        alertConfig.intervalHours === hrs
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {hrs}h
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tipos de alerta a notificar:
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(alertConfig.notifyLowStock)}
                      onChange={(e) =>
                        onUpdateAlertConfig({
                          ...alertConfig,
                          notifyLowStock: e.target.checked,
                        })
                      }
                      className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700"
                    />
                    Stock bajo / faltantes
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(alertConfig.notifyExpired)}
                      onChange={(e) =>
                        onUpdateAlertConfig({
                          ...alertConfig,
                          notifyExpired: e.target.checked,
                        })
                      }
                      className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700"
                    />
                    Ya vencidos
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(alertConfig.notifyExpiringSoon)}
                      onChange={(e) =>
                        onUpdateAlertConfig({
                          ...alertConfig,
                          notifyExpiringSoon: e.target.checked,
                        })
                      }
                      className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700"
                    />
                    Por vencer (≤ 90d)
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Controles de Filtro por Tipo + Línea / Laboratorio + Agrupación */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {(
                  [
                    { id: 'all', label: `Todos (${items.length})` },
                    {
                      id: 'low',
                      label: `Stock Bajo (${
                        items.filter((i) => i.stockInfo.status === 'bajo').length
                      })`,
                    },
                    {
                      id: 'out',
                      label: `Faltantes (${
                        items.filter((i) => i.stockInfo.status === 'agotado').length
                      })`,
                    },
                    {
                      id: 'expired',
                      label: `Vencidos (${
                        items.filter((i) => i.expiryInfo.status === 'vencido').length
                      })`,
                    },
                    {
                      id: 'expiring',
                      label: `Por Vencer (${
                        items.filter(
                          (i) =>
                            i.expiryInfo.status === 'critico' ||
                            i.expiryInfo.status === 'proximo'
                        ).length
                      })`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterTab(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      filterTab === tab.id
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={toggleSelectAllVisible}
                  className="font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
                >
                  {allVisibleChecked ? 'Desmarcar todos' : 'Marcar todos'}
                </button>
                <span className="text-slate-500 dark:text-slate-400">
                  Seleccionados: <strong className="text-slate-900 dark:text-slate-100">{checkedItems.length}</strong> · Est.:{' '}
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                    {formatMoney(totalEstimatedRestock)}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="alerts-line-select"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  Línea / Laboratorio:
                </label>
                <select
                  id="alerts-line-select"
                  value={selectedLine}
                  onChange={(e) => setSelectedLine(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                >
                  <option value="ALL">Todas las líneas ({items.length})</option>
                  {availableLines.map(([line, count]) => (
                    <option key={line} value={line}>
                      {line} ({count})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 mr-1">
                  Formato de impresión:
                </span>
                <button
                  type="button"
                  onClick={() => setGroupMode('general')}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    groupMode === 'general'
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  En General
                </button>
                <button
                  type="button"
                  onClick={() => setGroupMode('line')}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    groupMode === 'line'
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Por Línea / Lab.
                </button>
                <button
                  type="button"
                  onClick={() => setGroupMode('category')}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    groupMode === 'category'
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Por Categoría
                </button>
              </div>
            </div>
          </div>

          {/* Área Imprimible de Reposición */}
          <div
            id="alerts-report-printable"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
          >
            {/* Encabezado del Documento */}
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-4 py-3 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {settings.name} · {reportTitle}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {settings.branchName} · Generado el {formatDateTime(new Date().toISOString())}
                  </div>
                </div>
                <div className="text-right font-mono text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  Est. Total Pedido: {formatMoney(totalEstimatedRestock)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 dark:border-slate-700 pt-2 text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                <span>Incluidos: <strong>{checkedItems.length}</strong> producto(s)</span>
                <span>Faltantes: <strong>{countOut}</strong></span>
                <span>Stock Bajo: <strong>{countLow}</strong></span>
                <span>Vencidos: <strong>{countExpired}</strong></span>
                <span>Por Vencer: <strong>{countExpiring}</strong></span>
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No hay productos en alerta para este filtro y línea seleccionada.
              </div>
            ) : groupMode === 'general' ? (
              renderTable(filteredItems)
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {groupedSections.map((group) => (
                  <div key={group.key} className="alert-line-group">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-100/80 dark:bg-slate-800/80 px-4 py-2 border-b border-slate-200 dark:border-slate-700">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {group.title}{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          ({group.entries.length} producto{group.entries.length === 1 ? '' : 's'})
                        </span>
                      </div>
                      <div className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                        Subtotal est.: {formatMoney(group.subtotal)}
                      </div>
                    </div>
                    {renderTable(group.entries)}
                  </div>
                ))}
              </div>
            )}

            {/* Firmas solo visibles al imprimir el documento */}
            <div className="hidden print:grid grid-cols-3 gap-6 border-t border-slate-300 px-6 pt-10 pb-4 text-center text-[11px]">
              <div className="border-t border-slate-600 pt-1">Encargado de Farmacia</div>
              <div className="border-t border-slate-600 pt-1">Proveedor / Preventista</div>
              <div className="border-t border-slate-600 pt-1">Recibido / Fecha</div>
            </div>
          </div>
        </div>

        {/* Footer de Acciones */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cerrar
          </button>

          <button
            type="button"
            disabled={checkedItems.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40"
          >
            <Printer className="h-4 w-4" />
            {printButtonLabel}
          </button>

          {canEditInventory && (
            <button
              type="button"
              disabled={checkedItems.length === 0}
              onClick={handleLoadStockDirectly}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
            >
              <PackageCheck className="h-4 w-4" />
              Cargar Stock ({checkedItems.length})
            </button>
          )}

          {canPurchase && (
            <button
              type="button"
              disabled={checkedItems.length === 0}
              onClick={() => {
                onCreatePurchaseFromAlerts(checkedItems.map((f) => f.med.id));
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
            >
              <ShoppingCart className="h-4 w-4" />
              Enviar a Compra
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
