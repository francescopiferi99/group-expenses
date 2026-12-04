import React from 'react';

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

const BaseSvg: React.FC<IconProps> = ({ size = 20, className = '', children, ...rest }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.85}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    {...rest}
  >
    {children}
  </svg>
);

/* ==========================================================================
   BRAND & AUTH ICONS
   ========================================================================== */

export const BrandMarkIcon: React.FC<IconProps> = ({ size = 26, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#141413" />
    <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" stroke="#ffffff" strokeOpacity="0.14" />
    {/* Main 3/4 Coin */}
    <path d="M14.8 17.2 L14.8 8.7 A8.5 8.5 0 1 0 23.3 17.2 Z" fill="#F7F7F5" />
    {/* Detached 1/4 Share Wedge */}
    <path d="M17.2 14.8 L17.2 6.3 A8.5 8.5 0 0 1 25.7 14.8 Z" fill="#4ADE80" />
  </svg>
);

export const GoogleColorIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.05l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.49 0-.72-.06-1.41-.19-2.02H12z"
    />
    <path
      fill="#34A853"
      d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A9.99 9.99 0 0 0 12 22z"
    />
    <path
      fill="#4A90E2"
      d="M6.3 13.75A5.98 5.98 0 0 1 6 12c0-.61.11-1.2.3-1.75V7.61H2.89A9.99 9.99 0 0 0 2 12c0 1.61.39 3.14 1.09 4.39l3.21-2.64z"
    />
    <path
      fill="#FBBC05"
      d="M12 6.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.02 14.75 2 12 2A9.99 9.99 0 0 0 2.89 7.61l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2z"
    />
  </svg>
);

/* ==========================================================================
   12 EXPENSE CATEGORY CUSTOM SVG ICONS (Uniform 1.85 stroke)
   ========================================================================== */

export const CategoryFoodIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M4 3v7a3 3 0 0 0 6 0V3" />
    <path d="M7 3v18" />
    <path d="M17 3c-2.2 0-4 2.2-4 5v4h4v9" />
    <path d="M17 3v18" />
  </BaseSvg>
);

export const CategoryGroceriesIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M6 9h12l-1.2 10.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 9Z" />
    <path d="M9 9V6.5a3 3 0 0 1 6 0V9" />
    <path d="M10 14h4" />
  </BaseSvg>
);

export const CategoryTransportIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M5 16l1.5-6.2A2 2 0 0 1 8.45 8h7.1a2 2 0 0 1 1.95 1.8L19 16" />
    <rect x="3" y="14" width="18" height="5" rx="2" />
    <circle cx="7.5" cy="19" r="1.5" />
    <circle cx="16.5" cy="19" r="1.5" />
  </BaseSvg>
);

export const CategoryAccommodationIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
    <path d="M9.5 21v-6h5v6" />
  </BaseSvg>
);

export const CategoryUtilitiesIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M13 2 4.5 13.5H12L11 22l8.5-11.5H12L13 2Z" />
  </BaseSvg>
);

export const CategoryEntertainmentIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Z" />
    <path d="M10 9v6" />
    <path d="M14 9v6" />
  </BaseSvg>
);

export const CategoryShoppingIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12 3 4 9.5l8 11.5 8-11.5L12 3Z" />
    <path d="M4 9.5h16" />
    <path d="m8.5 9.5 3.5 11.5 3.5-11.5" />
  </BaseSvg>
);

export const CategoryHealthIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M19.5 12.6 12 20.2l-7.5-7.6a5 5 0 0 1 7.1-7.1l.4.4.4-.4a5 5 0 0 1 7.1 7.1Z" />
    <path d="M9.5 12h5" />
    <path d="M12 9.5v5" />
  </BaseSvg>
);

export const CategoryTravelIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M21 15.5 13.5 11V4.5a1.5 1.5 0 0 0-3 0V11L3 15.5v2l7.5-2.5v4l-2 1.5V22l3.5-1 3.5 1v-1.5l-2-1.5v-4L21 17.5v-2Z" />
  </BaseSvg>
);

export const CategoryEducationIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M2 9.5 12 4l10 5.5L12 15 2 9.5Z" />
    <path d="M6 12v5c0 1.8 2.7 3 6 3s6-1.2 6-3v-5" />
    <path d="M22 9.5V16" />
  </BaseSvg>
);

