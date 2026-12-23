import React from 'react';
import {
  X,
  Stethoscope,
  Calendar,
  AlertTriangle,
  Thermometer,
  MapPin,
  ShieldAlert,
  Plus,
} from 'lucide-react';
import { Medication, SellUnitType } from '../types/pharmacy';
import {
  formatDate,
  formatMoney,
  formatStockDisplay,
  getAllExpiryEntries,
  getMostUrgentExpiry,
  getStockStatus,
  isAllExpiriesExpired,
} from '../utils/formatters';
import { ProductThumbnail } from './ProductThumbnail';

interface MedicalDetailModalProps {
  medication: Medication | null;
  onClose: () => void;
  onAddToCart?: (med: Medication, sellBy: SellUnitType) => void;
  remainingUnits?: number;
}

export const MedicalDetailModal: React.FC<MedicalDetailModalProps> = ({
  medication,
  onClose,
  onAddToCart,
  remainingUnits,
}) => {
  if (!medication) return null;

  const allExpiries = getAllExpiryEntries(medication);
  const expiry = getMostUrgentExpiry(medication);
  const allExpired = isAllExpiriesExpired(medication);
  const stockInfo = getStockStatus(medication);
  const available = remainingUnits !== undefined ? remainingUnits : medication.stock;
  const isBoxAndUnit =
    medication.presentationMode === 'caja_y_unidad' && medication.unitsPerBox > 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="med-detail-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-start gap-3.5 min-w-0 pr-2">
            <ProductThumbnail
              src={medication.imageUrl}
              alt={medication.name}
              size="lg"
              isBox={isBoxAndUnit}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                  {medication.code}
                </span>
                <span aria-hidden="true">·</span>
                <span>{medication.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-teal-700 dark:text-teal-400">
                  Lab. {medication.laboratory}
                </span>
              </div>
              <h2
                id="med-detail-title"
                className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100"
              >
                {medication.name}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Principio activo:{' '}
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {medication.genericName}
                </span>{' '}
                · {medication.concentration} · {medication.dosageForm}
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Stock Actual</div>
              <div
                className={`mt-1 text-sm font-bold font-mono tabular-nums ${
                  stockInfo.status === 'agotado'
                    ? 'text-red-600 dark:text-red-400'
                    : stockInfo.status === 'bajo'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {formatStockDisplay(medication)}
              </div>
              <div
                className={`mt-0.5 text-xs font-medium ${
                  stockInfo.status === 'agotado'
                    ? 'text-red-600 dark:text-red-400'
                    : stockInfo.status === 'bajo'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {stockInfo.label} (mín {medication.minStock} u.)
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Precios Venta</div>
              {isBoxAndUnit ? (
                <>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    Caja: {formatMoney(medication.boxSalePrice)}
                  </div>
                  <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    Unidad: {formatMoney(medication.salePrice)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-teal-700 dark:text-teal-400 font-medium">
                    1 caja = {medication.unitsPerBox} {medication.unitLabel}(s)
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-1 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(medication.salePrice)}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Por {medication.unitLabel} · Costo {formatMoney(medication.costPrice)}
                  </div>
                </>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Condición de Venta
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {medication.controlled
                  ? 'Controlado'
                  : medication.requiresPrescription
                  ? 'Con Receta'
                  : 'Venta Libre'}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isBoxAndUnit
                  ? `Caja x${medication.unitsPerBox} o Unidad`
                  : 'Solo por Unidad'}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Ubicación</div>
              <div className="mt-1 flex items-center gap-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <MapPin className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                <span>{medication.location}</span>
              </div>
              <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                {medication.barcode}
              </div>
            </div>
          </div>

          {/* Fechas Importantes (hasta 3 fechas de vencimiento) */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                <span>Fechas de Vencimiento y Lotes ({allExpiries.length})</span>
              </div>
              <div className="flex items-center gap-3 text-xs font-normal text-slate-500 dark:text-slate-400 font-mono">
                <span>Fab: {formatDate(medication.manufactureDate)}</span>
                <span>Ing: {formatDate(medication.lastRestockDate)}</span>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {allExpiries.map((exp) => (
                <div
                  key={exp.slot}
                  className={`rounded-lg border p-3 ${
                    exp.status === 'vencido'
                      ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40'
                      : exp.status === 'critico' || exp.status === 'proximo'
                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {exp.label}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      Lote: {exp.batchNumber}
                    </span>
                  </div>
                  <div
                    className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                      exp.status === 'vencido'
                        ? 'text-red-700 dark:text-red-400'
                        : exp.status === 'critico' || exp.status === 'proximo'
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {formatDate(exp.date)}
                  </div>
                  <div
                    className={`mt-0.5 text-xs font-medium ${
                      exp.status === 'vencido'
                        ? 'text-red-700 dark:text-red-400'
                        : exp.status === 'critico' || exp.status === 'proximo'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {exp.statusLabel}
                  </div>
                </div>
              ))}
            </div>
            {expiry.status === 'vencido' && !allExpired && (
              <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                Aviso: uno de los lotes está vencido, pero existen otros lotes vigentes disponibles. Verifica el lote físico antes de entregar.
              </p>
            )}
          </div>

          {/* Apartado Médico */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Stethoscope className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <span>Apartado Médico y Guía Farmacológica</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Indicaciones Terapéuticas
                </div>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {medication.indications || 'Sin indicaciones registradas.'}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Posología y Dosis Usual
                </div>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {medication.usualDosage || 'Según indicación médica.'}
                </p>
              </div>

              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/25 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-red-800 dark:text-red-300 mb-1">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Contraindicaciones y Advertencias</span>
                </div>
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {medication.contraindications || 'Ninguna especificada.'}
                </p>
              </div>

              <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/25 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300 mb-1">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Interacciones Medicamentosas</span>
                </div>
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {medication.interactions || 'Sin interacciones mayores reportadas.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-sm text-slate-700 dark:text-slate-300">
              <Thermometer className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  Almacenamiento:
                </span>{' '}
                {medication.storageCondition || 'Lugar fresco y seco'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cerrar
          </button>
          {onAddToCart && isBoxAndUnit && (
            <button
              type="button"
              disabled={available < medication.unitsPerBox || allExpired}
              onClick={() => {
                onAddToCart(medication, 'box');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Agregar Caja x{medication.unitsPerBox} ({formatMoney(medication.boxSalePrice)})
            </button>
          )}
          {onAddToCart && (
            <button
              type="button"
              disabled={available < 1 || allExpired}
              onClick={() => {
                onAddToCart(medication, 'unit');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
            >
              <Plus className="h-4 w-4" />
              Agregar Unidad ({formatMoney(medication.salePrice)})
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
