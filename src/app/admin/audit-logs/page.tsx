"use client";

import { useState, useEffect, useCallback } from "react";
import { ShieldCheck, Search, RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";

interface AuditLogEntry {
  _id: string;
  userId?: string;
  userName?: string;
  userRole?: string;
  action: string;
  section?: string;
  previousValue?: unknown;
  updatedValue?: unknown;
  details?: string;
  ipAddress?: string;
  createdAt: string;
}

function formatValue(val: unknown): string {
  if (val === undefined || val === null) return "—";
  if (typeof val === "string") return val;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [userFilter, setUserFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [actionFilter, setActionFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "25");
      if (userFilter.trim()) params.set("user", userFilter.trim());
      if (roleFilter !== "ALL") params.set("role", roleFilter);
      if (actionFilter.trim()) params.set("action", actionFilter.trim());
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);

      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load audit logs");
      }
      setLogs(json.data || []);
      setTotalPages(json.pagination?.totalPages || 1);
      setTotal(json.pagination?.total || 0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  }, [page, userFilter, roleFilter, actionFilter, startDate, endDate]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleReset = () => {
    setUserFilter("");
    setRoleFilter("ALL");
    setActionFilter("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Centralized Audit Logs</h1>
            <p className="text-sm text-slate-500">
              Immutable activity records for all Admins, Doctors, and Staff accounts ({total} total)
            </p>
          </div>
        </div>
        <button
          onClick={fetchLogs}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter by user name or ID..."
            value={userFilter}
            onChange={(e) => {
              setUserFilter(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="ALL">All Roles</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="DOCTOR">Doctor</option>
          <option value="CLINIC_MANAGER">Clinic Manager</option>
          <option value="PHARMACY_STAFF">Pharmacy Staff</option>
          <option value="THERAPIST">Therapist</option>
        </select>

        <input
          type="text"
          placeholder="Action (e.g. SETTING_UPDATED)"
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />

        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
          title="Start Date"
        />

        <div className="flex gap-2">
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            title="End Date"
          />
          <button
            onClick={handleReset}
            className="px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors shrink-0"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        {error ? (
          <div className="p-8 text-center text-red-600 text-sm">{error}</div>
        ) : loading ? (
          <div className="p-8 text-center text-slate-500 text-sm">Loading audit logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">No audit records match the selected filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Section / Setting</th>
                  <th className="py-3 px-4">Previous → Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600 text-xs">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{log.userName || "System"}</div>
                      {log.userId && (
                        <div className="text-xs text-slate-400 font-mono">{log.userId}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                        {log.userRole || "SYSTEM"}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-emerald-700 font-semibold">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {log.section || log.details || "—"}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-md whitespace-normal break-words">
                      {log.previousValue !== undefined || log.updatedValue !== undefined ? (
                        typeof log.updatedValue === "object" &&
                        log.updatedValue !== null &&
                        !Array.isArray(log.updatedValue) ? (
                          <div className="space-y-1">
                            {Object.keys(log.updatedValue).map((key) => (
                              <div key={key} className="leading-relaxed">
                                <span className="font-semibold text-slate-700">{key}:</span>{" "}
                                <span className="text-rose-600 line-through mr-1">
                                  {formatValue((log.previousValue as Record<string, unknown> | undefined)?.[key])}
                                </span>
                                →
                                <span className="text-emerald-700 font-medium ml-1">
                                  {formatValue((log.updatedValue as Record<string, unknown>)[key])}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span>
                            <span className="text-rose-600 line-through mr-1.5">
                              {formatValue(log.previousValue)}
                            </span>
                            →
                            <span className="text-emerald-700 font-medium ml-1.5">
                              {formatValue(log.updatedValue)}
                            </span>
                          </span>
                        )
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-100"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-100"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
