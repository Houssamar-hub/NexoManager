import React, { useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { UserPlus, AlertCircle, CheckCircle2, ArrowLeft } from "lucide-react";
import api from "../../api/client.ts";

const inputClass =
  "w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition";
const labelClass = "block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1";

export const CreateCenterPage: React.FC = () => {
  const [created, setCreated] = useState<{ id: string; name: string; email: string } | null>(null);
  const [fullName, setFullName] = useState("");
  const [centerName, setCenterName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreated(null);

    if (password.length < 8) {
      setError("Le mot de passe doit comporter au moins 8 caractères");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/auth/centers", {
        fullName,
        centerName,
        email,
        password,
        phone,
        address,
      });
      setCreated({ id: res.data.center.id, name: res.data.center.name, email: res.data.user.email });
      setFullName("");
      setCenterName("");
      setEmail("");
      setPassword("");
      setPhone("");
      setAddress("");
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
    <div className="mx-auto max-w-xl space-y-5">
      <Link
        to="/super-admin/centers"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Tous les centres
      </Link>

      <div className="bg-white py-8 px-6 shadow-xl shadow-slate-200/70 rounded-3xl sm:px-10 border border-slate-200/80">
        <div className="mb-6">
          <h1 className="text-xl font-extrabold text-slate-900">Créer un nouveau centre</h1>
          <p className="text-xs text-slate-400 mt-1">
            Le responsable reçoit un compte administrateur limité à son centre. Communiquez-lui
            son email et son mot de passe.
          </p>
        </div>

        {created && (
          <div role="status" className="mb-5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Centre « <strong>{created.name}</strong> » créé. Le responsable se connecte avec{" "}
              <strong>{created.email}</strong>.{" "}
              <Link to={`/super-admin/centers/${created.id}`} className="font-bold underline">
                Voir la fiche du centre
              </Link>
            </p>
          </div>
        )}
        {error && (
          <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="font-semibold">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="centerName" className={labelClass}>Nom de l'établissement</label>
            <input id="centerName" type="text" required value={centerName} onChange={(e) => setCenterName(e.target.value)} placeholder="ex. Centre d'Excellence Éducative" className={inputClass} />
          </div>
          <div>
            <label htmlFor="address" className={labelClass}>Adresse (optionnel)</label>
            <input id="address" type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="ex. 75 Bd d'Anfa, Casablanca" className={inputClass} />
          </div>
          <div>
            <label htmlFor="fullName" className={labelClass}>Nom et prénom du responsable</label>
            <input id="fullName" type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="ex. Dr. Karim Alami" className={inputClass} />
          </div>
          <div>
            <label htmlFor="email" className={labelClass}>Email professionnel (identifiant)</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ex. direction@excellence.edu" className={inputClass} />
          </div>
          <div>
            <label htmlFor="phone" className={labelClass}>Téléphone (optionnel)</label>
            <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+212 661 00 00 00" className={inputClass} />
          </div>
          <div>
            <label htmlFor="password" className={labelClass}>Mot de passe (8 caractères min.)</label>
            <input id="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={inputClass} />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition flex items-center justify-center gap-2 disabled:opacity-60"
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
  );
};

export default CreateCenterPage;
