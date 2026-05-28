"use client";

import { useEffect, useState } from "react";
import { AUTH_EVENT, getToken } from "./api-client";

export function useIsAuthed() {
  const [authed, setAuthed] = useState(false);
  useEffect(() => {
    setAuthed(!!getToken());
    const sync = () => setAuthed(!!getToken());
    window.addEventListener("storage", sync);
    window.addEventListener(AUTH_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(AUTH_EVENT, sync);
    };
  }, []);
  return authed;
}