export const CategoryGiftsIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    <path d="M12 8v13" />
    <path d="M12 8H8.5a2.5 2.5 0 1 1 0-5C11 3 12 8 12 8Z" />
    <path d="M12 8h3.5a2.5 2.5 0 1 0 0-5C13 3 12 8 12 8Z" />
  </BaseSvg>
);

export const CategoryOtherIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <circle cx="16.75" cy="16.75" r="3.25" />
  </BaseSvg>
);

export const CategoryPetsIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="6.5" cy="9.5" r="1.8" />
    <circle cx="10.2" cy="6.5" r="1.8" />
    <circle cx="14.3" cy="6.5" r="1.8" />
    <circle cx="17.8" cy="9.5" r="1.8" />
    <path d="M12 12.2c-2.8 0-5 2.1-5 4.4 0 1.6 1.2 2.6 2.8 2.6.9 0 1.5-.4 2.2-.4s1.3.4 2.2.4c1.6 0 2.8-1 2.8-2.6 0-2.3-2.2-4.4-5-4.4Z" />
  </BaseSvg>
);

export const CategorySportIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M6.5 6.5v11" />
    <path d="M17.5 6.5v11" />
    <path d="M3.5 9v6" />
    <path d="M20.5 9v6" />
    <path d="M6.5 12h11" />
  </BaseSvg>
);

export const CategoryCoffeeIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M17 8h1.5a3 3 0 0 1 0 6H17" />
    <path d="M5 8h12v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V8Z" />
    <path d="M8 3v2M12 3v2" />
  </BaseSvg>
);

export const CategoryWorkIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    <path d="M3 12h18" />
  </BaseSvg>
);

export const CategoryMusicIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M9 18V6l11-2v12" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="17.5" cy="16" r="2.5" />
  </BaseSvg>
);

export const CategoryTagIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12.6 3H5a2 2 0 0 0-2 2v7.6a2 2 0 0 0 .6 1.4l7.4 7.4a2 2 0 0 0 2.8 0l6.6-6.6a2 2 0 0 0 0-2.8L14 3.6a2 2 0 0 0-1.4-.6Z" />
    <circle cx="7.5" cy="7.5" r="1.2" />
  </BaseSvg>
);

/* ==========================================================================
   NAVIGATION, THEME & ACTION ICONS (Uniform 1.85 stroke)
   ========================================================================== */

export const PlusIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </BaseSvg>
);

export const UsersIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="9" cy="7.5" r="3.5" />
    <path d="M3 19.5c0-3.1 2.7-5.5 6-5.5s6 2.4 6 5.5" />
    <path d="M15.5 4.3a3.5 3.5 0 0 1 0 6.4" />
    <path d="M21 19.5c0-2.6-1.8-4.8-4.3-5.3" />
  </BaseSvg>
);

export const ReceiptListIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M6 3h12a1 1 0 0 1 1 1v17l-2.5-1.8L14 21l-2-1.8L10 21l-2.5-1.8L5 21V4a1 1 0 0 1 1-1Z" />
    <path d="M9 8h6" />
    <path d="M9 12h6" />
    <path d="M9 16h4" />
  </BaseSvg>
);

export const ScaleBalanceIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12 3v18" />
    <path d="M5 7h14" />
    <path d="m5 7-3 6h6L5 7Z" />
    <path d="m19 7-3 6h6l-3-6Z" />
    <path d="M8 21h8" />
  </BaseSvg>
);

export const ChartPieIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M21 12A9 9 0 1 1 12 3v9h9Z" />
    <path d="M15 3.5A9 9 0 0 1 20.5 9H15V3.5Z" />
  </BaseSvg>
);

export const RepeatRecurringIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="m17 2 4 4-4 4" />
    <path d="M3 11V9a3 3 0 0 1 3-3h15" />
    <path d="m7 22-4-4 4-4" />
    <path d="M21 13v2a3 3 0 0 1-3 3H3" />
  </BaseSvg>
);

