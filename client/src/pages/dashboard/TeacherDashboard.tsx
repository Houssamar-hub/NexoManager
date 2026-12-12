import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Layers, Users, CalendarCheck2, Clock, AlertTriangle } from "lucide-react";
import api from "../../api/client.ts";
import { useAuth } from "../../context/AuthContext.tsx";
import { Group } from "../../types/index.ts";
import { KpiCard } from "../../components/common/KpiCard.tsx";
import { LoadingSpinner } from "../../components/common/LoadingSpinner.tsx";
import { EmptyState } from "../../components/common/EmptyState.tsx";
import { casablancaDateInput } from "../../utils/format.ts";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_LABELS: Record<string, string> = {
  Monday: "Lundi",
  Tuesday: "Mardi",
  Wednesday: "Mercredi",
  Thursday: "Jeudi",
  Friday: "Vendredi",
  Saturday: "Samedi",
  Sunday: "Dimanche",
};

export const TeacherDashboard: React.FC = () => {
  const { user } = useAuth();
  const [groups, setGroups] = useState<Group[]>([]);
  const [attendanceRate, setAttendanceRate] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [groupsRes, statsRes] = await Promise.all([
        api.get("/groups", { params: { status: "active" } }),
        api.get("/attendance/statistics"),
      ]);
      setGroups(groupsRes.data.groups || []);
      setAttendanceRate(statsRes.data.statistics?.attendanceRate ?? 0);
    } catch (err) {
      console.error("Teacher dashboard error:", err);
      setError("Impossible de charger vos groupes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" label="Chargement de vos groupes..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-700 p-6 rounded-2xl max-w-lg mx-auto text-center">
        <AlertTriangle className="w-10 h-10 mx-auto text-rose-600 mb-3" />
        <p className="text-sm mb-4">{error}</p>
        <button
          onClick={fetchData}
          className="px-4 py-2 bg-rose-600 text-white font-bold text-xs rounded-xl hover:bg-rose-700 transition"
        >
          Réessayer
        </button>
      </div>
    );
  }

  const todayDate = casablancaDateInput();
  const today = DAYS[new Date(`${todayDate}T12:00:00Z`).getUTCDay()];
  const totalStudents = groups.reduce(
    (sum, g) => sum + (g.enrolledCount ?? g.students?.length ?? 0),
    0
  );
  const todaySessions = groups
    .flatMap((g) =>
      (g.schedule || [])
        .filter((slot) => slot.day === today)
        .map((slot) => ({ group: g, slot }))
    )
    .sort((a, b) => a.slot.startTime.localeCompare(b.slot.startTime));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Bonjour, {user?.fullName}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Vos groupes, vos séances du jour et la saisie des présences
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard title="Mes groupes actifs" value={groups.length} icon={<Layers className="w-6 h-6" />} />
        <KpiCard title="Élèves suivis" value={totalStudents} icon={<Users className="w-6 h-6" />} />
        <KpiCard
          title="Taux d'assiduité"
          value={`${attendanceRate}%`}
          icon={<CalendarCheck2 className="w-6 h-6" />}
        />
      </div>

      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Clock className="w-4 h-4 text-rose-600" />
          <span>Séances d'aujourd'hui ({DAY_LABELS[today]})</span>
        </h3>
        {todaySessions.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            Aucune séance prévue aujourd'hui.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {todaySessions.map(({ group, slot }, idx) => (
              <div key={`${group._id}-${idx}`} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{group.name}</p>
                  <p className="text-xs text-slate-500">
                    {slot.startTime} - {slot.endTime} • {group.subject}
                  </p>
                </div>
                <Link
                  to={`/attendance?group=${group._id}&date=${todayDate}&time=${encodeURIComponent(slot.startTime)}`}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-sm"
                >
                  Faire l'appel
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
          <Layers className="w-4 h-4 text-purple-600" />
          <span>Mes groupes</span>
        </h3>
        {groups.length === 0 ? (
          <EmptyState
            title="Aucun groupe assigné"
            description="Aucun groupe ne vous est encore attribué. Contactez l'administration du centre."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {groups.map((g) => (
              <Link
                key={g._id}
                to={`/groups/${g._id}`}
                className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm hover:border-blue-300 transition"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                  {g.subject}
                </span>
                <h4 className="text-sm font-bold text-slate-900 mt-1.5">{g.name}</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {g.schoolLevel} • {g.enrolledCount ?? g.students?.length ?? 0} / {g.capacity} élèves
                </p>
                <p className="text-[11px] text-slate-400 mt-2">
                  {(g.schedule || [])
                    .map((s) => `${DAY_LABELS[s.day]?.slice(0, 3) || s.day} ${s.startTime}`)
                    .join(" • ") || "Aucun créneau"}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
