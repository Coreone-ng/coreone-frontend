"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { validMoneyTree, type Organization } from "./model";
import { authRequest, AuthError } from "@/features/auth/client";
let refreshing: Promise<unknown> | undefined;
export async function workspaceRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    key?: string;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const send = () =>
    fetch(`/api/auth/workspace/${path}`, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(options.key ? { "Idempotency-Key": options.key } : {}),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
      signal: options.signal,
    });
  let response = await send();
  if (response.status === 401) {
    try {
      refreshing ??= authRequest("refresh").finally(() => {
        refreshing = undefined;
      });
      await refreshing;
      response = await send();
    } catch {
      throw new AuthError({
        message: "Your session has expired. Please sign in again.",
        status: 401,
      });
    }
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({
    message: "We couldn’t load these details. Please try again.",
  }));
  if (!response.ok) throw new AuthError({ ...data, status: response.status });
  if (!validMoneyTree(data, path.split("/")[2] === "dashboard"))
    throw new AuthError({
      message:
        "An amount can’t be displayed accurately. We’ve hidden the figures to avoid showing incorrect totals.",
    });
  return data as T;
}
export function useResource<T>(
  path?: string,
  load?: (path: string, signal: AbortSignal) => Promise<T>,
) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!!path);
  const [version, setVersion] = useState(0);
  const generation = useRef(0);
  const [stateKey, setStateKey] = useState<string>();
  const key = `${path || ""}:${version}`;
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  useEffect(() => {
    const mine = ++generation.current;
    setStateKey(key);
    setData(undefined);
    setError("");
    if (!path) {
      setLoading(false);
      return;
    }
    const abort = new AbortController();
    setLoading(true);
    const request = load
      ? load(path, abort.signal)
      : workspaceRequest<T>(path, { signal: abort.signal });
    request
      .then((value) => {
        if (mine === generation.current) setData(value);
      })
      .catch((error) => {
        if (!abort.signal.aborted && mine === generation.current)
          setError(
            error instanceof Error ? error.message : "Could not load data.",
          );
      })
      .finally(() => {
        if (mine === generation.current && !abort.signal.aborted)
          setLoading(false);
      });
    return () => abort.abort();
  }, [path, version, key, load]);
  const current = stateKey === key;
  return {
    data: current ? data : undefined,
    setData,
    error: current ? error : "",
    loading: !!path && (!current || (loading && data === undefined && !error)),
    reload,
  };
}
export function errorText(error: unknown) {
  if (error instanceof AuthError) {
    const fields = Object.values(error.fields);
    return [error.message, ...fields].join(" ");
  }
  return error instanceof Error
    ? error.message
    : "Could not complete the request.";
}

async function loadCurrency(path: string, signal: AbortSignal) {
  const business = await workspaceRequest<Organization>(path, { signal });
  if (!/^[A-Z]{3}$/.test(business.base_currency))
    throw Error("We couldn’t confirm the business currency. Please try again.");
  return business.base_currency;
}
export function useBaseCurrency(orgId: string) {
  return useResource(`orgs/${orgId}`, loadCurrency);
}
