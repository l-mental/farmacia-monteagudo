import { CartItem, Medication, Sale, SalesPeriodKey } from '../types/pharmacy';

export function formatMoney(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return `Bs ${value.toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function daysUntilExpiry(expiryDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(exp.getTime())) return 999;
  const diffMs = exp.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export type ExpiryStatus = 'vencido' | 'critico' | 'proximo' | 'vigente';

export function getExpiryStatus(expiryDate: string): {
  status: ExpiryStatus;
  days: number;
  label: string;
} {
  const days = daysUntilExpiry(expiryDate);
  if (days < 0) {
    return {
      status: 'vencido',
      days,
      label: `Vencido (${Math.abs(days)}d)`,
    };
  }
  if (days <= 30) {
    return {
      status: 'critico',
      days,
      label: `Vence en ${days}d`,
    };
  }
  if (days <= 90) {
    return {
      status: 'proximo',
      days,
      label: `Vence en ${days}d`,
    };
  }
  return {
    status: 'vigente',
    days,
    label: 'Vigente',
  };
}

export interface ExpiryEntry {
  slot: 1 | 2 | 3;
  label: string;
  date: string;
  batchNumber: string;
  status: ExpiryStatus;
  days: number;
  statusLabel: string;
}

/**
 * Devuelve las hasta 3 fechas de vencimiento configuradas en el producto.
 */
export function getAllExpiryEntries(med: Medication): ExpiryEntry[] {
  const raw: Array<{
    slot: 1 | 2 | 3;
    label: string;
    date?: string;
    batchNumber?: string;
  }> = [
    {
      slot: 1,
      label: (med.expiryLabel1 || '').trim() || 'Lote 1',
      date: med.expiryDate,
      batchNumber: med.batchNumber,
    },
    {
      slot: 2,
      label: (med.expiryLabel2 || '').trim() || 'Lote 2',
      date: med.expiryDate2,
      batchNumber: med.batchNumber2,
    },
    {
      slot: 3,
      label: (med.expiryLabel3 || '').trim() || 'Lote 3',
      date: med.expiryDate3,
      batchNumber: med.batchNumber3,
    },
  ];

  const entries: ExpiryEntry[] = [];
  for (const r of raw) {
    const cleanDate = (r.date || '').trim();
    if (!cleanDate) continue;
    const st = getExpiryStatus(cleanDate);
    entries.push({
      slot: r.slot,
      label: r.label,
      date: cleanDate,
      batchNumber: (r.batchNumber || '').trim() || '—',
      status: st.status,
      days: st.days,
      statusLabel: st.label,
    });
  }
  return entries;
}

/**
 * Devuelve la fecha de vencimiento más urgente (más próxima o vencida) entre las 3 fechas.
 */
export function getMostUrgentExpiry(med: Medication): ExpiryEntry {
  const entries = getAllExpiryEntries(med);
  if (entries.length === 0) {
    const st = getExpiryStatus(med.expiryDate);
    return {
      slot: 1,
      label: 'Lote 1',
      date: med.expiryDate,
      batchNumber: med.batchNumber || '—',
      status: st.status,
      days: st.days,
      statusLabel: st.label,
    };
  }
  return entries.reduce((worst, cur) => (cur.days < worst.days ? cur : worst), entries[0]);
}

/**
 * Retorna true solo si TODAS las fechas de vencimiento registradas están vencidas.
 */
export function isAllExpiriesExpired(med: Medication): boolean {
  const entries = getAllExpiryEntries(med);
  if (entries.length === 0) return getExpiryStatus(med.expiryDate).status === 'vencido';
  return entries.every((e) => e.status === 'vencido');
}

export type StockStatus = 'agotado' | 'bajo' | 'optimo';

export function getStockStatus(med: Pick<Medication, 'stock' | 'minStock'>): {
  status: StockStatus;
  label: string;
} {
  if (med.stock <= 0) {
    return { status: 'agotado', label: 'Agotado' };
  }
  if (med.stock <= med.minStock) {
    return { status: 'bajo', label: 'Stock bajo' };
  }
  return { status: 'optimo', label: 'Disponible' };
}

/**
 * Formatea el stock mostrando cajas y unidades restantes cuando el producto es por caja y unidad.
 */
export function formatStockDisplay(med: Medication): string {
  if (med.presentationMode === 'unidad' || med.unitsPerBox <= 1) {
    return `${med.stock} ${med.unitLabel}${med.stock === 1 ? '' : 's'}`;
  }
  const boxes = Math.floor(med.stock / med.unitsPerBox);
  const loose = med.stock % med.unitsPerBox;
  if (boxes > 0 && loose > 0) {
    return `${boxes} ${med.boxLabel}${boxes === 1 ? '' : 's'} + ${loose} u. (${med.stock} total)`;
  }
  if (boxes > 0) {
    return `${boxes} ${med.boxLabel}${boxes === 1 ? '' : 's'} (${med.stock} u.)`;
  }
  return `${loose} u. sueltas`;
}

/**
 * Convierte una cantidad de unidades base a texto equivalente en cajas + unidades sueltas.
 */
export function formatBoxEquivalent(
  units: number,
  unitsPerBox: number,
  boxLabel = 'caja',
  unitLabel = 'unidad'
): string {
  const safeUnits = Math.max(0, Math.floor(Number(units) || 0));
  const safePerBox = Math.max(1, Math.floor(Number(unitsPerBox) || 1));
  if (safePerBox <= 1) {
    return `${safeUnits} ${unitLabel}${safeUnits === 1 ? '' : 's'}`;
  }
  const boxes = Math.floor(safeUnits / safePerBox);
  const loose = safeUnits % safePerBox;
  const bWord = `${boxes} ${boxLabel}${boxes === 1 ? '' : 's'}`;
  const uWord = `${loose} ${unitLabel}${loose === 1 ? '' : 's'}`;
  if (boxes > 0 && loose > 0) return `${bWord} + ${uWord}`;
  if (boxes > 0) return `${bWord} exactas`;
  return uWord;
}

/**
 * Calcula cuántas unidades base de un medicamento ya están comprometidas en el carrito.
 */
export function getCartCommittedBaseUnits(cart: CartItem[], medicationId: string): number {
  return cart
    .filter((i) => i.medicationId === medicationId)
    .reduce((acc, i) => acc + i.quantity * i.unitsPerPack, 0);
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export const SALES_PERIODS: { key: SalesPeriodKey; label: string; days: number }[] = [
  { key: 'diaria', label: 'Diaria', days: 1 },
  { key: 'semanal', label: 'Semanal', days: 7 },
  { key: 'mensual', label: 'Mensual', days: 30 },
  { key: 'bimestral', label: 'Bimestral', days: 60 },
  { key: 'trimestral', label: 'Trimestral', days: 90 },
  { key: 'semestral', label: 'Semestral', days: 180 },
  { key: 'anual', label: 'Anual', days: 365 },
];

export function computePeriodSales(
  sales: Sale[],
  period: SalesPeriodKey
): { total: number; count: number } {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let cutoff: Date;
  if (period === 'diaria') {
    cutoff = startOfToday;
  } else {
    const periodDef = SALES_PERIODS.find((p) => p.key === period);
    const daysBack = (periodDef?.days ?? 1) - 1;
    cutoff = new Date(startOfToday);
    cutoff.setDate(cutoff.getDate() - daysBack);
  }

  let total = 0;
  let count = 0;
  for (const s of sales) {
    if (s.status !== 'emitida') continue;
    const saleDate = new Date(s.date);
    if (saleDate >= cutoff) {
      total += s.total;
      count += 1;
    }
  }
  return { total, count };
}
