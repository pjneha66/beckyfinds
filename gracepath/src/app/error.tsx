"use client";

import React from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const clearAndReload = async () => {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  return (
    <div className="max-w-md mx-auto my-12 p-6 rounded-2xl border space-y-4 text-center" style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}>
      <h1 className="font-display text-xl font-semibold">Something went wrong</h1>
      <p className="text-xs" style={{ color: "var(--gp-muted)" }}>
        {error?.message || "A client-side error occurred."}
      </p>
      <div className="flex justify-center gap-2">
        <button
          type="button"
          onClick={() => reset()}
          className="px-4 py-2 rounded-xl border text-xs font-medium"
          style={{ borderColor: "var(--gp-border)" }}
        >
          Try Again
        </button>
        <button
          type="button"
          onClick={clearAndReload}
          className="px-4 py-2 rounded-xl text-xs font-semibold"
          style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
        >
          Clear Cache &amp; Reload
        </button>
      </div>
    </div>
  );
}
