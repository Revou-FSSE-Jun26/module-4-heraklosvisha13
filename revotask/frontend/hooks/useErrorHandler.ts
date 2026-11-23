"use client";
import { useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/errors";
import { notify } from "@/lib/toast";

/** Single place that turns a thrown error into a toast (and handles 401). */
export function useErrorHandler() {
  const { logout } = useAuth();
  return useCallback(
    (err: unknown) => {
      if (err instanceof ApiError) {
        // logout() clears the session and redirects to /login.
        if (err.status === 401) logout();
        notify.error(err.message);
      } else {
        notify.error("Something went wrong");
      }
    },
    [logout],
  );
}