export const SettingsSlidersIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M4 6h10" />
    <path d="M18 6h2" />
    <circle cx="16" cy="6" r="2" />
    <path d="M4 12h2" />
    <path d="M10 12h10" />
    <circle cx="8" cy="12" r="2" />
    <path d="M4 18h12" />
    <path d="M20 18h0" />
    <circle cx="18" cy="18" r="2" />
  </BaseSvg>
);

export const SunIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.55 1.55M17.52 17.52l1.55 1.55M2 12h2.2M19.8 12H22M4.93 19.07l1.55-1.55M17.52 6.48l1.55-1.55" />
  </BaseSvg>
);

export const MoonIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
  </BaseSvg>
);

export const SparkleGlassIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
    <path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16Z" />
  </BaseSvg>
);

export const LayersMaterialIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12 3 3 8l9 5 9-5-9-5Z" />
    <path d="m3 12.5 9 5 9-5" />
    <path d="m3 17 9 5 9-5" />
  </BaseSvg>
);

export const GlobeIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3.5 9h17" />
    <path d="M3.5 15h17" />
    <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
  </BaseSvg>
);

export const HandshakeSettleIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M7 11 12 6l5 5" />
    <path d="M12 6v12" />
    <path d="M5 19h14" />
  </BaseSvg>
);

export const ArrowRightIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M5 12h14" />
    <path d="m13 6 6 6-6 6" />
  </BaseSvg>
);

export const ArrowLeftIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M19 12H5" />
    <path d="m11 6-6 6 6 6" />
  </BaseSvg>
);

export const ChevronLeftIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="m15 18-6-6 6-6" />
  </BaseSvg>
);

export const ChevronRightIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="m9 18 6-6-6-6" />
  </BaseSvg>
);

export const ShareInviteIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.6 13.5 6.8 4" />
    <path d="m15.4 6.5-6.8 4" />
  </BaseSvg>
);

export const CopyIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </BaseSvg>
);

export const CheckIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M20 6 9 17l-5-5" />
  </BaseSvg>
);

export const CloseIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </BaseSvg>
);

export const TrashIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M4 7h16" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
    <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
    <path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" />
  </BaseSvg>
);

export const EditPencilIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
  </BaseSvg>
);

export const LogOutIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
  </BaseSvg>
);

export const CurrencyExchangeIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M14.8 9A2.5 2.5 0 0 0 12 7.5c-1.5 0-2.8.9-2.8 2.2 0 2.8 5.6 1.7 5.6 4.6 0 1.3-1.3 2.2-2.8 2.2a2.6 2.6 0 0 1-2.8-1.5" />
    <path d="M12 6v12" />
  </BaseSvg>
);

export const KeyInviteIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="8" cy="15" r="4" />
    <path d="m10.85 12.15 9.15-9.15" />
    <path d="m17 6 3 3" />
    <path d="m14.5 8.5 2.5 2.5" />
  </BaseSvg>
);

export const UploadFileIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="m17 8-5-5-5 5" />
    <path d="M12 3v12" />
  </BaseSvg>
);

export const DownloadAppIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
    <path d="M12 7.5v6.5" />
    <path d="m9.5 11.5 2.5 2.5 2.5-2.5" />
    <path d="M10.5 18.5h3" />
  </BaseSvg>
);

export const IosShareIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M12 3v11" />
    <path d="m8.5 6.5 3.5-3.5 3.5 3.5" />
    <path d="M6 11v7.5a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V11" />
  </BaseSvg>
);

export const SettingsGearIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
  </BaseSvg>
);

export const SearchIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.8-3.8" />
  </BaseSvg>
);

export const FilterFunnelIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M4 5h16l-6.2 7.2v5.3l-3.6 1.8v-7.1L4 5Z" />
  </BaseSvg>
);

export const DownloadFileIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="m7 10 5 5 5-5" />
    <path d="M12 15V3" />
  </BaseSvg>
);

export const RefreshCwIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M21 4v6h-6" />
    <path d="M3 20v-6h6" />
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L21 10" />
    <path d="M20.49 15a9 9 0 0 1-14.85 3.36L3 14" />
  </BaseSvg>
);

export const AlertTriangleIcon: React.FC<IconProps> = (props) => (
  <BaseSvg {...props}>
    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </BaseSvg>
);
