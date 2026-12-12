import React, { useState } from "react";
import axios from "axios";
import { UserPlus, AlertCircle } from "lucide-react";
import api from "../../api/client.ts";

export const CreateCenter: React.FC = () => {
  const [notice, setNotice] = useState("");

  const [fullName, setFullName] = useState("");
  const [centerName, setCenterName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice("");

    if (password.length < 8) {
      setError("Le mot de passe doit comporter au moins 8 caractères");
      return;
    }

    setLoading(true);

    try {
      await api.post("/auth/centers", {
        fullName,
        centerName,
        email,
        password,
        phone,
      });
      setNotice(`Centre « ${centerName} » créé. Le responsable peut se connecter.`);
      setFullName(""); setCenterName(""); setEmail(""); setPassword(""); setPhone("");
    } catch (err) {
      setError(
        (axios.isAxiosError(err) && err.response?.data?.message) ||
          "Erreur lors de la création du compte. Vérifiez les données saisies."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-4">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        {/* Brand Emblem */}
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-rose-50 border-2 border-rose-500 shadow-md mb-3">
          <div className="w-5 h-5 rounded-full bg-rose-600 shadow-sm"></div>
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
          Inscrire un <span className="text-rose-600">Nouveau Centre</span>
        </h2>
        <p className="mt-1 text-xs font-semibold text-slate-400 uppercase tracking-widest">
          Espace super administrateur
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl shadow-slate-200/70 rounded-3xl sm:px-10 border border-slate-200/80">
          <div className="mb-6">
            <h3 className="text-xl font-extrabold text-slate-900">
              Informations du Centre
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Le responsable recevra un compte administrateur limité à ce centre.
            </p>
          </div>

          {notice && <p role="status" className="mb-5 text-sm text-emerald-700">{notice}</p>}
          {error && (
            <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="font-semibold">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                Nom de l'établissement
              </label>
              <input
                type="text"
                required
                value={centerName}
                onChange={(e) => setCenterName(e.target.value)}
                placeholder="ex. Centre d'Excellence Éducative"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                Nom et Prénom du Responsable
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="ex. Dr. Karim Alami"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                Email Professionnel (Identifiant)
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ex. direction@excellence.edu"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                Numéro de Téléphone (Optionnel)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+212 661 00 00 00"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                Mot de Passe (8 caractères min.)
              </label>
              <input
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-glow-red transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              <span>Créer le centre et son compte</span>
            </button>
          </form>

        </div>
      </div>
    </div>
  );
};

export default CreateCenter;
