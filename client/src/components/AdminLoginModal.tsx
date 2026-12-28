import React, { useState } from "react";
import { api, setToken } from "../lib/api";
import BrandLogo from "./BrandLogo";

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

export default function AdminLoginModal({ open, onClose, onSuccess }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.login(username.trim(), password);
      setToken(res.access_token);
      setUsername("");
      setPassword("");
      onSuccess();
    } catch (err: any) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#061A40]/70 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 shadow-2xl border border-slate-200">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close login"
        >
          ✕
        </button>

        <div className="flex flex-col items-center text-center">
          <BrandLogo size="md" showWordmark={false} />
          <h2 className="mt-4 text-2xl font-black text-[#061A40]">Dev Portal Access</h2>
          <p className="mt-1 text-sm text-slate-500">
            Restricted area for E-Find management
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Username
            </label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoFocus
              autoComplete="username"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none focus:border-[#0A6CFF] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none focus:border-[#0A6CFF] focus:bg-white"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-[#0A6CFF] to-[#061A40] px-4 py-3.5 font-bold text-white shadow-lg transition hover:opacity-95 disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Enter Dev Portal"}
          </button>
        </form>
      </div>
    </div>
  );
}