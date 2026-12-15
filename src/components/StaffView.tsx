import React, { useState } from 'react';
import {
  Plus,
  Edit3,
  RotateCcw,
  Save,
  X,
  Check,
  ShieldCheck,
  Sliders,
  UserCheck,
  KeyRound,
} from 'lucide-react';
import {
  PharmacySettings,
  RoleDefinition,
  RolePermissions,
  StaffMember,
} from '../types/pharmacy';
import { generateId, getTodayISO } from '../utils/formatters';

interface StaffViewProps {
  staff: StaffMember[];
  roles: RoleDefinition[];
  currentUserId: string;
  settings: PharmacySettings;
  onSaveStaff: (member: StaffMember) => void;
  onSaveRole: (role: RoleDefinition) => void;
  onDeleteRole: (roleId: string) => void;
  onSaveSettings: (settings: PharmacySettings) => void;
  onResetDemoData: () => void;
}

const DEFAULT_CUSTOM_PERMISSIONS: RolePermissions = {
  pos: true,
  viewAllSales: false,
  cancelInvoices: false,
  inventoryView: true,
  inventoryEdit: false,
  purchases: false,
  suppliers: false,
  customers: true,
  manageRolesAndSettings: false,
};

const PERMISSION_LABELS: { key: keyof RolePermissions; label: string; hint: string }[] = [
  { key: 'pos', label: 'Punto de Venta y Cobros', hint: 'Realizar ventas, pausar y emitir ticket térmico' },
  { key: 'viewAllSales', label: 'Ver todas las ventas', hint: 'Si se desactiva, solo ve sus propias ventas' },
  { key: 'cancelInvoices', label: 'Anular facturas', hint: 'Anular comprobantes y reintegrar stock' },
  { key: 'inventoryView', label: 'Consultar inventario y ficha médica', hint: 'Ver stock, fechas y guía farmacológica' },
  { key: 'inventoryEdit', label: 'Editar inventario y precios', hint: 'Crear/editar medicamentos y ajustar stock' },
  { key: 'purchases', label: 'Módulo de Compras', hint: 'Registrar compras a proveedores' },
  { key: 'suppliers', label: 'Módulo de Proveedores', hint: 'Administrar droguerías y laboratorios' },
  { key: 'customers', label: 'Módulo de Clientes', hint: 'Registrar clientes y alergias' },
  { key: 'manageRolesAndSettings', label: 'Acceso, Roles y Ajustes', hint: 'Crear roles personalizados y configurar farmacia' },
];

