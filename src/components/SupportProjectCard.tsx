import { useEffect, useRef, useState } from 'react';
import { Check, Coffee, ExternalLink, Heart, Share2 } from 'lucide-react';
import { SUPPORT_CONFIG } from '../data/support';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  buildPublicShareUrl,
  getSupportButtonLabel,
  getValidSupportLinks,
} from '../utils/supportLogic';

export function SupportProjectCard() {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const donationLinks = getValidSupportLinks(SUPPORT_CONFIG.links);
  const hasDonationLinks = donationLinks.length > 0;

  const handleShareApp = async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = buildPublicShareUrl(window.location.origin, window.location.pathname);

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Parlour — Pronunciación y Fluidez en Inglés Americano',
          text: 'Practica fonética IPA, pares mínimos, shadowing y phrasal verbs con audio nativo.',
          url: shareUrl,
        });
        return;
      } catch (err) {
        // User cancelled or browser blocked native share; fall back to clipboard only on non-abort errors
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section
      id="apoyar-proyecto"
      aria-label="Apoyar el proyecto"
      className="rounded-[20px] bg-white border border-[#C0C9BE] p-5 flex flex-col gap-3 scroll-mt-24"
    >
      <div className="flex items-start gap-2.5">
        <Heart className="w-4 h-4 text-[#904D00] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-[#191C1B]">Apoyar el proyecto</h2>
          <p className="mt-0.5 text-xs text-[#414941] leading-relaxed">
            Parlour es gratuito para practicar pronunciación, oído, shadowing y phrasal verbs.
            {hasDonationLinks
              ? ' Si te está sirviendo, puedes apoyarlo en Ko-fi (internacional) o Cafecito (Argentina), o compartirlo con alguien que estudie inglés.'
              : ' Si te está sirviendo, compartir la página con alguien que estudie inglés ayuda muchísimo a que siga creciendo.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {donationLinks.map((link, index) => {
          const isPrimary = index === 0;
          const isCafecito = link.id === 'cafecito' || link.platformLabel?.toLowerCase() === 'cafecito';
          const Icon = isCafecito ? Coffee : Heart;
          return (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                isPrimary
                  ? 'bg-[#003E1C] text-white hover:bg-[#1E5631]'
                  : 'bg-[#FFF6EC] text-[#7A4100] border border-[#E6C8A5] hover:bg-[#FFECD6] dark:bg-[#3A2816] dark:text-[#F4D3AF] dark:border-[#6B4A2B] dark:hover:bg-[#49321C]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{getSupportButtonLabel(link.platformLabel)}</span>
              <ExternalLink className="w-3 h-3 opacity-80 shrink-0" aria-hidden="true" />
            </a>
          );
        })}

        <button
          type="button"
          onClick={() => void handleShareApp()}
          className={`h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
            hasDonationLinks
              ? 'bg-[#F2F4F1] hover:bg-[#E7ECE6] text-[#191C1B] border border-[#C0C9BE]'
              : 'bg-[#003E1C] text-white hover:bg-[#1E5631]'
          }`}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Enlace copiado</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Compartir Parlour</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
