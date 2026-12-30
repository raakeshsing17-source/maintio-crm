import { Building2, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import type { SearchResponse } from "../../lib/types";

export function SearchPanel({ query, results }: { query: string; results: SearchResponse }) {
  const hasQuery = query.trim().length > 0;
  const hasResults = results.companies.length > 0 || results.people.length > 0;

  if (!hasQuery) return null;

  return (
    <div className="absolute right-0 top-full z-30 mt-2 w-full overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
      {hasResults ? (
        <div className="max-h-80 overflow-y-auto p-2">
          {results.companies.length > 0 ? (
            <div>
              <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Companies</p>
              {results.companies.map((company) => (
                <Link className="search-result" key={company.id} to={`/companies/${company.id}`}>
                  <Building2 className="h-4 w-4 text-slate-400" />
                  <span>
                    <span className="block text-sm font-medium text-slate-900">{company.name}</span>
                    <span className="block text-xs text-slate-500">{company.location || "Location not set"}</span>
                  </span>
                </Link>
              ))}
            </div>
          ) : null}
          {results.people.length > 0 ? (
            <div className="mt-2">
              <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-400">People</p>
              {results.people.map((person) => (
                <Link className="search-result" key={person.id} to={`/people/${person.id}`}>
                  <UserRound className="h-4 w-4 text-slate-400" />
                  <span>
                    <span className="block text-sm font-medium text-slate-900">{person.name}</span>
                    <span className="block text-xs text-slate-500">
                      {person.designation || "Designation not set"} at {person.companyName}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="p-4 text-sm text-slate-500">No matching company or person found.</div>
      )}
    </div>
  );
}
