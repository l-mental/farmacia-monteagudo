import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  CheckCircle2,
  Clock,
  Ban,
  X,
} from 'lucide-react';
import {
  Medication,
  PaymentMethod,
  Purchase,
  PurchaseItem,
  SellUnitType,
  Supplier,
} from '../types/pharmacy';
import {
  addDaysISO,
  formatDate,
  formatMoney,
  formatStockDisplay,
  getTodayISO,
} from '../utils/formatters';

interface PurchasesViewProps {
  purchases: Purchase[];
  suppliers: Supplier[];
  medications: Medication[];
  preselectedSupplierId?: string | null;
  preselectedMedId?: string | null;
  preselectedMedIds?: string[] | null;
  onClearPreselect?: () => void;
  onRegisterPurchase: (data: {
    supplierId: string;
    supplierInvoice: string;
    paymentMethod: PaymentMethod | 'credito';
    items: PurchaseItem[];
    notes: string;
  }) => void;
  onMarkPurchasePaid: (purchaseId: string) => void;
  onCancelPurchase: (purchaseId: string) => void;
}

export const PurchasesView: React.FC<PurchasesViewProps> = ({
  purchases,
  suppliers,
  medications,
  preselectedSupplierId,
  preselectedMedId,
  preselectedMedIds,
  onClearPreselect,
  onRegisterPurchase,
  onMarkPurchasePaid,
  onCancelPurchase,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pagada' | 'pendiente' | 'anulada'>('all');
  const [showNewModal, setShowNewModal] = useState(false);

  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [supplierInvoice, setSupplierInvoice] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | 'credito'>('transferencia');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [pickMedId, setPickMedId] = useState(medications[0]?.id || '');

  useEffect(() => {
    if (preselectedSupplierId || preselectedMedId || (preselectedMedIds && preselectedMedIds.length > 0)) {
      if (preselectedSupplierId) {
        setSupplierId(preselectedSupplierId);
      }

      const idsToLoad =
        preselectedMedIds && preselectedMedIds.length > 0
          ? preselectedMedIds
          : preselectedMedId
          ? [preselectedMedId]
          : [];

      if (idsToLoad.length > 0) {
        const builtItems: PurchaseItem[] = [];
        idsToLoad.forEach((id, idx) => {
          const med = medications.find((m) => m.id === id);
          if (!med) return;
          if (idx === 0 && med.supplierId && !preselectedSupplierId) {
            setSupplierId(med.supplierId);
          }
          const isBox = med.presentationMode === 'caja_y_unidad' && med.unitsPerBox > 1;
          const targetUnits = Math.max(med.minStock * 2, isBox ? med.unitsPerBox : 5);
          const missingUnits = Math.max(isBox ? med.unitsPerBox : 5, targetUnits - med.stock);
          const suggestedQty = isBox
            ? Math.max(1, Math.ceil(missingUnits / med.unitsPerBox))
            : Math.max(1, missingUnits);

          builtItems.push({
            medicationId: med.id,
            name: med.name,
            code: med.code,
            buyBy: isBox ? 'box' : 'unit',
            unitsPerPack: isBox ? med.unitsPerBox : 1,
            quantity: suggestedQty,
            unitCost: isBox ? med.boxCostPrice : med.costPrice,
            batchNumber: `LOT-${new Date().getFullYear().toString().slice(-2)}N${idx + 1}`,
            expiryDate: addDaysISO(365),
          });
        });
        if (builtItems.length > 0) {
          setItems(builtItems);
          if (idsToLoad.length > 1) {
            setNotes('Reposición generada desde Centro de Alertas');
          }
        }
      }
      setShowNewModal(true);
      onClearPreselect?.();
    }
  }, [preselectedSupplierId, preselectedMedId, preselectedMedIds, medications, onClearPreselect]);

  const summary = useMemo(() => {
    const valid = purchases.filter((p) => p.status !== 'anulada');
    const paidTotal = valid
      .filter((p) => p.status === 'pagada')
      .reduce((acc, p) => acc + p.total, 0);
    const pendingTotal = valid
      .filter((p) => p.status === 'pendiente')
      .reduce((acc, p) => acc + p.total, 0);
    return {
      count: valid.length,
      paidTotal,
      pendingTotal,
    };
  }, [purchases]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.purchaseNumber.toLowerCase().includes(q) ||
        p.supplierInvoice.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q) ||
        p.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [purchases, search, statusFilter]);

  const addPurchaseLine = () => {
    const med = medications.find((m) => m.id === pickMedId);
    if (!med) return;
    const isBox = med.presentationMode === 'caja_y_unidad' && med.unitsPerBox > 1;
    setItems((prev) => [
      ...prev,
      {
        medicationId: med.id,
        name: med.name,
        code: med.code,
        buyBy: isBox ? 'box' : 'unit',
        unitsPerPack: isBox ? med.unitsPerBox : 1,
        quantity: isBox ? 2 : 10,
        unitCost: isBox ? med.boxCostPrice : med.costPrice,
        batchNumber: `LOT-${new Date().getFullYear().toString().slice(-2)}R${prev.length + 1}`,
        expiryDate: addDaysISO(365),
      },
    ]);
  };

  const updateLine = (index: number, patch: Partial<PurchaseItem>) => {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const switchLineBuyBy = (index: number, buyBy: SellUnitType) => {
    const line = items[index];
    const med = medications.find((m) => m.id === line.medicationId);
    if (!med) return;
    const isBox = buyBy === 'box' && med.presentationMode === 'caja_y_unidad' && med.unitsPerBox > 1;
    updateLine(index, {
      buyBy: isBox ? 'box' : 'unit',
      unitsPerPack: isBox ? med.unitsPerBox : 1,
      unitCost: isBox ? med.boxCostPrice : med.costPrice,
    });
  };

  const removeLine = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const purchaseTotal = items.reduce(
    (acc, i) => acc + (Number(i.quantity) || 0) * (Number(i.unitCost) || 0),
    0
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || items.length === 0) return;
    onRegisterPurchase({
      supplierId,
      supplierInvoice: supplierInvoice.trim() || `PROV-${Date.now().toString().slice(-6)}`,
      paymentMethod,
      items,
      notes,
    });
    setShowNewModal(false);
    setItems([]);
    setSupplierInvoice('');
    setNotes('');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Compras Registradas
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.count}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Ingresos válidos a stock
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Pagado
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(summary.paidTotal)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Facturas canceladas
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Cuentas por Pagar (Crédito)
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {formatMoney(summary.pendingTotal)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Pendiente a proveedores
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 p-4">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar compra, factura proveedor o medicamento..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'pagada', label: 'Pagadas' },
                  { id: 'pendiente', label: 'A Crédito / Pendiente' },
                  { id: 'anulada', label: 'Anuladas' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStatusFilter(t.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    statusFilter === t.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!supplierId && suppliers[0]) setSupplierId(suppliers[0].id);
              if (!pickMedId && medications[0]) setPickMedId(medications[0].id);
              setShowNewModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Nueva Compra
          </button>
        </div>

        {/* Vista Móvil */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No hay compras registradas con este filtro.
            </div>
          ) : (
            filtered.map((p) => (
              <div key={p.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                      {p.purchaseNumber}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {formatDate(p.date)} · Fact: {p.supplierInvoice}
                    </div>
                  </div>
                  <div className="text-right font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(p.total)}
                  </div>
                </div>

                <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {p.supplierName}
                </div>

                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 space-y-0.5">
                  {p.items.map((i, idx) => (
                    <div key={idx}>
                      <span className="font-mono font-semibold">
                        {i.quantity} {i.buyBy === 'box' ? `caja(s) x${i.unitsPerPack}` : 'u.'}
                      </span>{' '}
                      · {i.name}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div>
                    {p.status === 'pagada' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Pagada
                      </span>
                    ) : p.status === 'pendiente' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                        <Clock className="h-3.5 w-3.5" />
                        Pendiente (Crédito)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                        <Ban className="h-3.5 w-3.5" />
                        Anulada
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {p.status === 'pendiente' && (
                      <button
                        type="button"
                        onClick={() => onMarkPurchasePaid(p.id)}
                        className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 whitespace-nowrap"
                      >
                        Marcar Pagada
                      </button>
                    )}
                    {p.status !== 'anulada' && (
                      <button
                        type="button"
                        onClick={() => onCancelPurchase(p.id)}
                        className="rounded-lg border border-red-200 dark:border-red-900 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap"
                      >
                        Anular
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Vista Escritorio */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="px-4 py-3">Orden y Fecha</th>
                <th className="px-4 py-3">Proveedor y Factura</th>
                <th className="px-4 py-3">Productos Ingresados</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Total (Bs)</th>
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
                    No hay compras registradas con este filtro.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 align-top">
                      <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                        {p.purchaseNumber}
                      </div>
                      <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatDate(p.date)}
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {p.supplierName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        Fact: {p.supplierInvoice}
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top">
                      <div className="space-y-0.5 text-xs text-slate-700 dark:text-slate-300">
                        {p.items.map((i, idx) => (
                          <div key={idx}>
                            <span className="font-mono font-semibold">
                              {i.quantity} {i.buyBy === 'box' ? `caja(s) x${i.unitsPerPack}` : 'u.'}
                            </span>{' '}
                            · {i.name}{' '}
                            <span className="text-slate-400 font-mono">
                              (Vence {formatDate(i.expiryDate)})
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top">
                      {p.status === 'pagada' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pagada
                        </span>
                      ) : p.status === 'pendiente' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                          <Clock className="h-3.5 w-3.5" />
                          Pendiente (Crédito)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                          <Ban className="h-3.5 w-3.5" />
                          Anulada
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 align-top text-right font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatMoney(p.total)}
                    </td>

                    <td className="px-4 py-3 align-top text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {p.status === 'pendiente' && (
                          <button
                            type="button"
                            onClick={() => onMarkPurchasePaid(p.id)}
                            className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 whitespace-nowrap hover:bg-emerald-100"
                          >
                            Marcar Pagada
                          </button>
                        )}
                        {p.status !== 'anulada' && (
                          <button
                            type="button"
                            onClick={() => onCancelPurchase(p.id)}
                            className="rounded-lg border border-red-200 dark:border-red-900 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap hover:bg-red-50 dark:hover:bg-red-950/40"
                          >
                            Anular
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Nueva Compra */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Registrar Compra a Proveedor
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Elige si compras por Caja o por Unidad; el sistema suma el stock exacto automáticamente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Proveedor *
                  </label>
                  <select
                    required
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    N° Factura del Proveedor
                  </label>
                  <input
                    type="text"
                    value={supplierInvoice}
                    onChange={(e) => setSupplierInvoice(e.target.value)}
                    placeholder="001-002-0048900"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Condición de Pago
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod | 'credito')
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                  >
                    <option value="transferencia">Pagada (Transferencia / QR)</option>
                    <option value="efectivo">Pagada (Efectivo Bs)</option>
                    <option value="tarjeta">Pagada (Tarjeta)</option>
                    <option value="credito">Crédito / Cuenta por pagar</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5">
                <div className="flex-1 min-w-[220px]">
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Agregar medicamento a la compra
                  </label>
                  <select
                    value={pickMedId}
                    onChange={(e) => setPickMedId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                  >
                    {medications.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.code} · {m.name} (Stock: {formatStockDisplay(m)})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={addPurchaseLine}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-teal-700 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap hover:bg-teal-700"
                >
                  <Plus className="h-4 w-4" />
                  Agregar ítem
                </button>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-semibold text-slate-600 dark:text-slate-300">
                      <th className="px-3 py-2.5">Producto</th>
                      <th className="px-3 py-2.5">Tipo Compra</th>
                      <th className="px-3 py-2.5 w-20">Cant.</th>
                      <th className="px-3 py-2.5 w-24">Costo (Bs)</th>
                      <th className="px-3 py-2.5 w-28">Lote</th>
                      <th className="px-3 py-2.5 w-32">Vencimiento</th>
                      <th className="px-3 py-2.5 text-right">Subtotal</th>
                      <th className="px-3 py-2.5 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                          Selecciona un medicamento arriba y presiona "Agregar ítem".
                        </td>
                      </tr>
                    ) : (
                      items.map((item, idx) => {
                        const med = medications.find((m) => m.id === item.medicationId);
                        const supportsBox =
                          med && med.presentationMode === 'caja_y_unidad' && med.unitsPerBox > 1;
                        return (
                          <tr key={`${item.medicationId}-${idx}`}>
                            <td className="px-3 py-2">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {item.name}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500">
                                +{item.quantity * item.unitsPerPack} u. al stock
                              </div>
                            </td>
                            <td className="px-3 py-2">
                              {supportsBox ? (
                                <select
                                  value={item.buyBy}
                                  onChange={(e) =>
                                    switchLineBuyBy(idx, e.target.value as SellUnitType)
                                  }
                                  className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                                >
                                  <option value="box">Caja (x{med.unitsPerBox})</option>
                                  <option value="unit">Unidad</option>
                                </select>
                              ) : (
                                <span className="text-slate-500">Unidad</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) =>
                                  updateLine(idx, {
                                    quantity: Math.max(1, Number(e.target.value) || 1),
                                  })
                                }
                                className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitCost}
                                onChange={(e) =>
                                  updateLine(idx, {
                                    unitCost: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={item.batchNumber}
                                onChange={(e) =>
                                  updateLine(idx, { batchNumber: e.target.value })
                                }
                                className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="date"
                                required
                                min={getTodayISO()}
                                value={item.expiryDate}
                                onChange={(e) =>
                                  updateLine(idx, { expiryDate: e.target.value })
                                }
                                className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-xs"
                              />
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                              {formatMoney(item.quantity * item.unitCost)}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => removeLine(idx)}
                                className="text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Observaciones
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. Recepción conforme..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-6 py-3.5">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 mr-2">
                  Total Compra:
                </span>
                <span className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatMoney(purchaseTotal)}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={items.length === 0}
                  className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:bg-slate-300 dark:disabled:bg-slate-700"
                >
                  Confirmar Compra e Ingresar Stock
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
