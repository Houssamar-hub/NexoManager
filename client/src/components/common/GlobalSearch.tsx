import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import api from "../../api/client.ts";
import { Group, Student } from "../../types/index.ts";

type Results = { students: Student[]; groups: Group[] };

export const GlobalSearch: React.FC = () => {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<Results | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const search = query.trim();
    setResults(null);
    setError("");
    setLoading(false);
    if (!search) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const [students, groups] = await Promise.all([
          api.get("/students", { params: { search, limit: 5 }, signal: controller.signal }),
          api.get("/groups", { params: { search, limit: 5 }, signal: controller.signal }),
        ]);
        if (!controller.signal.aborted) {
          if (!students.data.success || !groups.data.success) {
            throw new Error("Recherche impossible");
          }
          setResults({ students: students.data.students, groups: groups.data.groups });
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error("Global search failed:", err);
          setError("Impossible de lancer la recherche. Réessayez.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const firstResult = results?.students[0]
    ? `/students/${results.students[0]._id}`
    : results?.groups[0]
      ? `/groups/${results.groups[0]._id}`
      : null;

  return (
    <div
      className="relative order-last w-full md:order-none md:w-44 md:ml-auto xl:w-64 min-w-0"
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        aria-label="Rechercher un élève ou un groupe"
        value={query}
        onChange={(event) => {
          setResults(null);
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setQuery("");
          if (event.key === "Enter" && firstResult) {
            setQuery("");
            navigate(firstResult);
          }
        }}
        placeholder="Rechercher élève, groupe..."
        className="pl-9 pr-4 py-2 bg-slate-50 hover:bg-slate-100/70 focus:bg-white text-sm rounded-full border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-rose-500 w-full transition"
      />
      {focused && query.trim() && (
        <div className="absolute right-0 mt-2 w-full md:w-72 max-h-[50dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl z-50 p-2 text-xs" aria-live="polite">
          {loading && <p className="p-3 text-slate-500">Recherche en cours...</p>}
          {error && <p className="p-3 text-rose-600" role="alert">{error}</p>}
          {results && !loading && !error && (
            <>
              {results.students.length === 0 && results.groups.length === 0 && (
                <p className="p-3 text-slate-500">Aucun résultat.</p>
              )}
              {results.students.map((student) => (
                <Link key={student._id} to={`/students/${student._id}`} onClick={() => setQuery("")} className="block rounded-xl p-3 hover:bg-slate-50">
                  <span className="font-bold text-slate-800">{student.firstName} {student.lastName}</span>
                  <span className="block text-slate-500">Élève{student.registrationNumber ? ` · ${student.registrationNumber}` : ""}</span>
                </Link>
              ))}
              {results.groups.map((group) => (
                <Link key={group._id} to={`/groups/${group._id}`} onClick={() => setQuery("")} className="block rounded-xl p-3 hover:bg-slate-50">
                  <span className="font-bold text-slate-800">{group.name}</span>
                  <span className="block text-slate-500">Groupe · {group.subject}</span>
                </Link>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};