export const StaffView: React.FC<StaffViewProps> = ({
  staff,
  roles,
  currentUserId,
  settings,
  onSaveStaff,
  onSaveRole,
  onDeleteRole,
  onSaveSettings,
  onResetDemoData,
}) => {
  // Modal Usuario
  const [editingUser, setEditingUser] = useState<StaffMember | null>(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [userForm, setUserForm] = useState<Omit<StaffMember, 'id'>>({
    username: '',
    password: '',
    name: '',
    roleId: roles[1]?.id || roles[0]?.id || 'rol_empleado',
    documentId: '',
    phone: '',
    shift: 'Mañana',
    active: true,
    hireDate: getTodayISO(),
  });

  // Modal Rol Personalizado
  const [editingRole, setEditingRole] = useState<RoleDefinition | null>(null);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [roleForm, setRoleForm] = useState<{
    name: string;
    description: string;
    permissions: RolePermissions;
  }>({
    name: '',
    description: '',
    permissions: { ...DEFAULT_CUSTOM_PERMISSIONS },
  });

  const [localSettings, setLocalSettings] = useState<PharmacySettings>(settings);
  const [savedBanner, setSavedBanner] = useState(false);

  React.useEffect(() => {
    setLocalSettings({
      name: settings.name ?? '',
      branchName: settings.branchName ?? 'Sucursal Única',
      legalName: settings.legalName ?? '',
      taxId: settings.taxId ?? '',
      phone: settings.phone ?? '',
      address: settings.address ?? '',
      taxRate: settings.taxRate ?? 13,
      paperWidth: settings.paperWidth ?? '80mm',
      ticketFooter: settings.ticketFooter ?? '',
    });
  }, [settings]);

  const openCreateUser = () => {
    setEditingUser(null);
    setUserForm({
      username: '',
      password: '123',
      name: '',
      roleId: roles.find((r) => r.category !== 'Administrador')?.id || roles[0]?.id || 'rol_empleado',
      documentId: '',
      phone: '',
      shift: 'Mañana',
      active: true,
      hireDate: getTodayISO(),
    });
    setShowUserModal(true);
  };

  const openEditUser = (m: StaffMember) => {
    setEditingUser(m);
    setUserForm({
      username: m.username ?? '',
      password: m.password ?? '',
      name: m.name ?? '',
      roleId: m.roleId || roles[0]?.id || 'rol_empleado',
      documentId: m.documentId ?? '',
      phone: m.phone ?? '',
      shift: m.shift || 'Mañana',
      active: m.active ?? true,
      hireDate: m.hireDate || getTodayISO(),
    });
    setShowUserModal(true);
  };

  const handleSubmitUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm.name.trim() || !userForm.username.trim()) return;
    onSaveStaff({
      id: editingUser ? editingUser.id : generateId('usr'),
      ...userForm,
      username: userForm.username.trim().toLowerCase(),
    });
    setShowUserModal(false);
  };

  const openCreateCustomRole = () => {
    setEditingRole(null);
    setRoleForm({
      name: '',
      description: '',
      permissions: { ...DEFAULT_CUSTOM_PERMISSIONS },
    });
    setShowRoleModal(true);
  };

  const openEditRole = (role: RoleDefinition) => {
    setEditingRole(role);
    setRoleForm({
      name: role.name ?? '',
      description: role.description ?? '',
      permissions: { ...DEFAULT_CUSTOM_PERMISSIONS, ...role.permissions },
    });
    setShowRoleModal(true);
  };

  const handleSubmitRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.name.trim()) return;
    onSaveRole({
      id: editingRole ? editingRole.id : generateId('rol'),
      name: roleForm.name.trim(),
      category: editingRole ? editingRole.category : 'Personalizado',
      description: roleForm.description.trim() || 'Rol personalizado por el Administrador',
      permissions: roleForm.permissions,
    });
    setShowRoleModal(false);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(localSettings);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Sección 1: Roles del Sistema (Administrador, Empleado y Personalizados) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Roles y Permisos (Administrador, Empleado y Personalizados)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Crea tus propios roles personalizados definiendo qué puede hacer y ver cada usuario.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateCustomRole}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Crear Rol Personalizado
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 p-4 sm:p-5 md:grid-cols-3">
          {roles.map((role) => {
            const activePermCount = Object.values(role.permissions).filter(Boolean).length;
            return (
              <div
                key={role.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {role.category === 'Administrador' ? (
                        <ShieldCheck className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      ) : role.category === 'Personalizado' ? (
                        <Sliders className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      ) : (
                        <UserCheck className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                        {role.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {role.category}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {role.description}
                  </p>
                  <div className="mt-2.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {activePermCount} de {PERMISSION_LABELS.length} permisos activos ·{' '}
                    {role.permissions.viewAllSales ? 'Ve todas las ventas' : 'Solo sus ventas'}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-200/70 dark:border-slate-700/70 pt-2.5">
                  {role.category !== 'Administrador' && (
                    <button
                      type="button"
                      onClick={() => openEditRole(role)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="h-3 w-3" />
                      Editar permisos
                    </button>
                  )}
                  {role.category === 'Personalizado' && (
                    <button
                      type="button"
                      onClick={() => onDeleteRole(role.id)}
                      className="rounded-lg border border-red-200 dark:border-red-900 px-2.5 py-1 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      Eliminar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Sección 2: Usuarios con Acceso al Login */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Usuarios de Acceso al Sistema
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Asigna usuario, contraseña y rol (Administrador, Empleado o Personalizado).
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateUser}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" />
              Nuevo Usuario
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {staff.map((m) => {
              const role = roles.find((r) => r.id === m.roleId);
              const isMe = m.id === currentUserId;
              return (
                <div
                  key={m.id}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5 ${
                    isMe ? 'bg-teal-50/40 dark:bg-teal-950/25' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {m.name}
                      </span>
                      {isMe && (
                        <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                          · Sesión actual
                        </span>
                      )}
                      {!m.active && (
                        <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                          · Desactivado
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      Rol: <span className="font-semibold">{role?.name || 'Sin rol'}</span> ({role?.category}) · Turno {m.shift}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-400">
                      <KeyRound className="h-3 w-3 shrink-0" />
                      <span>Usuario: {m.username}</span>
                      <span>·</span>
                      <span>CI: {m.documentId || '—'}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditUser(m)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sección 3: Ajustes de Farmacia y Ticket */}
        <form
          onSubmit={handleSaveSettings}
          className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 xl:col-span-5"
        >
          <div>
            <div className="border-b border-slate-200 dark:border-slate-800 p-4 sm:p-5">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Datos de Farmacia ({settings.branchName}) y Ticket
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Información fiscal de Bolivia y formato del ticket térmico.
              </p>
            </div>

            <div className="space-y-3 p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nombre de la farmacia
                  </label>
                  <input
                    type="text"
                    value={localSettings.name}
                    onChange={(e) =>
                      setLocalSettings({ ...localSettings, name: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    NIT
                  </label>
                  <input
                    type="text"
                    value={localSettings.taxId}
                    onChange={(e) =>
                      setLocalSettings({ ...localSettings, taxId: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={localSettings.phone}
                    onChange={(e) =>
                      setLocalSettings({ ...localSettings, phone: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    IVA (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={localSettings.taxRate}
                    onChange={(e) =>
                      setLocalSettings({
                        ...localSettings,
                        taxRate: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Dirección del local
                </label>
                <input
                  type="text"
                  value={localSettings.address}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, address: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Ancho de papel térmico
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['80mm', '58mm'] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() =>
                        setLocalSettings({ ...localSettings, paperWidth: w })
                      }
                      className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                        localSettings.paperWidth === w
                          ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Rollo {w}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Mensaje pie de ticket
                </label>
                <textarea
                  rows={2}
                  value={localSettings.ticketFooter}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, ticketFooter: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-4 py-3.5 sm:px-5">
            <button
              type="button"
              onClick={onResetDemoData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar datos
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              {savedBanner ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Guardado
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  Guardar Ajustes
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Modal Usuario */}
      {showUserModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitUser}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingUser ? 'Editar Usuario' : 'Nuevo Usuario'}
              </h3>
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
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
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Usuario de ingreso *
                </label>
                <input
                  type="text"
                  required
                  value={userForm.username}
                  onChange={(e) =>
                    setUserForm({ ...userForm, username: e.target.value })
                  }
                  placeholder="ej. caja2"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Contraseña *
                </label>
                <input
                  type="text"
                  required
                  value={userForm.password}
                  onChange={(e) =>
                    setUserForm({ ...userForm, password: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Rol asignado *
                </label>
                <select
                  value={userForm.roleId}
                  onChange={(e) =>
                    setUserForm({ ...userForm, roleId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.category})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Turno
                </label>
                <select
                  value={userForm.shift}
                  onChange={(e) =>
                    setUserForm({
                      ...userForm,
                      shift: e.target.value as StaffMember['shift'],
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  <option value="Mañana">Mañana</option>
                  <option value="Tarde">Tarde</option>
                  <option value="Completo">Completo</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  CI
                </label>
                <input
                  type="text"
                  value={userForm.documentId}
                  onChange={(e) =>
                    setUserForm({ ...userForm, documentId: e.target.value })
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
                  value={userForm.phone}
                  onChange={(e) =>
                    setUserForm({ ...userForm, phone: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={userForm.active}
                    onChange={(e) =>
                      setUserForm({ ...userForm, active: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-teal-700"
                  />
                  Cuenta activa para iniciar sesión
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3">
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Guardar Usuario
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Rol Personalizado */}
      {showRoleModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitRole}
            className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingRole ? `Editar Rol: ${editingRole.name}` : 'Crear Rol Personalizado'}
              </h3>
              <button
                type="button"
                onClick={() => setShowRoleModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nombre del rol *
                </label>
                <input
                  type="text"
                  required
                  value={roleForm.name}
                  onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                  placeholder="Ej. Cajero Nocturno / Auxiliar de Almacén"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Descripción breve
                </label>
                <input
                  type="text"
                  value={roleForm.description}
                  onChange={(e) =>
                    setRoleForm({ ...roleForm, description: e.target.value })
                  }
                  placeholder="Qué tareas realiza este rol..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Permisos habilitados para este rol:
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                  {PERMISSION_LABELS.map((perm) => (
                    <label
                      key={perm.key}
                      className="flex items-start justify-between gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {perm.label}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {perm.hint}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(roleForm.permissions[perm.key])}
                        onChange={(e) =>
                          setRoleForm({
                            ...roleForm,
                            permissions: {
                              ...roleForm.permissions,
                              [perm.key]: e.target.checked,
                            },
                          })
                        }
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 shrink-0"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3">
              <button
                type="button"
                onClick={() => setShowRoleModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Guardar Rol
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
