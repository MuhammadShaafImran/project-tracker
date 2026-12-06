"use client";

import { useEffect } from "react";

/**
 * Registers the offline shell service worker after the first paint.
 *
 * The registration bypasses the HTTP cache and re-checks for a new worker
 * whenever the tab regains focus, so a deploy's new CSS and JS replace the
 * old shell instead of being served from a stale precache.
 */
export function PwaRegister() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    let cancelled = false;
    let refreshing = false;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          updateViaCache: "none",
        });
        if (cancelled) return;
        const check = () => {
          registration.update().catch(() => {
            /* offline or the server is unreachable; the cached shell still works */
          });
        };
        check();
        window.addEventListener("focus", check);
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") check();
        });
      } catch {
        /* the app works fine without offline support */
      }
    };

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  return null;
}
