import { CustomLabRule, Medication, Supplier } from '../types/pharmacy';

export const COMMON_CATEGORIES: string[] = [
  'Alimentarios / Nutrición',
  'Suplementos y Vitaminas',
  'Analgésicos',
  'Antibióticos',
  'Respiratorios',
  'Gastrointestinales',
  'Cardiovasculares',
  'Antialérgicos',
  'Dermatológicos',
  'Pediatría / Leches',
  'Higiene y Cuidado',
  'Otros',
];

/**
 * Catálogo de laboratorios farmacéuticos frecuentes en Bolivia y la región.
 */
export const KNOWN_LABORATORIES: string[] = [
  'INTI',
  'Bagó',
  'Cofar',
  'Terbol',
  'IFA',
  'Lafage',
  'Sae',
  'Delta',
  'Vita',
  'Alcos',
  'Sigma',
  'Bayer',
  'Sanofi',
  'Pfizer',
  'Roche',
  'Novartis',
  'GSK',
  'Abbott',
  'Merck',
  'Siegfried',
  'Roemmers',
  'Saval',
  'Eurofarma',
  'Genfar',
  'MK',
  'AstraZeneca',
  'Johnson & Johnson',
  'Medifarma',
  'Baxter',
  'Alcon',
  'Boehringer Ingelheim',
  'Lazar',
  'Megalabs',
  'Pisa',
  'Farmacorp',
  'Hahnemann',
];

const KEYWORD_LAB_MAP: Array<{ terms: string[]; laboratory: string; reason: string }> = [
  { terms: ['broncoxan', 'cofar'], laboratory: 'Cofar', reason: 'marca / línea Cofar' },
  { terms: ['mentisan', 'dolofin', 'viadil', 'inti'], laboratory: 'INTI', reason: 'marca / línea INTI' },
  { terms: ['tapsin', 'bagó', 'bago', 'optamox', 'trifamox', 'novalgina'], laboratory: 'Bagó', reason: 'marca / línea Bagó' },
  { terms: ['terbol'], laboratory: 'Terbol', reason: 'línea Terbol' },
  { terms: ['lafage'], laboratory: 'Lafage', reason: 'línea Lafage' },
  { terms: ['ifa', 'ifadol'], laboratory: 'IFA', reason: 'línea IFA' },
  { terms: ['aspirina', 'cafiaspirina', 'bepanthen', 'canesten', 'alka-seltzer', 'redoxon', 'supradyn'], laboratory: 'Bayer', reason: 'marca Bayer' },
  { terms: ['buscapina', 'enterogermina', 'allegra', 'dulcolax', 'mucosolvan', 'bisolvon'], laboratory: 'Sanofi', reason: 'marca Sanofi' },
  { terms: ['augmentin', 'panadol', 'voltaren', 'advil'], laboratory: 'GSK', reason: 'marca GSK' },
  { terms: ['tylenol', 'motrin', 'benadryl', 'listerine'], laboratory: 'Johnson & Johnson', reason: 'marca Johnson & Johnson' },
  { terms: ['lipitor', 'viagra', 'lyrica', 'celebrex', 'xanax'], laboratory: 'Pfizer', reason: 'marca Pfizer' },
  { terms: ['cataflam', 'diovan', 'galvus', 'exforge'], laboratory: 'Novartis', reason: 'marca Novartis' },
  { terms: ['ensure', 'pedialyte', 'glucerna', 'klaricid'], laboratory: 'Abbott', reason: 'marca Abbott' },
  { terms: ['glucophage', 'neurobion', 'dolo-neurobion', 'concor', 'euthyrox'], laboratory: 'Merck', reason: 'marca Merck' },
  { terms: ['roemmers', 'amoxidal', 'sertal', 'lotrial'], laboratory: 'Roemmers', reason: 'marca Roemmers' },
  { terms: ['losartan', 'saval'], laboratory: 'Saval', reason: 'línea Saval' },
  { terms: ['genfar'], laboratory: 'Genfar', reason: 'línea Genfar' },
  { terms: ['roche', 'bactrim', 'valium'], laboratory: 'Roche', reason: 'marca Roche' },
  { terms: ['siegfried', 'acemuk'], laboratory: 'Siegfried', reason: 'marca Siegfried' },
  { terms: ['vita', 'alcos', 'sigma', 'delta', 'sae'], laboratory: 'Vita', reason: 'línea nacional' },
];

// Prefijos de código de barras comunes o registrados (se aprende también de medicamentos existentes)
const normalizeText = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

export interface LabDetectionResult {
  laboratory: string;
  reason: string;
}

/**
 * Detecta automáticamente el laboratorio a partir de:
 * 1. Productos ya registrados (nombre, principio activo o prefijo de código de barras).
 * 2. Mención explícita de un laboratorio conocido dentro del nombre.
 * 3. Diccionario de marcas / líneas frecuentes en farmacia.
 * 4. Nombre del proveedor habitual seleccionado.
 */
