// Generic TanStack Query hooks over the existing `api` fetch wrapper.
// Caching + optimistic create/update/delete + toast feedback live here so the
// spec-driven components (ResourceManager, DataTable) stay thin.
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../api.ts";

type Query = Record<string, string | undefined>;

/** All list/item queries for a resource share the `[apiPath, ...]` prefix, so
 *  invalidating `[apiPath]` refetches every cached view of that resource. */
function listKey(apiPath: string, query?: Query): QueryKey {
  return [apiPath, "list", query ?? {}];
}

export function useResourceList<T = any>(
  apiPath: string,
  query?: Query,
  enabled = true,
) {
  return useQuery({
    queryKey: listKey(apiPath, query),
    queryFn: () => api.list<T>(apiPath, query),
    enabled,
  });
}

export function useResourceItem<T = any>(apiPath: string, id?: string) {
  return useQuery({
    queryKey: [apiPath, "item", id],
    queryFn: () => api.get<T>(apiPath, id as string),
    enabled: !!id,
  });
}

type Ctx = { prev: [QueryKey, unknown][] };

/** Snapshot every cached query for this resource so it can be rolled back. */
function snapshot(qc: ReturnType<typeof useQueryClient>, apiPath: string): Ctx {
  return { prev: qc.getQueriesData({ queryKey: [apiPath] }) };
}

function rollback(qc: ReturnType<typeof useQueryClient>, ctx?: Ctx) {
  ctx?.prev.forEach(([key, data]) => qc.setQueryData(key, data));
}

export function useCreateResource(apiPath: string, noun = "Record") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.create(apiPath, body),
    onSuccess: () => toast.success(`${noun} created`),
    onError: (e: any) => toast.error(e?.message ?? "Create failed"),
    onSettled: () => qc.invalidateQueries({ queryKey: [apiPath] }),
  });
}

export function useUpdateResource(apiPath: string, noun = "Record") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      api.update(apiPath, id, body),
    onMutate: async ({ id, body }) => {
      await qc.cancelQueries({ queryKey: [apiPath] });
      const ctx = snapshot(qc, apiPath);
      qc.setQueriesData({ queryKey: [apiPath] }, (old: any) => {
        if (Array.isArray(old))
          return old.map((r) => (r?.id === id ? { ...r, ...body } : r));
        if (old && old.id === id) return { ...old, ...body };
        return old;
      });
      return ctx;
    },
    onError: (e: any, _vars, ctx) => {
      rollback(qc, ctx);
      toast.error(e?.message ?? "Update failed");
    },
    onSuccess: () => toast.success(`${noun} updated`),
    onSettled: () => qc.invalidateQueries({ queryKey: [apiPath] }),
  });
}

export function useDeleteResource(apiPath: string, noun = "Record") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.remove(apiPath, id),
    onMutate: async (id: string) => {
      await qc.cancelQueries({ queryKey: [apiPath] });
      const ctx = snapshot(qc, apiPath);
      qc.setQueriesData({ queryKey: [apiPath] }, (old: any) =>
        Array.isArray(old) ? old.filter((r) => r?.id !== id) : old,
      );
      return ctx;
    },
    onError: (e: any, _id, ctx) => {
      rollback(qc, ctx);
      toast.error(e?.message ?? "Delete failed");
    },
    onSuccess: () => toast.success(`${noun} deleted`),
    onSettled: () => qc.invalidateQueries({ queryKey: [apiPath] }),
  });
}

/** Delete many records at once. The client loops `api.remove` (no bulk endpoint);
 *  removals are optimistic across every cached list and reported with one toast. */
export function useBulkDeleteResource(apiPath: string, noun = "Record") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      Promise.all(ids.map((id) => api.remove(apiPath, id))),
    onMutate: async (ids: string[]) => {
      await qc.cancelQueries({ queryKey: [apiPath] });
      const ctx = snapshot(qc, apiPath);
      const idSet = new Set(ids);
      qc.setQueriesData({ queryKey: [apiPath] }, (old: any) =>
        Array.isArray(old) ? old.filter((r) => !idSet.has(r?.id)) : old,
      );
      return ctx;
    },
    onError: (e: any, _ids, ctx) => {
      rollback(qc, ctx);
      toast.error(e?.message ?? "Delete failed");
    },
    onSuccess: (_data, ids) =>
      toast.success(`${ids.length} ${noun.toLowerCase()}${ids.length === 1 ? "" : "s"} deleted`),
    onSettled: () => qc.invalidateQueries({ queryKey: [apiPath] }),
  });
}
