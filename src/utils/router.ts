import { NavSection } from '../types/pharmacy';

export const LOGIN_PATH = '/login';

export const SECTION_ROUTES: Record<
  NavSection,
  { path: string; title: string }
> = {
  pos: { path: '/punto-de-venta', title: 'Punto de Venta' },
  invoices: { path: '/facturas', title: 'Facturas y Cobros' },
  inventory: { path: '/inventario', title: 'Inventario Médico' },
  purchases: { path: '/compras', title: 'Compras' },
  suppliers: { path: '/proveedores', title: 'Proveedores' },
  customers: { path: '/clientes', title: 'Clientes' },
  staff: { path: '/acceso-y-roles', title: 'Acceso, Roles y Ajustes' },
};

const ALIAS_TO_SECTION: Record<string, NavSection> = {
  '/punto-de-venta': 'pos',
  '/pos': 'pos',
  '/ventas': 'pos',
  '/facturas': 'invoices',
  '/cobros': 'invoices',
  '/inventario': 'inventory',
  '/compras': 'purchases',
  '/proveedores': 'suppliers',
  '/clientes': 'customers',
  '/acceso-y-roles': 'staff',
  '/ajustes': 'staff',
  '/personal': 'staff',
};

export function normalizePathname(pathname: string): string {
  const clean = pathname.trim().toLowerCase().replace(/\/+$/, '');
  return clean || '/';
}

export function getSectionPath(section: NavSection): string {
  return SECTION_ROUTES[section].path;
}

export function getSectionTitle(section: NavSection): string {
  return SECTION_ROUTES[section].title;
}

export function pathToSection(pathname: string): NavSection | null {
  const norm = normalizePathname(pathname);
  return ALIAS_TO_SECTION[norm] ?? null;
}

export function syncBrowserUrl(
  path: string,
  title: string,
  replace = false
): void {
  const current = normalizePathname(window.location.pathname);
  const target = normalizePathname(path);
  document.title = title;

  if (current === target) return;

  try {
    if (replace) {
      window.history.replaceState({ path: target }, '', target);
    } else {
      window.history.pushState({ path: target }, '', target);
    }
  } catch {
    // Fallback ignored if restricted
  }
}
