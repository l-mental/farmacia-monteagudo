import React, { useState } from 'react';
import {
  Cross,
  Eye,
  EyeOff,
  Lock,
  Moon,
  Sun,
  User,
  LogIn,
} from 'lucide-react';
import { PharmacySettings, StaffMember } from '../types/pharmacy';

interface LoginViewProps {
  settings: PharmacySettings;
  staff: StaffMember[];
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogin: (member: StaffMember) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  settings,
  staff,
  darkMode,
  onToggleDarkMode,
  onLogin,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanUser = (username || '').trim().toLowerCase();
    const match = staff.find(
      (s) => (s.username || '').toLowerCase() === cleanUser && (s.password || '') === password
    );
    if (!match) {
      setError('Usuario o contraseña incorrectos.');
      return;
    }
    if (!match.active) {
      setError('Esta cuenta se encuentra desactivada. Consulta al Administrador.');
      return;
    }
    onLogin(match);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col justify-between bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-4 py-6 sm:px-6">
      {/* Top Bar mínima */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
            <Cross className="h-4 w-4" />
          </div>
          <div>
            <div className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              {settings.name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {settings.branchName} · Bolivia
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleDarkMode}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {darkMode ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span>Modo Claro</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-slate-600" />
              <span>Modo Nocturno</span>
            </>
          )}
        </button>
      </div>

      {/* Tarjeta Central de Login Convencional */}
      <div className="mx-auto my-8 w-full max-w-md">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Iniciar Sesión
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Ingresa tus credenciales para acceder al sistema.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Usuario
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ingresa tu usuario"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2.5 pl-10 pr-10 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Mostrar u ocultar contraseña"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              <LogIn className="h-4 w-4" />
              Entrar al Sistema
            </button>
          </form>
        </div>
      </div>

      <div className="mx-auto w-full max-w-md text-center text-xs text-slate-400 dark:text-slate-500">
        {settings.legalName} · NIT {settings.taxId}
      </div>
    </div>
  );
};
