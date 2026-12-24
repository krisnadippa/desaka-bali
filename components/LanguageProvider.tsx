"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Globe } from "lucide-react";

export type SiteLang = "en" | "id";

interface LanguageContextValue {
  lang: SiteLang;
  setLang: (next: SiteLang) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  toggleLang: () => {},
});

const STORAGE_KEY = "desaka-site-lang";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<SiteLang>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "id" || saved === "en") {
        setLangState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLang = (next: SiteLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const toggleLang = () => setLang(lang === "en" ? "id" : "en");

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className={`inline-flex items-center rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-0.5 text-[12px] font-semibold ${className}`}
      role="group"
      aria-label="Language switcher"
    >
      <span className="pl-2 pr-1 text-[#57534E] hidden sm:inline-flex items-center">
        <Globe className="w-3.5 h-3.5" aria-hidden="true" />
      </span>
      <button
        type="button"
        onClick={() => setLang("en")}
        className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
          lang === "en"
            ? "bg-[#1C1917] text-white shadow-xs"
            : "text-[#57534E] hover:text-[#1C1917]"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("id")}
        className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
          lang === "id"
            ? "bg-[#1C1917] text-white shadow-xs"
            : "text-[#57534E] hover:text-[#1C1917]"
        }`}
      >
        ID
      </button>
    </div>
  );
}
