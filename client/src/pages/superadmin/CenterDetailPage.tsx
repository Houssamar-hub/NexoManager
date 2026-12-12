import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import {
  ArrowLeft,
  AlertTriangle,
  Building2,
  Mail,
  Phone,
  MapPin,
  Users,
  GraduationCap,
  CreditCard,
  CalendarCheck2,
} from "lucide-react";
import api from "../../api/client.ts";
import { KpiCard } from "../../components/common/KpiCard.tsx";
import { LoadingSpinner } from "../../components/common/LoadingSpinner.tsx";
import { formatCurrency, formatDate } from "../../utils/format.ts";
import {
  ManagedCenter,
  confirmSuspension,
  formatLastActivity,
  isDormant,
  setCenterStatus,
} from "./superAdmin.ts";

interface CenterUser {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: "admin" | "manager" | "teacher";
  status: "active" | "inactive";
  specialization?: string;
  lastLoginAt?: string | null;
}

interface CenterGroup {
  _id: string;
  name: string;
  subject: string;
  schoolLevel?: string;
  status: "active" | "inactive";
  capacity: number;
  enrolled: number;
  teacher: string | null;
}

const ROLE_LABELS: Record<CenterUser["role"], string> = {
  admin: "Administrateur",
  manager: "Responsable",
  teacher: "Professeur",
};

export const CenterDetailPage: React.FC = () => {
  const { id } = useParams();
  const [center, setCenter] = useState<ManagedCenter | null>(null);
  const [users, setUsers] = useState<CenterUser[]>([]);
  const [groups, setGroups] = useState<CenterGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/centers/${id}`);
      setCenter(res.data.center);
      setUsers(res.data.users || []);
      setGroups(res.data.groups || []);
    } catch (err) {
      setError(
        (axios.isAxiosError(err) && err.response?.data?.message) || "Impossible de charger ce centre."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStatus = async () => {
    if (!center) return;
    const next = center.status === "active" ? "inactive" : "active";
    if (next === "inactive" && !confirmSuspension(center)) return;
    setUpdating(true);
    setActionError(null);
    try {
      await setCenterStatus(center, next);
      setCenter({ ...center, status: next });
    } catch (err) {
      setActionError(
        (axios.isAxiosError(err) && err.response?.data?.message) || "Impossible de modifier le statut."
      );
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" label="Chargement du centre..." />
      </div>
    );
  }

  if (error || !center) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-700 p-6 rounded-2xl max-w-lg mx-auto text-center">
        <AlertTriangle className="w-10 h-10 mx-auto text-rose-600 mb-3" />
        <p className="text-sm mb-4">{error || "Centre introuvable"}</p>
        <Link to="/super-admin/centers" className="text-xs font-bold text-rose-700 underline">
          Retour à la liste des centres
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/super-admin/centers"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Tous les centres
      </Link>

      <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{center.name}</h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  center.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                }`}
              >
                {center.status === "active" ? "Actif" : "Suspendu"}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
              {center.email && (
                <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />{center.email}</span>
              )}
              {center.phone && (
                <span className="inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" />{center.phone}</span>
              )}
              {center.address && (
                <span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{center.address}</span>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Créé le {formatDate(center.createdAt)} · Dernière activité :{" "}
              <span className={isDormant(center) ? "text-amber-600 font-semibold" : ""}>
                {formatLastActivity(center.lastActivityAt)}
              </span>
            </p>
          </div>
        </div>
        <div className="flex flex-col items-start md:items-end gap-2">
          <button
            type="button"
            disabled={updating}
            onClick={toggleStatus}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition disabled:opacity-60 ${
              center.status === "active"
                ? "text-rose-700 bg-rose-50 hover:bg-rose-100"
                : "text-white bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {center.status === "active" ? "Suspendre le centre" : "Réactiver le centre"}
          </button>
          {actionError && <p role="alert" className="text-xs text-rose-700">{actionError}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Élèves"
          value={`${center.students.active} actif(s)`}
          subtitle={`${center.students.total} au total · +${center.students.newThisMonth} ce mois`}
          icon={<Users className="w-5 h-5 text-slate-800" />}
        />
        <KpiCard
          title="Équipe"
          value={`${center.staff.teachers} professeur(s)`}
          subtitle={`${center.staff.managers} responsable(s) · ${center.staff.admins} admin(s) · ${center.groups.active} groupe(s)`}
          icon={<GraduationCap className="w-5 h-5 text-blue-600" />}
        />
        <KpiCard
          title="Encaissé"
          value={formatCurrency(center.finance.collected)}
          subtitle={`${formatCurrency(center.finance.outstanding)} restant dû · ${formatCurrency(center.finance.overdue)} en retard`}
          icon={<CreditCard className="w-5 h-5 text-emerald-600" />}
        />
        <KpiCard
          title="Assiduité (30 jours)"
          value={center.attendance.rate30d === null ? "—" : `${center.attendance.rate30d}%`}
          subtitle={`${center.attendance.records30d} pointage(s) enregistrés`}
          icon={<CalendarCheck2 className="w-5 h-5 text-rose-600" />}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <h2 className="px-5 py-4 border-b border-slate-100 text-sm font-extrabold text-slate-900">
            Comptes du centre ({users.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-100">
                  <th className="py-2.5 px-5 font-semibold">Nom</th>
                  <th className="py-2.5 px-4 font-semibold">Rôle</th>
                  <th className="py-2.5 px-4 font-semibold">Dernière connexion</th>
                  <th className="py-2.5 px-4 font-semibold">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="py-2.5 px-5">
                      <p className="font-semibold text-slate-800">{u.fullName}</p>
                      <p className="text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {ROLE_LABELS[u.role]}
                      {u.specialization && <span className="block text-slate-400">{u.specialization}</span>}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                      {formatLastActivity(u.lastLoginAt ?? null)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className={u.status === "active" ? "text-emerald-700 font-semibold" : "text-slate-400"}>
                        {u.status === "active" ? "Actif" : "Désactivé"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <h2 className="px-5 py-4 border-b border-slate-100 text-sm font-extrabold text-slate-900">
            Groupes ({groups.length})
          </h2>
          {groups.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-400">Aucun groupe créé.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-100">
                    <th className="py-2.5 px-5 font-semibold">Groupe</th>
                    <th className="py-2.5 px-4 font-semibold">Professeur</th>
                    <th className="py-2.5 px-4 font-semibold text-center">Effectif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {groups.map((g) => (
                    <tr key={g._id} className={g.status === "inactive" ? "opacity-60" : ""}>
                      <td className="py-2.5 px-5">
                        <p className="font-semibold text-slate-800">{g.name}</p>
                        <p className="text-slate-400">{[g.subject, g.schoolLevel].filter(Boolean).join(" · ")}</p>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{g.teacher || "Non assigné"}</td>
                      <td className="py-2.5 px-4 text-center font-bold text-slate-800">
                        {g.enrolled} / {g.capacity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default CenterDetailPage;
