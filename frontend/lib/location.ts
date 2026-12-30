"use client";

import { useCallback, useEffect, useState } from "react";

const CITY_STORAGE_KEY = "dealbay_selected_city";
const CITY_EVENT = "dealbay:city-change";

export const POPULAR_MOBILE_CITIES = [
  "All India",
  "Hyderabad",
  "Bengaluru",
  "Chennai",
  "Mumbai",
  "Pune",
  "Delhi",
  "Vijayawada",
  "Visakhapatnam",
  "Ahmedabad",
  "Jaipur",
  "Kochi",
  "Warangal",
];

export function useSelectedCity(): [string, (city: string) => void] {
  const [city, setCityState] = useState<string>("All India");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CITY_STORAGE_KEY);
      if (saved) setCityState(saved);
    } catch {
      // ignore storage errors
    }

    const onSync = (ev: Event) => {
      const custom = ev as CustomEvent<string>;
      if (typeof custom.detail === "string") setCityState(custom.detail);
    };
    window.addEventListener(CITY_EVENT, onSync);
    return () => window.removeEventListener(CITY_EVENT, onSync);
  }, []);

  const setCity = useCallback((nextCity: string) => {
    const clean = nextCity.trim() || "All India";
    setCityState(clean);
    try {
      window.localStorage.setItem(CITY_STORAGE_KEY, clean);
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent<string>(CITY_EVENT, { detail: clean }));
  }, []);

  return [city, setCity];
}
