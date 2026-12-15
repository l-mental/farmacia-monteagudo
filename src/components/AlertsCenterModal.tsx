import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Printer,
  ShoppingCart,
  X,
  Clock,
  AlertTriangle,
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
  getExpiryStatus,
  getStockStatus,
} from '../utils/formatters';

export interface AlertItemEntry {
  med: Medication;
  stockInfo: { status: StockStatus; label: string };
  expiryInfo: { status: ExpiryStatus; days: number; label: string };
  hasStockIssue: boolean;
  hasExpiryIssue: boolean;
  suggestedPacks: number;
  suggestedLabel: string;
  estimatedCost: number;
}

interface AlertsCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  medications: Medication[];
  suppliers: Supplier[];
  settings: PharmacySettings;
  alertConfig: AlertConfig;
  canPurchase: boolean;
  onUpdateAlertConfig: (cfg: AlertConfig) => void;
  onTestDesktopNotification: () => void;
  onCreatePurchaseFromAlerts: (medIds: string[]) => void;
}

type AlertFilterTab = 'all' | 'stock' | 'expired' | 'expiring';

export const AlertsCenterModal: React.FC<AlertsCenterModalProps> = ({
  isOpen,
  onClose,
  medications,
  suppliers,
  settings,
  alertConfig,
  canPurchase,
  onUpdateAlertConfig,
  onTestDesktopNotification,
  onCreatePurchaseFromAlerts,
}) => {
  const [filterTab, setFilterTab] = useState<AlertFilterTab>('all');
  const [permState, setPermState] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const items = useMemo<AlertItemEntry[]>(() => {
    return medications
      .map((med) => {
        const stockInfo = getStockStatus(med);
        const expiryInfo = getExpiryStatus(med.expiryDate);
        const hasStockIssue = stockInfo.status === 'agotado' || stockInfo.status === 'bajo';
        const hasExpiryIssue =
          expiryInfo.status === 'vencido' ||
          expiryInfo.status === 'critico' ||
          expiryInfo.status === 'proximo';
        if (!hasStockIssue && !hasExpiryIssue) return null;

        // Cálculo sugerido para comprar: llegar al doble del mínimo (o reemplazar vencidos)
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
          hasStockIssue,
          hasExpiryIssue,
          suggestedPacks,
          suggestedLabel,
          estimatedCost,
        };
      })
      .filter((x): x is AlertItemEntry => x !== null);
  }, [medications]);

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (filterTab === 'stock') return it.hasStockIssue;
      if (filterTab === 'expired') return it.expiryInfo.status === 'vencido';
      if (filterTab === 'expiring')
        return (
          it.expiryInfo.status === 'critico' || it.expiryInfo.status === 'proximo'
        );
      return true;
    });
  }, [items, filterTab]);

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

  const totalEstimatedRestock = filteredItems.reduce(
    (acc, it) => acc + it.estimatedCost,
    0
  );

  const handlePrintReport = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alerts-center-title"
    >
      <div className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <h2
                id="alerts-center-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                Centro de Alertas, Notificaciones PC y Reposición
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configura avisos en tu computadora y genera/imprime la lista de productos para comprar.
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
                    Estado del navegador:{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {permState === 'granted'
                        ? 'Permitidas'
                        : permState === 'denied'
                        ? 'Bloqueadas en el navegador'
                        : permState === 'unsupported'
                        ? 'No soportado en este navegador'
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

            {/* Frecuencia en horas + qué eventos alertar */}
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
                    Stock bajo / nulo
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

          {/* Filtros de Lista de Reposición */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {(
                [
                  { id: 'all', label: `Todos (${items.length})` },
                  {
                    id: 'stock',
                    label: `Stock Bajo / Nulo (${items.filter((i) => i.hasStockIssue).length})`,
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
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              Inversión estimada para reposición:{' '}
              <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                {formatMoney(totalEstimatedRestock)}
              </span>
            </div>
          </div>

          {/* Área Imprimible de Reposición */}
          <div
            id="alerts-report-printable"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
          >
            {/* Encabezado visible principalmente al imprimir */}
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {settings.name} · Lista de Reposición y Productos Críticos
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Generado el {formatDateTime(new Date().toISOString())} · {filteredItems.length} productos
                </div>
              </div>
              <div className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                Est. Compra: {formatMoney(totalEstimatedRestock)}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No hay productos en alerta para este filtro.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 font-semibold text-slate-600 dark:text-slate-300">
                      <th className="px-3.5 py-2.5">Código y Medicamento</th>
                      <th className="px-3.5 py-2.5">Stock Actual</th>
                      <th className="px-3.5 py-2.5">Vencimiento</th>
                      <th className="px-3.5 py-2.5">Proveedor</th>
                      <th className="px-3.5 py-2.5">Sugerido Comprar</th>
                      <th className="px-3.5 py-2.5 text-right">Costo Est.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredItems.map((it) => (
                      <tr key={it.med.id}>
                        <td className="px-3.5 py-2.5">
                          <div className="font-mono text-[11px] text-slate-500">
                            {it.med.code}
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {it.med.name}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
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
                        <td className="px-3.5 py-2.5 font-mono">
                          <div
                            className={`font-semibold ${
                              it.expiryInfo.status === 'vencido'
                                ? 'text-red-600 dark:text-red-400'
                                : it.expiryInfo.status !== 'vigente'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {formatDate(it.med.expiryDate)}
                          </div>
                          <div className="text-[11px]">{it.expiryInfo.label}</div>
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                          {getSupplierName(it.med.supplierId)}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono font-semibold text-teal-700 dark:text-teal-400">
                          {it.suggestedLabel}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatMoney(it.estimatedCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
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
            disabled={filteredItems.length === 0}
            onClick={handlePrintReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40"
          >
            <Printer className="h-4 w-4" />
            Imprimir Lista para Comprar
          </button>

          {canPurchase && (
            <button
              type="button"
              disabled={filteredItems.length === 0}
              onClick={() => {
                onCreatePurchaseFromAlerts(filteredItems.map((f) => f.med.id));
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
            >
              <ShoppingCart className="h-4 w-4" />
              Cargar en Nueva Compra
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
