import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Building2, Plus, RefreshCw, Search } from "lucide-react";
import api from "../../api/client.ts";
import { formatCurrency, formatDate } from "../../utils/format.ts";
import {
  ManagedCenter,
  confirmSuspension,
  formatLastActivity,
  isDormant,
  setCenterStatus,
} from "./superAdmin.ts";

export const CentersPage: React.FC = () => {
  const [centers, setCenters] = useState<ManagedCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive" | "dormant">("");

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
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return centers.filter((c) => {
      if (statusFilter === "dormant" && !(c.status === "active" && isDormant(c))) return false;
      if ((statusFilter === "active" || statusFilter === "inactive") && c.status !== statusFilter) return false;
      if (!term) return true;
      return [c.name, c.email, c.phone, c.admin?.fullName, c.admin?.email]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [centers, search, statusFilter]);

  const toggleStatus = async (center: ManagedCenter) => {
    const next = center.status === "active" ? "inactive" : "active";
    if (next === "inactive" && !confirmSuspension(center)) return;
    setUpdatingId(center._id);
    setError(null);
    try {
      await setCenterStatus(center, next);
      setCenters((prev) => prev.map((c) => (c._id === center._id ? { ...c, status: next } : c)));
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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Centres</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {centers.length} centre(s) créé(s) sur la plateforme
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"
            title="Actualiser"
            aria-label="Actualiser"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <Link
            to="/super-admin/centers/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Créer un centre
          </Link>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un centre, un responsable, un email..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-700"
          aria-label="Filtrer par statut"
        >
          <option value="">Tous les statuts</option>
          <option value="active">Actifs</option>
          <option value="inactive">Suspendus</option>
          <option value="dormant">Sans activité récente</option>
        </select>
      </div>

      {error && (
        <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </p>
      )}

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-100">
                <th className="py-3 px-5 font-semibold">Centre</th>
                <th className="py-3 px-5 font-semibold">Responsable</th>
                <th className="py-3 px-4 font-semibold text-center">Élèves actifs</th>
                <th className="py-3 px-4 font-semibold text-center">Professeurs</th>
                <th className="py-3 px-4 font-semibold text-center">Responsables</th>
                <th className="py-3 px-4 font-semibold text-center">Groupes</th>
                <th className="py-3 px-4 font-semibold">Encaissé</th>
                <th className="py-3 px-4 font-semibold">Dernière activité</th>
                <th className="py-3 px-4 font-semibold">Statut</th>
                <th className="py-3 px-5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    <Building2 className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    {centers.length === 0 ? "Aucun centre créé pour le moment." : "Aucun centre ne correspond à la recherche."}
                  </td>
                </tr>
              )}
              {filtered.map((center) => (
                <tr key={center._id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-5">
                    <Link to={`/super-admin/centers/${center._id}`} className="font-bold text-slate-900 hover:text-rose-600">
                      {center.name}
                    </Link>
                    <p className="text-slate-400">Créé le {formatDate(center.createdAt)}</p>
                  </td>
                  <td className="py-3 px-5">
                    <p className="font-semibold text-slate-700">{center.admin?.fullName || "-"}</p>
                    <p className="text-slate-400">{center.admin?.email || ""}</p>
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-slate-800">
                    {center.students.active}
                    {center.students.newThisMonth > 0 && (
                      <span className="block text-[10px] font-semibold text-emerald-600">
                        +{center.students.newThisMonth} ce mois
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-slate-800">{center.staff.teachers}</td>
                  <td className="py-3 px-4 text-center font-bold text-slate-800">{center.staff.managers}</td>
                  <td className="py-3 px-4 text-center font-bold text-slate-800">{center.groups.active}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <p className="font-semibold text-slate-800">{formatCurrency(center.finance.collected)}</p>
                    {center.finance.overdue > 0 && (
                      <p className="text-[10px] font-semibold text-rose-600">
                        {formatCurrency(center.finance.overdue)} en retard
                      </p>
                    )}
                  </td>
                  <td className={`py-3 px-4 whitespace-nowrap ${isDormant(center) ? "text-amber-600 font-semibold" : "text-slate-500"}`}>
                    {formatLastActivity(center.lastActivityAt)}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        center.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {center.status === "active" ? "Actif" : "Suspendu"}
                    </span>
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CentersPage;
