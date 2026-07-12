import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import en from "./locales/en";
import tw from "./locales/tw";
import fr from "./locales/fr";

export const supportedLanguages = [
  { code: "en", label: "English", nativeLabel: "English", flag: "🇬🇧" },
  { code: "tw", label: "Twi", nativeLabel: "Akan-Twi", flag: "🇬🇭" },
  { code: "fr", label: "French", nativeLabel: "Français", flag: "🇫🇷" },
] as const;

export type SupportedLanguageCode = (typeof supportedLanguages)[number]["code"];

export type ChatbotLanguage = "english" | "twi" | "french";

// Maps a UI language code to the language identifier the chatbot edge function expects.
export const chatbotLanguageFor = (code: string): ChatbotLanguage => {
  if (code.startsWith("tw")) return "twi";
  if (code.startsWith("fr")) return "french";
  return "english";
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      tw: { translation: tw },
      fr: { translation: fr },
    },
    fallbackLng: "en",
    supportedLngs: ["en", "tw", "fr"],
    nonExplicitSupportedLngs: true,
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
      lookupLocalStorage: "pregcare-language",
    },
  });

export default i18n;
