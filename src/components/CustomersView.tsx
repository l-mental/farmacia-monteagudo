import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Edit3,
  ShoppingBag,
  AlertTriangle,
  X,
} from 'lucide-react';
import { Customer } from '../types/pharmacy';
import { formatDate, formatMoney, generateId } from '../utils/formatters';

interface CustomersViewProps {
  customers: Customer[];
  onSaveCustomer: (customer: Customer) => void;
  onSellToCustomer: (customerId: string) => void;
}

const EMPTY_CUSTOMER = (): Omit<Customer, 'id' | 'totalPurchases' | 'totalSpent'> => ({
  name: '',
  documentId: '',
  phone: '',
  email: '',
  birthDate: '',
  allergies: 'Ninguna conocida',
  chronicConditions: '',
  address: '',
});

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  onSaveCustomer,
  onSellToCustomer,
}) => {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Customer | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState<
    Omit<Customer, 'id' | 'totalPurchases' | 'totalSpent'>
  >(EMPTY_CUSTOMER());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.documentId.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.allergies.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const openCreate = () => {
    setEditing(null);
    setFormData(EMPTY_CUSTOMER());
    setShowModal(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setFormData({
      name: c.name ?? '',
      documentId: c.documentId ?? '',
      phone: c.phone ?? '',
      email: c.email ?? '',
      birthDate: c.birthDate ?? '',
      allergies: c.allergies ?? '',
      chronicConditions: c.chronicConditions ?? '',
      address: c.address ?? '',
    });
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    onSaveCustomer({
      id: editing ? editing.id : generateId('cus'),
      totalPurchases: editing?.totalPurchases ?? 0,
      totalSpent: editing?.totalSpent ?? 0,
      lastVisit: editing?.lastVisit,
      ...formData,
    });
    setShowModal(false);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 p-4">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente por nombre, CI/NIT, celular o alergias..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Nuevo Cliente
          </button>
        </div>

        {/* Vista Móvil */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No se encontraron clientes registrados.
            </div>
          ) : (
            filtered.map((c) => {
              const hasAllergy =
                c.allergies &&
                c.allergies.toLowerCase() !== 'ninguna conocida' &&
                c.allergies.trim() !== '';

              return (
                <div key={c.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {c.name}
                      </div>
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        CI/NIT: {c.documentId || '—'} · {c.phone || '—'}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {formatMoney(c.totalSpent)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {c.totalPurchases} visitas
                      </div>
                    </div>
                  </div>

                  {hasAllergy ? (
                    <div className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Alergia: {c.allergies}</span>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Sin alergias reportadas
                    </div>
                  )}

                  {c.chronicConditions && (
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      {c.chronicConditions}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => onSellToCustomer(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      Vender
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Vista Escritorio */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="px-4 py-3">Cliente y CI/NIT</th>
                <th className="px-4 py-3">Contacto</th>
                <th className="px-4 py-3">Perfil Médico y Alergias</th>
                <th className="px-4 py-3 text-right">Compras (Bs) / Visita</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-12 text-center text-slate-500 dark:text-slate-400"
                  >
                    No se encontraron clientes registrados.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const hasAllergy =
                    c.allergies &&
                    c.allergies.toLowerCase() !== 'ninguna conocida' &&
                    c.allergies.trim() !== '';

                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {c.name}
                        </div>
                        <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          CI/NIT: {c.documentId || '—'}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top text-xs text-slate-600 dark:text-slate-300">
                        <div className="font-mono">{c.phone || '—'}</div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {c.email || 'Sin correo'}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        {hasAllergy ? (
                          <div className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>Alergia: {c.allergies}</span>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Sin alergias reportadas
                          </div>
                        )}
                        {c.chronicConditions && (
                          <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                            {c.chronicConditions}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 align-top text-right font-mono tabular-nums">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {formatMoney(c.totalSpent)}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {c.totalPurchases} visitas · {formatDate(c.lastVisit)}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => onSellToCustomer(c.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-teal-800"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" />
                            Vender
                          </button>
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

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editing ? 'Editar Cliente' : 'Nuevo Cliente'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  CI / NIT
                </label>
                <input
                  type="text"
                  value={formData.documentId}
                  onChange={(e) =>
                    setFormData({ ...formData, documentId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Celular
                </label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Fecha de nacimiento
                </label>
                <input
                  type="date"
                  value={formData.birthDate}
                  onChange={(e) =>
                    setFormData({ ...formData, birthDate: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Alergias medicamentosas
                </label>
                <input
                  type="text"
                  value={formData.allergies}
                  onChange={(e) =>
                    setFormData({ ...formData, allergies: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Condiciones crónicas / Notas médicas
                </label>
                <input
                  type="text"
                  value={formData.chronicConditions}
                  onChange={(e) =>
                    setFormData({ ...formData, chronicConditions: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Guardar Cliente
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
