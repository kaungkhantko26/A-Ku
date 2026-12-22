import { RELEASES_URL, openExternalLink } from "@/lib/app-links";
import { t } from "@/lib/i18n";

/** Opens this app's GitHub Releases page. Private-repo update checks cannot read release metadata without a token. */
export function ReleasesLink({ className = "ui-button" }: { className?: string }) {
  return (
    <button type="button" data-releases-link="" className={className} onClick={() => void openExternalLink(RELEASES_URL).catch(() => {})}>
      {t("about.releases")}
    </button>
  );
}
