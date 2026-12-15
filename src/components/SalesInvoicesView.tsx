import React, { useMemo, useState } from 'react';
import {
  Search,
  Printer,
  Ban,
  CheckCircle2,
  X,
  PlusCircle,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Sale } from '../types/pharmacy';
import { formatDateTime, formatMoney } from '../utils/formatters';

interface SalesInvoicesViewProps {
  sales: Sale[];
  canViewAll: boolean;
  canCancel: boolean;
  roleName: string;
  currentStaffName: string;
  onViewTicket: (sale: Sale) => void;
  onCancelInvoice: (saleId: string, reason: string) => void;
  onGoToPOS: () => void;
}

const CANCEL_PRESETS = [
  'Error en datos o productos del cliente',
  'Devolución inmediata en mostrador',
  'Cambio de método de pago',
  'Factura duplicada',
];

export const SalesInvoicesView: React.FC<SalesInvoicesViewProps> = ({
  sales,
  canViewAll,
  canCancel,
  roleName,
  currentStaffName,
  onViewTicket,
  onCancelInvoice,
  onGoToPOS,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'emitida' | 'anulada'>('all');
  const [cancellingSale, setCancellingSale] = useState<Sale | null>(null);
  const [cancelReason, setCancelReason] = useState(CANCEL_PRESETS[0]);

  const summary = useMemo(() => {
    const active = sales.filter((s) => s.status === 'emitida');
    const cancelled = sales.filter((s) => s.status === 'anulada');
    const totalRevenue = active.reduce((acc, s) => acc + s.total, 0);
    const avgTicket = active.length > 0 ? totalRevenue / active.length : 0;
    return {
      totalCount: sales.length,
      activeCount: active.length,
      cancelledCount: cancelled.length,
      totalRevenue,
      avgTicket,
    };
  }, [sales]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.customerDoc.toLowerCase().includes(q) ||
        s.staffName.toLowerCase().includes(q) ||
        s.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [sales, search, statusFilter]);

  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingSale) return;
    onCancelInvoice(cancellingSale.id, cancelReason.trim() || 'Anulación en caja');
    setCancellingSale(null);
  };

  const methodText: Record<Sale['paymentMethod'], string> = {
    efectivo: 'Efectivo (Bs)',
    tarjeta: 'Tarjeta',
    transferencia: 'QR / Transf.',
  };

  return (
    <div className="space-y-4">
      {/* Banner de visibilidad según rol */}
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
          canViewAll
            ? 'border-teal-200 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/30 text-teal-900 dark:text-teal-200'
            : 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
        }`}
      >
        <div className="flex items-center gap-2 font-medium">
          {canViewAll ? (
            <>
              <ShieldCheck className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <span>
                Rol {roleName}: visualizando todas las ventas realizadas en la farmacia (propias y del personal).
              </span>
            </>
          ) : (
            <>
              <UserCheck className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>
                Rol {roleName} ({currentStaffName}): por control interno solo se muestran las ventas que tú realizaste.
              </span>
            </>
          )}
        </div>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {canViewAll ? 'Total Cobrado Farmacia' : 'Tus Ventas Cobradas'}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-teal-700 dark:text-teal-400">
            {formatMoney(summary.totalRevenue)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {summary.activeCount} facturas válidas
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ticket Promedio
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatMoney(summary.avgTicket)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Por venta emitida
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Facturas Emitidas
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {summary.activeCount}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Stock descontado
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Facturas Anuladas
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
            {summary.cancelledCount}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Stock reintegrado
          </div>
        </div>
      </div>

      {/* Tabla */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 p-4">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por folio, cliente o producto..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'emitida', label: 'Emitidas' },
                  { id: 'anulada', label: 'Anuladas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToPOS}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-teal-800"
          >
            <PlusCircle className="h-4 w-4" />
            Nueva Venta
          </button>
        </div>

        {/* Vista Móvil */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No hay facturas para mostrar.
            </div>
          ) : (
            filtered.map((sale) => (
              <div
                key={sale.id}
                className={`p-4 space-y-2.5 ${
                  sale.status === 'anulada' ? 'bg-red-50/25 dark:bg-red-950/20' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                      {sale.invoiceNumber}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {formatDateTime(sale.date)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`font-mono text-sm font-bold tabular-nums ${
                        sale.status === 'anulada'
                          ? 'line-through text-slate-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatMoney(sale.total)}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {methodText[sale.paymentMethod]}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-700 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {sale.customerName}
                  </span>{' '}
                  · CI/NIT {sale.customerDoc || 'S/D'} · Atendió: {sale.staffName}
                </div>

                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 space-y-0.5">
                  {sale.items.map((item, idx) => (
                    <div key={idx} className="truncate">
                      <span className="font-mono font-semibold">{item.quantity}x</span>{' '}
                      {item.name} ({item.sellLabel})
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  {sale.status === 'emitida' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Emitida
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                      <Ban className="h-3.5 w-3.5" />
                      Anulada
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onViewTicket(sale)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Ticket
                    </button>
                    {sale.status === 'emitida' && canCancel && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancellingSale(sale);
                          setCancelReason(CANCEL_PRESETS[0]);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap"
                      >
                        <Ban className="h-3.5 w-3.5" />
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
                <th className="px-4 py-3">Folio y Fecha</th>
                <th className="px-4 py-3">Cliente y Operador</th>
                <th className="px-4 py-3">Detalle de Productos</th>
                <th className="px-4 py-3">Pago y Estado</th>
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
                    No hay facturas para mostrar.
                  </td>
                </tr>
              ) : (
                filtered.map((sale) => (
                  <tr
                    key={sale.id}
                    className={`transition-colors ${
                      sale.status === 'anulada'
                        ? 'bg-red-50/25 dark:bg-red-950/20 hover:bg-red-50/40'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-4 py-3 align-top">
                      <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                        {sale.invoiceNumber}
                      </div>
                      <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatDateTime(sale.date)}
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {sale.customerName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        CI/NIT: {sale.customerDoc || 'S/D'} · {sale.staffName}
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top">
                      <div className="space-y-0.5 text-xs text-slate-700 dark:text-slate-300">
                        {sale.items.map((item, idx) => (
                          <div key={idx} className="truncate max-w-[270px]">
                            <span className="font-mono font-semibold">{item.quantity}x</span>{' '}
                            {item.name} ({item.sellLabel})
                          </div>
                        ))}
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top">
                      <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {methodText[sale.paymentMethod]}
                      </div>
                      {sale.status === 'emitida' ? (
                        <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Emitida
                        </div>
                      ) : (
                        <div className="mt-1">
                          <div className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                            <Ban className="h-3.5 w-3.5" />
                            Anulada
                          </div>
                          {sale.cancelReason && (
                            <div className="mt-0.5 max-w-[200px] truncate text-[11px] text-red-600 dark:text-red-400">
                              {sale.cancelReason}
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 align-top text-right font-mono tabular-nums">
                      <div
                        className={`text-sm font-bold ${
                          sale.status === 'anulada'
                            ? 'line-through text-slate-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {formatMoney(sale.total)}
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewTicket(sale)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Ticket
                        </button>
                        {sale.status === 'emitida' && canCancel && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancellingSale(sale);
                              setCancelReason(CANCEL_PRESETS[0]);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap hover:bg-red-100"
                          >
                            <Ban className="h-3.5 w-3.5" />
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

      {/* Modal Anulación */}
      {cancellingSale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmCancel}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Anular Factura {cancellingSale.invoiceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setCancellingSale(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-300">
                Al confirmar la anulación de{' '}
                <span className="font-mono font-bold">
                  {formatMoney(cancellingSale.total)}
                </span>
                , las cajas o unidades de esta venta serán devueltas al inventario.
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Motivo de anulación
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {CANCEL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCancelReason(preset)}
                      className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                        cancelReason === preset
                          ? 'border-red-500 bg-red-50 dark:bg-red-950/50 font-medium text-red-800 dark:text-red-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3">
              <button
                type="button"
                onClick={() => setCancellingSale(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Volver
              </button>
              <button
                type="submit"
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Confirmar Anulación
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
