import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  Building2,
  Users,
  GraduationCap,
  CreditCard,
  AlertTriangle,
  Plus,
  ChevronRight,
  Layers,
  Moon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import api from "../../api/client.ts";
import { KpiCard } from "../../components/common/KpiCard.tsx";
import { LoadingSpinner } from "../../components/common/LoadingSpinner.tsx";
import { formatCurrency } from "../../utils/format.ts";
import {
  ManagedCenter,
  PlatformOverview,
  formatLastActivity,
  isDormant,
  monthLabel,
  INACTIVITY_DAYS,
} from "./superAdmin.ts";

export const SuperAdminDashboard: React.FC = () => {
  const [overview, setOverview] = useState<PlatformOverview | null>(null);
  const [centers, setCenters] = useState<ManagedCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/centers/overview");
      setOverview(res.data.overview);
      setCenters(res.data.centers || []);
    } catch (err) {
      setError(
        (axios.isAxiosError(err) && err.response?.data?.message) ||
          "Impossible de charger la vue d'ensemble."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" label="Chargement de la plateforme..." />
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-700 p-6 rounded-2xl max-w-lg mx-auto text-center">
        <AlertTriangle className="w-10 h-10 mx-auto text-rose-600 mb-3" />
        <p className="text-sm mb-4">{error || "Données indisponibles"}</p>
        <button
          onClick={load}
          className="px-4 py-2 bg-rose-600 text-white font-bold text-xs rounded-xl hover:bg-rose-700 transition"
        >
          Réessayer
        </button>
      </div>
    );
  }

  const chartData = overview.monthly.map((m) => ({ ...m, name: monthLabel(m.month) }));
  const topCenters = [...centers].sort((a, b) => b.students.active - a.students.active).slice(0, 6);
  const alerts = [
    ...centers
      .filter((c) => c.status === "inactive")
      .map((c) => ({ center: c, text: "Centre suspendu", tone: "slate" })),
    ...centers
      .filter((c) => c.status === "active" && isDormant(c))
      .map((c) => ({ center: c, text: `Aucune connexion depuis ${INACTIVITY_DAYS} jours`, tone: "amber" })),
    ...centers
      .filter((c) => c.status === "active" && c.finance.overdueCount > 0)
      .map((c) => ({
        center: c,
        text: `${c.finance.overdueCount} facture(s) en retard · ${formatCurrency(c.finance.overdue)}`,
        tone: "rose",
      })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Vue d'ensemble de la plateforme
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Les centres que vous avez créés, leurs effectifs et leur activité
          </p>
        </div>
        <Link
          to="/super-admin/centers/new"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          Créer un centre
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Centres"
          value={`${overview.centers.active} actif(s)`}
          subtitle={`${overview.centers.total} au total · ${overview.centers.suspended} suspendu(s) · ${overview.centers.newThisMonth} ce mois`}
          icon={<Building2 className="w-5 h-5 text-rose-600" />}
        />
        <KpiCard
          title="Élèves actifs"
          value={overview.students.active}
          subtitle={`${overview.students.total} inscrits au total`}
          icon={<Users className="w-5 h-5 text-slate-800" />}
        />
        <KpiCard
          title="Équipes pédagogiques"
          value={`${overview.staff.teachers} professeur(s)`}
          subtitle={`${overview.staff.managers} responsable(s) · ${overview.groups.active} groupe(s) actif(s)`}
          icon={<GraduationCap className="w-5 h-5 text-blue-600" />}
        />
        <KpiCard
          title="Encaissé par les centres"
          value={formatCurrency(overview.finance.collected)}
          subtitle={`${formatCurrency(overview.finance.outstanding)} restant dû · ${formatCurrency(overview.finance.overdue)} en retard`}
          icon={<CreditCard className="w-5 h-5 text-emerald-600" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
          <div className="mb-5">
            <h3 className="text-base font-extrabold text-slate-900">Croissance</h3>
            <p className="text-xs text-slate-400">Nouveaux centres et nouveaux élèves sur 6 mois</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "#F8FAFC" }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="newStudents" name="Nouveaux élèves" fill="#0F172A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="newCenters" name="Nouveaux centres" fill="#E11D48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
          <h3 className="text-base font-extrabold text-slate-900 mb-1">À surveiller</h3>
          <p className="text-xs text-slate-400 mb-4">Centres suspendus, inactifs ou avec impayés</p>
          {alerts.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Rien à signaler.</p>
          ) : (
            <ul className="space-y-2.5 max-h-64 overflow-y-auto">
              {alerts.map(({ center, text, tone }, idx) => (
                <li key={`${center._id}-${idx}`}>
                  <Link
                    to={`/super-admin/centers/${center._id}`}
                    className="flex items-start gap-3 p-3 rounded-2xl hover:bg-slate-50 border border-slate-100"
                  >
                    {tone === "amber" ? (
                      <Moon className="w-4 h-4 mt-0.5 text-amber-500 shrink-0" />
                    ) : (
                      <AlertTriangle
                        className={`w-4 h-4 mt-0.5 shrink-0 ${tone === "rose" ? "text-rose-600" : "text-slate-400"}`}
                      />
                    )}
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-slate-900 truncate">{center.name}</span>
                      <span className="block text-[11px] text-slate-500">{text}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Centres les plus actifs</h3>
            <p className="text-xs text-slate-400">Classés par nombre d'élèves actifs</p>
          </div>
          <Link
            to="/super-admin/centers"
            className="text-xs font-bold text-rose-600 hover:underline inline-flex items-center gap-1"
          >
            Tous les centres <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        {topCenters.length === 0 ? (
          <div className="p-10 text-center">
            <Building2 className="w-10 h-10 mx-auto text-slate-300 mb-3" />
            <p className="text-sm font-semibold text-slate-700">Aucun centre pour le moment</p>
            <p className="text-xs text-slate-400 mt-1">Créez le premier centre de vos clients.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-100">
                  <th className="py-3 px-6 font-semibold">Centre</th>
                  <th className="py-3 px-4 font-semibold text-center">Élèves</th>
                  <th className="py-3 px-4 font-semibold text-center">Professeurs</th>
                  <th className="py-3 px-4 font-semibold text-center">Groupes</th>
                  <th className="py-3 px-4 font-semibold">Encaissé</th>
                  <th className="py-3 px-4 font-semibold">Dernière activité</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {topCenters.map((center) => (
                  <tr key={center._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6">
                      <Link to={`/super-admin/centers/${center._id}`} className="font-bold text-slate-900 hover:text-rose-600">
                        {center.name}
                      </Link>
                      {center.status === "inactive" && (
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">
                          Suspendu
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-800">{center.students.active}</td>
                    <td className="py-3 px-4 text-center font-bold text-slate-800">{center.staff.teachers}</td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 text-slate-700">
                        <Layers className="w-3 h-3 text-slate-400" /> {center.groups.active}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                      {formatCurrency(center.finance.collected)}
                    </td>
                    <td className={`py-3 px-4 whitespace-nowrap ${isDormant(center) ? "text-amber-600 font-semibold" : "text-slate-500"}`}>
                      {formatLastActivity(center.lastActivityAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default SuperAdminDashboard;
