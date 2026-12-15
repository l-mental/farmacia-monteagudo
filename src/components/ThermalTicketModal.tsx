import React, { useState } from 'react';
import { Printer, X, CheckCircle2, Ban } from 'lucide-react';
import { PharmacySettings, Sale } from '../types/pharmacy';
import { formatDateTime, formatMoney } from '../utils/formatters';

interface ThermalTicketModalProps {
  sale: Sale | null;
  settings: PharmacySettings;
  onClose: () => void;
  onNewSale?: () => void;
}

const paymentLabel: Record<Sale['paymentMethod'], string> = {
  efectivo: 'Efectivo (Bs)',
  tarjeta: 'Tarjeta Débito/Crédito',
  transferencia: 'Transferencia / QR Simple',
};

export const ThermalTicketModal: React.FC<ThermalTicketModalProps> = ({
  sale,
  settings,
  onClose,
  onNewSale,
}) => {
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>(settings.paperWidth);

  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
        {/* Header del Modal */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            {sale.status === 'emitida' ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Ban className="h-5 w-5 text-red-600 dark:text-red-400" />
            )}
            <div>
              <h2
                id="ticket-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Ticket Térmico · {sale.invoiceNumber}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {sale.status === 'anulada'
                  ? 'Comprobante anulado — Solo copia de respaldo'
                  : 'Listo para imprimir en impresora térmica'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Selector de ancho de papel */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-5 py-2.5">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Formato de rollo térmico
          </span>
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setPaperWidth('80mm')}
              className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                paperWidth === '80mm'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              80 mm (Estándar)
            </button>
            <button
              type="button"
              onClick={() => setPaperWidth('58mm')}
              className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                paperWidth === '58mm'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              58 mm (Compacto)
            </button>
          </div>
        </div>

        {/* Vista Previa del Ticket (Siempre papel blanco térmico) */}
        <div className="flex-1 overflow-y-auto bg-slate-100 dark:bg-slate-950 p-6 flex justify-center">
          <div
            id="thermal-ticket-printable"
            data-paper={paperWidth}
            className={`relative bg-white text-slate-950 font-mono shadow-sm border border-slate-300 ${
              paperWidth === '58mm' ? 'w-[240px] p-3 text-[10px]' : 'w-[320px] p-4 text-[11px]'
            } leading-snug`}
          >
            {sale.status === 'anulada' && (
              <div className="mb-2 border-2 border-dashed border-black py-1 text-center font-bold tracking-widest">
                *** FACTURA ANULADA ***
              </div>
            )}

            {/* Encabezado Farmacia */}
            <div className="text-center border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
              <div className="text-sm font-bold uppercase tracking-tight">{settings.name}</div>
              <div className="text-[10px]">{settings.legalName} · {settings.branchName}</div>
              <div className="text-[10px]">NIT: {settings.taxId}</div>
              <div className="text-[10px]">{settings.address}</div>
              <div className="text-[10px]">Tel: {settings.phone}</div>
            </div>

            {/* Datos de Factura */}
            <div className="border-b border-dashed border-slate-400 pb-2 mb-2 space-y-0.5 text-[10px]">
              <div className="flex justify-between">
                <span className="font-bold">FACTURA N°:</span>
                <span className="font-bold tabular-nums">{sale.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>FECHA:</span>
                <span className="tabular-nums">{formatDateTime(sale.date)}</span>
              </div>
              <div className="flex justify-between">
                <span>ATENDIDO POR:</span>
                <span className="truncate max-w-[165px] text-right">{sale.staffName}</span>
              </div>
              <div className="flex justify-between">
                <span>CLIENTE:</span>
                <span className="truncate max-w-[170px] text-right">{sale.customerName}</span>
              </div>
              {sale.customerDoc && sale.customerDoc !== '0' && (
                <div className="flex justify-between">
                  <span>CI / NIT:</span>
                  <span className="tabular-nums">{sale.customerDoc}</span>
                </div>
              )}
            </div>

            {/* Detalle de Productos */}
            <div className="border-b border-dashed border-slate-400 pb-2 mb-2">
              <div className="flex justify-between font-bold border-b border-slate-300 pb-1 mb-1 text-[10px]">
                <span>CANT · DESCRIPCIÓN</span>
                <span>TOTAL</span>
              </div>
              <div className="space-y-1.5">
                {sale.items.map((item, idx) => {
                  const lineGross = item.unitPrice * item.quantity;
                  const lineNet = lineGross * (1 - (item.discountPercent || 0) / 100);
                  return (
                    <div key={`${item.medicationId}-${item.sellBy}-${idx}`}>
                      <div className="font-semibold leading-tight">
                        {item.name} ({item.sellLabel})
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-700">
                        <span className="tabular-nums">
                          {item.quantity} x {formatMoney(item.unitPrice)}
                          {item.discountPercent > 0 ? ` (-${item.discountPercent}%)` : ''}
                        </span>
                        <span className="font-semibold tabular-nums text-slate-950">
                          {formatMoney(lineNet)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Totales */}
            <div className="border-b border-dashed border-slate-400 pb-2 mb-2 space-y-0.5 tabular-nums">
              <div className="flex justify-between">
                <span>SUBTOTAL:</span>
                <span>{formatMoney(sale.subtotal)}</span>
              </div>
              {sale.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span>DESCUENTO:</span>
                  <span>-{formatMoney(sale.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>IVA ({settings.taxRate}%):</span>
                <span>{formatMoney(sale.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-1 border-t border-slate-300 mt-1">
                <span>TOTAL BS:</span>
                <span>{formatMoney(sale.total)}</span>
              </div>
            </div>

            {/* Pago y Cambio */}
            <div className="border-b border-dashed border-slate-400 pb-2 mb-2.5 space-y-0.5 text-[10px] tabular-nums">
              <div className="flex justify-between">
                <span>MÉTODO DE PAGO:</span>
                <span>{paymentLabel[sale.paymentMethod]}</span>
              </div>
              <div className="flex justify-between">
                <span>RECIBIDO:</span>
                <span>{formatMoney(sale.amountPaid)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>CAMBIO:</span>
                <span>{formatMoney(sale.change)}</span>
              </div>
            </div>

            {sale.status === 'anulada' && sale.cancelReason && (
              <div className="mb-2.5 border border-black p-1.5 text-[10px]">
                <div className="font-bold">MOTIVO ANULACIÓN:</div>
                <div>{sale.cancelReason}</div>
                {sale.cancelledAt && (
                  <div className="mt-0.5">Fecha: {formatDateTime(sale.cancelledAt)}</div>
                )}
              </div>
            )}

            {/* Pie */}
            <div className="text-center text-[10px] space-y-1">
              <p>{settings.ticketFooter}</p>
              <div className="pt-1 font-bold tracking-widest">
                *{sale.invoiceNumber}*
              </div>
            </div>
          </div>
        </div>

        {/* Acciones del Modal */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3.5">
          {onNewSale && (
            <button
              type="button"
              onClick={onNewSale}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Continuar vendiendo
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-teal-800"
          >
            <Printer className="h-4 w-4" />
            Imprimir Ticket
          </button>
        </div>
      </div>
    </div>
  );
};
