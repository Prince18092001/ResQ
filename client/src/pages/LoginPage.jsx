import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, UserCheck, Shield, ArrowRight, Sparkles, Lock, Mail, Phone, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  // User Panel state
  const [userMode, setUserMode] = useState('login'); // 'login' | 'register'
  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [userError, setUserError] = useState('');
  const [userLoading, setUserLoading] = useState(false);

  // Admin Panel state
  const [adminForm, setAdminForm] = useState({ email: '', password: '' });
  const [adminError, setAdminError] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);

  const handleUserSubmit = async (e) => {
    e.preventDefault();
    setUserError('');
    setUserLoading(true);
    try {
      if (userMode === 'login') {
        await login(userForm.email, userForm.password, 'user');
      } else {
        await register({
          name: userForm.name,
          email: userForm.email,
          password: userForm.password,
          phone: userForm.phone,
          role: 'user',
        });
      }
      navigate('/user');
    } catch (err) {
      setUserError(
        err.response?.data?.message ||
          (err.response?.status ? `Authentication failed (HTTP ${err.response.status})` : `Network error: ${err.message}`)
      );
    } finally {
      setUserLoading(false);
    }
  };

  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    setAdminError('');
    setAdminLoading(true);
    try {
      await login(adminForm.email, adminForm.password, 'admin');
      navigate('/admin');
    } catch (err) {
      setAdminError(
        err.response?.data?.message ||
          (err.response?.status ? `Admin sign-in failed (HTTP ${err.response.status})` : `Network error: ${err.message}`)
      );
    } finally {
      setAdminLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between relative overflow-hidden">
      {/* Subtle tactical radial glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[420px] bg-rose-600/15 blur-[130px] rounded-full" />

      <div className="max-w-6xl w-full mx-auto px-4 py-10 relative z-10">
        {/* Hero Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold mb-4">
            <ShieldAlert className="w-4 h-4" />
            ResQ: AI-Powered Emergency Resource Coordination System
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Zero-Delay Emergency Response & Live GIS Command
          </h1>
          <p className="text-sm text-slate-400 mt-2">
            Dual-tier access portal: Citizens can report emergencies with live GPS & AI tracking; Command Admins control live GIS dispatch, fleet allocation, and verification analytics.
          </p>
        </div>

        {/* Dual Panels: User Portal & Admin Portal */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* USER PANEL */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
                    <UserCheck className="w-5 h-5 text-sky-400" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Citizen / User Panel</h2>
                    <p className="text-xs text-slate-400">Report emergencies, track AI dispatch & view public resources</p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/20">
                  Level 1
                </span>
              </div>

              <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setUserMode('login');
                    setUserError('');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                    userMode === 'login' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  User Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserMode('register');
                    setUserError('');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                    userMode === 'register' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Create Citizen Account
                </button>
              </div>

              {userError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
                  {userError}
                </div>
              )}

              <form onSubmit={handleUserSubmit} className="space-y-3.5">
                {userMode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          required
                          value={userForm.name}
                          onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                          placeholder="Aarav Sharma"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Phone Number</label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={userForm.phone}
                          onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                          placeholder="+91-98110-00000"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">User Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                      placeholder="user@resq.org"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      required
                      value={userForm.password}
                      onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={userLoading}
                  className="w-full flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl transition text-sm"
                >
                  {userLoading
                    ? 'Authenticating...'
                    : userMode === 'login'
                    ? 'Sign In to User Interface'
                    : 'Register & Enter User Interface'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between gap-2">
              <div className="text-xs text-slate-400">
                Demo User: <span className="font-mono text-slate-200">user@resq.org</span> /{' '}
                <span className="font-mono text-slate-200">user123</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUserMode('login');
                  setUserForm({ ...userForm, email: 'user@resq.org', password: 'user123' });
                }}
                className="text-xs font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" /> Auto-fill
              </button>
            </div>
          </div>

          {/* ADMIN PANEL */}
          <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-6 sm:p-8 shadow-2xl flex flex-col justify-between relative overflow-hidden">
            <div className="pointer-events-none absolute top-0 right-0 w-44 h-44 bg-amber-500/10 blur-3xl" />

            <div>
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Command / Admin Panel</h2>
                    <p className="text-xs text-slate-400">Live GIS map, fleet management, AI override & analytics</p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  Level 2
                </span>
              </div>

              <div className="mb-5 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-300 space-y-1">
                <div className="font-semibold text-amber-300">Authorized Command Access</div>
                <p className="text-slate-400">
                  Provides full backend visibility of AI authenticity verdicts, manual override over AI ambulance/hospital assignments, fleet additions, and police verification archives.
                </p>
              </div>

              {adminError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
                  {adminError}
                </div>
              )}

              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Admin Command Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={adminForm.email}
                      onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                      placeholder="admin@resq.org"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Command Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      required
                      value={adminForm.password}
                      onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={adminLoading}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl transition text-sm shadow-lg shadow-amber-900/20"
                >
                  {adminLoading ? 'Verifying Clearance...' : 'Sign In to Admin Command'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between gap-2">
              <div className="text-xs text-slate-400">
                Demo Admin: <span className="font-mono text-slate-200">admin@resq.org</span> /{' '}
                <span className="font-mono text-slate-200">admin123</span>
              </div>
              <button
                type="button"
                onClick={() => setAdminForm({ email: 'admin@resq.org', password: 'admin123' })}
                className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" /> Auto-fill
              </button>
            </div>
          </div>
        </div>
      </div>

      <footer className="py-4 text-center text-xs text-slate-600 border-t border-slate-900">
        ResQ Emergency Coordination Platform • React + Node.js + MongoDB + Live GIS
      </footer>
    </div>
  );
}