export function detectLaboratory(params: {
  name: string;
  genericName: string;
  barcode: string;
  supplierName?: string;
  existingMeds: Medication[];
  excludeMedId?: string;
  customRules?: CustomLabRule[];
}): LabDetectionResult | null {
  const {
    name,
    genericName,
    barcode,
    supplierName,
    existingMeds,
    excludeMedId,
    customRules = [],
  } = params;
  const normName = normalizeText(name);
  const normGeneric = normalizeText(genericName);
  const normBarcode = (barcode || '').replace(/\D/g, '');
  const normSupplier = normalizeText(supplierName || '');
  const combined = `${normName} ${normGeneric}`.trim();

  if (!combined && normBarcode.length < 4 && !normSupplier) {
    return null;
  }

  // 0) Reglas personalizadas creadas por el usuario en el apartado "Laboratorios Automáticos"
  for (const rule of customRules) {
    const cleanKey = rule.keyword.trim();
    const cleanLab = rule.laboratory.trim();
    if (!cleanKey || !cleanLab) continue;
    if (rule.matchType === 'codigo') {
      const cleanRuleDigits = cleanKey.replace(/\D/g, '');
      if (cleanRuleDigits.length >= 3 && normBarcode.startsWith(cleanRuleDigits)) {
        return {
          laboratory: cleanLab,
          reason: `regla personalizada (código ${cleanRuleDigits}...)`,
        };
      }
    } else {
      const normKey = normalizeText(cleanKey);
      if (normKey.length >= 2 && combined.includes(normKey)) {
        return {
          laboratory: cleanLab,
          reason: `regla personalizada ("${cleanKey}")`,
        };
      }
    }
  }

  const others = existingMeds.filter((m) => m.id !== excludeMedId && m.laboratory?.trim());

  // 1) Coincidencia con código de barras ya usado (primeros 7-8 dígitos identifican empresa/línea en GS1)
  if (normBarcode.length >= 8) {
    const prefix8 = normBarcode.slice(0, 8);
    const exactMatch = others.find((m) => m.barcode.replace(/\D/g, '') === normBarcode);
    if (exactMatch) {
      return {
        laboratory: exactMatch.laboratory,
        reason: `código de barras existente (${exactMatch.name})`,
      };
    }
    const prefixMatch = others.find(
      (m) => m.barcode.replace(/\D/g, '').startsWith(prefix8) && m.laboratory.trim()
    );
    if (prefixMatch) {
      return {
        laboratory: prefixMatch.laboratory,
        reason: `prefijo de código de barras (${prefix8}...)`,
      };
    }
  }

  // 2) Mención explícita de un laboratorio conocido o registrado en el nombre del medicamento
  const allKnownLabs = Array.from(
    new Set([
      ...others.map((m) => m.laboratory.trim()),
      ...KNOWN_LABORATORIES,
    ])
  ).sort((a, b) => b.length - a.length);

  if (normName.length >= 3) {
    for (const lab of allKnownLabs) {
      const normLab = normalizeText(lab);
      if (normLab.length < 3) continue;
      const escaped = normLab.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(^|[\\s\\-/.,()])${escaped}([\\s\\-/.,()]|$)`, 'i');
      if (regex.test(normName)) {
        return {
          laboratory: lab,
          reason: `detectado en el nombre`,
        };
      }
    }
  }

  // 3) Coincidencia con diccionario de marcas / líneas farmacéuticas
  if (combined.length >= 3) {
    for (const entry of KEYWORD_LAB_MAP) {
      for (const term of entry.terms) {
        const normTerm = normalizeText(term);
        if (normTerm === 'vita' || normTerm === 'alcos' || normTerm === 'sigma' || normTerm === 'delta' || normTerm === 'sae') {
          const escaped = normTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(`(^|[\\s\\-/.,()])${escaped}([\\s\\-/.,()]|$)`, 'i');
          if (re.test(normName)) {
            const label =
              normTerm === 'vita'
                ? 'Vita'
                : normTerm === 'alcos'
                ? 'Alcos'
                : normTerm === 'sigma'
                ? 'Sigma'
                : normTerm === 'delta'
                ? 'Delta'
                : 'Sae';
            return { laboratory: label, reason: `línea ${label}` };
          }
          continue;
        }
        if (combined.includes(normTerm)) {
          return { laboratory: entry.laboratory, reason: entry.reason };
        }
      }
    }
  }

  // 4) Aprendizaje desde inventario existente por nombre o principio activo
  if (normName.length >= 4) {
    const byName = others.find((m) => {
      const mn = normalizeText(m.name);
      return mn.startsWith(normName.split(' ')[0]) && normName.split(' ')[0].length >= 5;
    });
    if (byName) {
      return {
        laboratory: byName.laboratory,
        reason: `similar a "${byName.name}"`,
      };
    }
  }

  if (normGeneric.length >= 5) {
    const byGeneric = others.find((m) => normalizeText(m.genericName) === normGeneric);
    if (byGeneric) {
      return {
        laboratory: byGeneric.laboratory,
        reason: `mismo principio activo en inventario`,
      };
    }
  }

  // 5) Proveedor habitual seleccionado
  if (normSupplier.length >= 3) {
    for (const lab of allKnownLabs) {
      const normLab = normalizeText(lab);
      if (normLab.length < 3) continue;
      if (normSupplier.includes(normLab)) {
        return {
          laboratory: lab,
          reason: `proveedor habitual`,
        };
      }
    }
  }

  return null;
}

/**
 * Encuentra el proveedor habitual más probable según el laboratorio detectado.
 */
export function findMatchingSupplierId(
  laboratory: string,
  suppliers: Supplier[]
): string | null {
  const normLab = normalizeText(laboratory);
  if (normLab.length < 3) return null;
  const match = suppliers.find((s) => normalizeText(s.name).includes(normLab));
  return match ? match.id : null;
}

/**
 * Devuelve todos los laboratorios únicos (existentes + catálogo conocido) ordenados.
 */
export function getAllLaboratoryOptions(medications: Medication[]): string[] {
  const set = new Set<string>(KNOWN_LABORATORIES);
  for (const m of medications) {
    if (m.laboratory && m.laboratory.trim()) {
      set.add(m.laboratory.trim());
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
}

/**
 * Redimensiona y comprime una foto seleccionada a DataURL JPEG ligera (apta para localStorage).
 */
export function compressImageToDataUrl(
  file: File,
  maxSize = 360,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Archivo de imagen vacío.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('La imagen no pudo procesarse.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
