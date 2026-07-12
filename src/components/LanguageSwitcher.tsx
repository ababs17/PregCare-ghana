import React from "react";
import { useTranslation } from "react-i18next";
import { Globe } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { supportedLanguages } from "@/i18n";

const LanguageSwitcher: React.FC = () => {
  const { i18n } = useTranslation();

  const current =
    supportedLanguages.find((lang) => i18n.language.startsWith(lang.code)) ??
    supportedLanguages[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-yellow-300 text-gray-700 hover:bg-yellow-50"
          aria-label="Change language"
        >
          <Globe className="w-4 h-4 mr-1" />
          {current.nativeLabel}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="bg-white z-50">
        {supportedLanguages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => i18n.changeLanguage(lang.code)}
            className={
              current.code === lang.code ? "bg-yellow-50 font-semibold" : ""
            }
          >
            <span className="mr-2">{lang.flag}</span>
            {lang.nativeLabel}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default LanguageSwitcher;
