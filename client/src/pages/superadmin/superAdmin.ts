import api from "../../api/client.ts";

export interface CenterStats {
  students: { active: number; total: number; newThisMonth: number };
  staff: { admins: number; managers: number; teachers: number };
  groups: { active: number; total: number };
  finance: {
    billed: number;
    collected: number;
    outstanding: number;
    overdue: number;
    overdueCount: number;
    collectedThisMonth: number;
  };
  attendance: { records30d: number; rate30d: number | null };
  lastActivityAt: string | null;
}

export interface ManagedCenter extends CenterStats {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  status: "active" | "inactive";
  createdAt: string;
  admin: { fullName: string; email: string; phone?: string } | null;
}

export interface PlatformOverview {
  centers: { total: number; active: number; suspended: number; newThisMonth: number };
  students: { active: number; total: number };
  staff: { teachers: number; managers: number; admins: number };
  groups: { active: number };
  finance: { collected: number; collectedThisMonth: number; outstanding: number; overdue: number };
  attendanceRate30d: number | null;
  inactiveCenters: number;
  monthly: { month: string; newCenters: number; newStudents: number }[];
}

export const INACTIVITY_DAYS = 14;

// A center is dormant when nobody logged in for INACTIVITY_DAYS (counting from creation if never used)
export const isDormant = (center: ManagedCenter) =>
  new Date(center.lastActivityAt || center.createdAt).getTime() < Date.now() - INACTIVITY_DAYS * 86400000;

export const setCenterStatus = (center: ManagedCenter, status: "active" | "inactive") =>
  api.patch(`/centers/${center._id}/status`, { status });

export const confirmSuspension = (center: ManagedCenter) =>
  window.confirm(
    `Suspendre « ${center.name} » ? Ses utilisateurs seront déconnectés et ne pourront plus se connecter.`
  );

export const formatLastActivity = (value: string | null) => {
  if (!value) return "Jamais connecté";
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
  if (days <= 0) return "Aujourd'hui";
  if (days === 1) return "Hier";
  return `Il y a ${days} jours`;
};

export const monthLabel = (month: string) =>
  new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`)
  );
