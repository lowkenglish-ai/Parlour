export interface SupportLink {
  /** Identificador estable de la plataforma. */
  id: string;
  /** Enlace real de donación (Ko-fi, Cafecito, Buy Me a Coffee, PayPal, etc.). */
  url: string;
  /** Nombre corto de la plataforma (ej. "Ko-fi", "Cafecito"). */
  platformLabel: string;
}

export interface SupportConfig {
  /**
   * Lista de enlaces reales de donación. Solo se muestran los que pasan validación URL.
   * Mientras esté vacía, la tarjeta solo muestra la opción de compartir Parlour para evitar
   * enlaces rotos o falsos.
   */
  links: SupportLink[];
}

export const SUPPORT_CONFIG: SupportConfig = {
  links: [
    {
      id: 'kofi',
      url: 'https://ko-fi.com/lowkenglish/goal?g=0',
      platformLabel: 'Ko-fi',
    },
    {
      id: 'cafecito',
      url: 'https://cafecito.app/lowk-english1',
      platformLabel: 'Cafecito',
    },
  ],
};
