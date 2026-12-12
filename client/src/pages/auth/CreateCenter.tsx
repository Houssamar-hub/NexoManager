import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { UserPlus, AlertCircle, Building2, RefreshCw } from "lucide-react";
import api from "../../api/client.ts";
import { formatDate } from "../../utils/format.ts";

interface CenterSummary {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  status: "active" | "inactive";
  createdAt: string;
  isOwnCenter: boolean;
  activeStudents: number;
  activeTeachers: number;
  admin: { fullName: string; email: string } | null;
}

const CentersList: React.FC<{ refreshKey: number }> = ({ refreshKey }) => {
  const [centers, setCenters] = useState<CenterSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/centers");
      setCenters(res.data.centers || []);
    } catch (err) {
      setError(
        (axios.isAxiosError(err) && err.response?.data?.message) ||
          "Impossible de charger la liste des centres."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const toggleStatus = async (center: CenterSummary) => {
    const nextStatus = center.status === "active" ? "inactive" : "active";
    if (
      nextStatus === "inactive" &&
      !window.confirm(`Suspendre « ${center.name} » ? Ses utilisateurs ne pourront plus se connecter.`)
    ) {
      return;
    }
    setUpdatingId(center._id);
    setError(null);
    try {
      await api.patch(`/centers/${center._id}/status`, { status: nextStatus });
      setCenters((prev) => prev.map((c) => (c._id === center._id ? { ...c, status: nextStatus } : c)));
    } catch (err) {
      setError(
        (axios.isAxiosError(err) && err.response?.data?.message) ||
          "Impossible de modifier le statut du centre."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-rose-600" />
          <h3 className="text-sm font-extrabold text-slate-900">
            Centres inscrits ({centers.length})
          </h3>
        </div>
        <button
          type="button"
          onClick={load}
          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
          title="Actualiser la liste"
          aria-label="Actualiser la liste"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {error && (
        <p role="alert" className="mx-5 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-100">
              <th className="py-3 px-5 font-semibold">Centre</th>
              <th className="py-3 px-5 font-semibold">Responsable</th>
              <th className="py-3 px-5 font-semibold text-center">Élèves actifs</th>
              <th className="py-3 px-5 font-semibold text-center">Professeurs</th>
              <th className="py-3 px-5 font-semibold">Créé le</th>
              <th className="py-3 px-5 font-semibold">Statut</th>
              <th className="py-3 px-5 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {!loading && centers.length === 0 && (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-400">Aucun centre.</td>
              </tr>
            )}
            {centers.map((center) => (
              <tr key={center._id} className="hover:bg-slate-50/70">
                <td className="py-3 px-5">
                  <p className="font-bold text-slate-900">{center.name}</p>
                  <p className="text-slate-400">{center.phone || center.email || "-"}</p>
                </td>
                <td className="py-3 px-5">
                  <p className="font-semibold text-slate-700">{center.admin?.fullName || "-"}</p>
                  <p className="text-slate-400">{center.admin?.email || ""}</p>
                </td>
                <td className="py-3 px-5 text-center font-bold text-slate-800">{center.activeStudents}</td>
                <td className="py-3 px-5 text-center font-bold text-slate-800">{center.activeTeachers}</td>
                <td className="py-3 px-5 text-slate-500 whitespace-nowrap">{formatDate(center.createdAt)}</td>
                <td className="py-3 px-5">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      center.status === "active"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {center.status === "active" ? "Actif" : "Suspendu"}
                  </span>
                </td>
                <td className="py-3 px-5 text-right whitespace-nowrap">
                  {center.isOwnCenter ? (
                    <span className="text-slate-400">Votre centre</span>
                  ) : (
                    <button
                      type="button"
                      disabled={updatingId === center._id}
                      onClick={() => toggleStatus(center)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition disabled:opacity-60 ${
                        center.status === "active"
                          ? "text-rose-700 bg-rose-50 hover:bg-rose-100"
                          : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                      }`}
                    >
                      {center.status === "active" ? "Suspendre" : "Réactiver"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const CreateCenter: React.FC = () => {
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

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
      setRefreshKey((key) => key + 1);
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
    <div className="mx-auto max-w-5xl py-4">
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

      <div className="mt-8">
        <CentersList refreshKey={refreshKey} />
      </div>
    </div>
  );
};

export default CreateCenter;
