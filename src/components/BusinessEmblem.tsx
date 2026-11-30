import React, { useId } from "react";
import { EmblemType } from "../types";

export interface EmblemCatalogItem {
  id: EmblemType;
  nameEn: string;
  nameTe: string;
  category: "default" | "religious" | "wealth";
  categoryLabelEn: string;
  categoryLabelTe: string;
}

export const EMBLEM_CATALOG: EmblemCatalogItem[] = [
  {
    id: "linebook",
    nameEn: "LineBook Pro Open Book (Default)",
    nameTe: "లైన్‌బుక్ ప్రో పుస్తకం (డిఫాల్ట్)",
    category: "default",
    categoryLabelEn: "App Default",
    categoryLabelTe: "యాప్ డిఫాల్ట్",
  },
  // Religious & Sacred Symbols (Hindu, Christian, Islamic)
  {
    id: "ganesha",
    nameEn: "Lord Ganesha",
    nameTe: "శ్రీ వినాయకుడు",
    category: "religious",
    categoryLabelEn: "Religious Symbols",
    categoryLabelTe: "ఆధ్యాత్మిక ప్రతీకలు",
  },
  {
    id: "venkateswara",
    nameEn: "Lord Venkateswara (Tirupati Namam)",
    nameTe: "శ్రీ వెంకటేశ్వర స్వామి (నామం)",
    category: "religious",
    categoryLabelEn: "Religious Symbols",
    categoryLabelTe: "ఆధ్యాత్మిక ప్రతీకలు",
  },
  {
    id: "lakshmi",
    nameEn: "Goddess Lakshmi (Lotus & Kalash)",
    nameTe: "శ్రీ మహాలక్ష్మి (పద్మం & కలశం)",
    category: "religious",
    categoryLabelEn: "Religious Symbols",
    categoryLabelTe: "ఆధ్యాత్మిక ప్రతీకలు",
  },
  {
    id: "shiva",
    nameEn: "Lord Shiva (Shiva Lingam & Tripundra)",
    nameTe: "శ్రీ శివుడు (శివలింగం)",
    category: "religious",
    categoryLabelEn: "Religious Symbols",
    categoryLabelTe: "ఆధ్యాత్మిక ప్రతీకలు",
  },
  {
    id: "om",
    nameEn: "Sacred Om (ॐ)",
    nameTe: "పవిత్ర ఓంకారం (ॐ)",
    category: "religious",
    categoryLabelEn: "Religious Symbols",
    categoryLabelTe: "ఆధ్యాత్మిక ప్రతీకలు",
  },
  {
    id: "cross",
    nameEn: "Christian Holy Cross",
    nameTe: "పవిత్ర క్రైస్తవ సిలువ",
    category: "religious",
    categoryLabelEn: "Religious Symbols",
    categoryLabelTe: "ఆధ్యాత్మిక ప్రతీకలు",
  },
  {
    id: "crescent",
    nameEn: "Islamic Crescent & Star",
    nameTe: "ఇస్లామిక్ చంద్రవంక & నక్షత్రం",
    category: "religious",
    categoryLabelEn: "Religious Symbols",
    categoryLabelTe: "ఆధ్యాత్మిక ప్రతీకలు",
  },
  // Wealth, Money & Business Symbols
  {
    id: "rupee_coin",
    nameEn: "Rupee Gold Coin (₹)",
    nameTe: "రూపాయి బంగారు నాణెం (₹)",
    category: "wealth",
    categoryLabelEn: "Wealth & Business",
    categoryLabelTe: "ధన, వ్యాపార ప్రతీకలు",
  },
  {
    id: "money_bag",
    nameEn: "Kubera Cash Bag (₹)",
    nameTe: "కుబేర ధన సంచి (₹)",
    category: "wealth",
    categoryLabelEn: "Wealth & Business",
    categoryLabelTe: "ధన, వ్యాపార ప్రతీకలు",
  },
  {
    id: "business_ledger",
    nameEn: "Executive Business Briefcase",
    nameTe: "బిజినెస్ బ్రీఫ్‌కేస్",
    category: "wealth",
    categoryLabelEn: "Wealth & Business",
    categoryLabelTe: "ధన, వ్యాపార ప్రతీకలు",
  },
  {
    id: "wealth_growth",
    nameEn: "Wealth & Profit Growth",
    nameTe: "వ్యాపార అభివృద్ధి (లాభం)",
    category: "wealth",
    categoryLabelEn: "Wealth & Business",
    categoryLabelTe: "ధన, వ్యాపార ప్రతీకలు",
  },
  {
    id: "crown",
    nameEn: "Imperial Royal Crown",
    nameTe: "రాజ కిరీటం",
    category: "wealth",
    categoryLabelEn: "Wealth & Business",
    categoryLabelTe: "ధన, వ్యాపార ప్రతీకలు",
  },
  {
    id: "tree",
    nameEn: "Kalpavriksha Wealth Tree",
    nameTe: "కల్పవృక్షం (ధన వృక్షం)",
    category: "wealth",
    categoryLabelEn: "Wealth & Business",
    categoryLabelTe: "ధన, వ్యాపార ప్రతీకలు",
  },
];

interface BusinessEmblemProps {
  emblem?: EmblemType | string;
  size?: number;
  color?: string;
  className?: string;
}

export const BusinessEmblem: React.FC<BusinessEmblemProps> = ({
  emblem = "linebook",
  size = 48,
  color = "#D97706",
  className = "",
}) => {
  const reactUid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const gradientId = `emblem-grad-${reactUid}`;
  const filterId = `emblem-glow-${reactUid}`;

  const renderEmblemPath = () => {
    switch (emblem) {
      case "ganesha":
        // Traditional Lord Ganesha - Mukut, Ears, Trunk & Modak (preserves beloved geometry)
        return (
          <g stroke={`url(#${gradientId})`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filterId})`}>
            <path d="M50 10 L50 20" />
            <path d="M43 18 L50 10 L57 18" />
            <path d="M38 23 C42 20, 58 20, 62 23" />
            <path d="M41 27 C45 25, 55 25, 59 27" />
            <path d="M50 24 L50 34" strokeWidth="2.2" />
            <circle cx="50" cy="27" r="1.8" fill={`url(#${gradientId})`} />
            <path d="M45 29 C48 31, 52 31, 55 29" strokeWidth="2" />
            <path d="M38 28 C26 26, 20 38, 25 48 C28 53, 35 52, 38 46" />
            <path d="M62 28 C74 26, 80 38, 75 48 C72 53, 65 52, 62 46" />
            <path d="M40 37 C42 36, 44 38, 43 40" strokeWidth="2.2" />
            <path d="M60 37 C58 36, 56 38, 57 40" strokeWidth="2.2" />
            <path d="M38 46 C40 54, 42 66, 46 75 C49 81, 56 84, 62 80 C67 76, 67 69, 61 67 C55 65, 50 67, 49 71" />
            <path d="M62 46 C60 50, 58 54, 56 58" />
            <path d="M58 50 L64 52" strokeWidth="2.4" />
            <ellipse cx="61" cy="73" rx="3.8" ry="3.8" fill={`url(#${gradientId})`} fillOpacity="0.45" strokeWidth="2" />
          </g>
        );

      case "venkateswara":
        // Lord Venkateswara / Balaji - Tirupati Namam with Shankha & Chakra (preserves beloved geometry)
        return (
          <g stroke={`url(#${gradientId})`} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" filter={`url(#${filterId})`}>
            <path d="M36 20 C36 45, 42 66, 50 68 C58 66, 64 45, 64 20" strokeWidth="3.8" />
            <path d="M40 22 C40 40, 44 58, 50 60 C56 58, 60 40, 60 22" strokeWidth="2.2" />
            <path d="M50 24 L50 78" strokeWidth="3.8" stroke="#DC2626" />
            <circle cx="50" cy="83" r="3.2" fill="#DC2626" stroke="#DC2626" />
            <path d="M22 32 C15 36, 15 47, 22 51 C27 47, 28 40, 24 34 Z" strokeWidth="2.4" />
            <path d="M20 41 L25 43" strokeWidth="2" />
            <circle cx="78" cy="41" r="7.5" strokeWidth="2.4" />
            <path d="M78 33 L78 49" strokeWidth="2" />
            <path d="M70 41 L86 41" strokeWidth="2" />
            <path d="M30 16 C42 10, 58 10, 70 16" strokeWidth="2.4" />
            <circle cx="50" cy="10" r="2.8" fill={`url(#${gradientId})`} />
          </g>
        );

      case "lakshmi":
        // Goddess Lakshmi - Bold Symmetric Lotus & Auspicious Golden Kalash
        return (
          <g stroke={`url(#${gradientId})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" filter={`url(#${filterId})`}>
            {/* Sacred Golden Circle Aureole */}
            <circle cx="50" cy="36" r="14" fill={`url(#${gradientId})`} fillOpacity="0.16" strokeWidth="2.6" />
            {/* Kalash / Sacred Coconut Crown */}
            <path d="M50 13 C44 19, 44 26, 50 28 C56 26, 56 19, 50 13 Z" fill={`url(#${gradientId})`} fillOpacity="0.45" />
            {/* Center Lotus Petal */}
            <path d="M50 72 C40 61, 40 44, 50 32 C60 44, 60 61, 50 72 Z" fill={`url(#${gradientId})`} fillOpacity="0.28" strokeWidth="3.2" />
            {/* Left & Right Mid Petals */}
            <path d="M46 72 C30 66, 24 50, 31 36 C40 42, 45 55, 48 68" fill={`url(#${gradientId})`} fillOpacity="0.16" />
            <path d="M54 72 C70 66, 76 50, 69 36 C60 42, 55 55, 52 68" fill={`url(#${gradientId})`} fillOpacity="0.16" />
            {/* Outer Base Petals */}
            <path d="M38 74 C21 71, 14 58, 19 47 C27 52, 33 61, 38 70" />
            <path d="M62 74 C79 71, 86 58, 81 47 C73 52, 67 61, 62 70" />
            {/* Pedestal Base & Three Auspicious Gold Coins */}
            <path d="M26 78 C38 83, 62 83, 74 78" strokeWidth="3.4" />
            <circle cx="50" cy="88" r="3" fill={`url(#${gradientId})`} />
            <circle cx="38" cy="87" r="2.2" fill={`url(#${gradientId})`} />
            <circle cx="62" cy="87" r="2.2" fill={`url(#${gradientId})`} />
          </g>
        );

      case "shiva":
        // Lord Shiva - Bold Sacred Shiva Lingam with Tripundra Vibhuti & Crescent Crest
        return (
          <g stroke={`url(#${gradientId})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" filter={`url(#${filterId})`}>
            {/* Top Trishul Crescent Crest */}
            <path d="M36 16 C40 24, 60 24, 64 16" strokeWidth="3" />
            <path d="M50 9 L50 22" strokeWidth="3" />
            {/* Sacred Lingam Dome */}
            <path
              d="M36 62 L36 39 C36 28, 64 28, 64 39 L64 62 Z"
              fill={`url(#${gradientId})`}
              fillOpacity="0.22"
              strokeWidth="3.4"
            />
            {/* Three Horizontal Tripundra Lines + Crimson Tilak Bindu */}
            <line x1="41" y1="40" x2="59" y2="40" strokeWidth="2.5" />
            <line x1="40" y1="46" x2="60" y2="46" strokeWidth="2.5" />
            <line x1="41" y1="52" x2="59" y2="52" strokeWidth="2.5" />
            <circle cx="50" cy="46" r="2.6" fill="#DC2626" stroke="#DC2626" />
            {/* Peetham / Yoni Pedestal Base */}
            <path d="M18 64 L82 64 C84 64, 86 67, 84 70 L78 72 L24 72 C20 72, 18 68, 18 64 Z" fill={`url(#${gradientId})`} fillOpacity="0.3" strokeWidth="3" />
            <path d="M30 72 L28 84 L72 84 L70 72" strokeWidth="3" />
            <line x1="22" y1="86" x2="78" y2="86" strokeWidth="3.4" />
          </g>
        );

      case "om":
        // Sacred Om (ॐ) inside balanced circular aura
        return (
          <g filter={`url(#${filterId})`}>
            <circle cx="50" cy="50" r="40" stroke={`url(#${gradientId})`} strokeWidth="3" fill={`url(#${gradientId})`} fillOpacity="0.1" />
            <circle cx="50" cy="50" r="34" stroke={`url(#${gradientId})`} strokeWidth="1.4" strokeOpacity="0.45" fill="none" />
            <text
              x="50"
              y="66"
              textAnchor="middle"
              fill={`url(#${gradientId})`}
              fontSize="48"
              fontWeight="800"
              fontFamily="serif"
            >
              ॐ
            </text>
          </g>
        );

      case "cross":
        // Christian Holy Cross - Bold Geometric Latin Cross with Graceful Radiance
        return (
          <g filter={`url(#${filterId})`}>
            {/* Subtle Halo Rays */}
            <path d="M28 20 L35 27 M72 20 L65 27 M28 52 L35 45 M72 52 L65 45" stroke={`url(#${gradientId})`} strokeWidth="2.6" strokeLinecap="round" opacity="0.65" />
            {/* Bold Flared Cross Shape */}
            <path
              d="M44 12 L56 12 L55 30 L76 29 L76 41 L55 40 L56 80 L44 80 L45 40 L24 41 L24 29 L45 30 Z"
              fill={`url(#${gradientId})`}
              fillOpacity="0.3"
              stroke={`url(#${gradientId})`}
              strokeWidth="3.4"
              strokeLinejoin="round"
            />
            {/* Cross Pedestal Step */}
            <path d="M34 80 L66 80 L70 88 L30 88 Z" fill={`url(#${gradientId})`} fillOpacity="0.22" stroke={`url(#${gradientId})`} strokeWidth="2.8" strokeLinejoin="round" />
            {/* Inner Light Line */}
            <line x1="50" y1="18" x2="50" y2="72" stroke={`url(#${gradientId})`} strokeWidth="2" strokeOpacity="0.7" strokeLinecap="round" />
            <line x1="31" y1="35" x2="69" y2="35" stroke={`url(#${gradientId})`} strokeWidth="2" strokeOpacity="0.7" strokeLinecap="round" />
          </g>
        );

      case "crescent":
        // Islamic Crescent Moon & 5-Point Star (Hilal & Najm) - bold, balanced & crisp
        return (
          <g filter={`url(#${filterId})`}>
            <path
              d="M57 14 C33 14, 16 33, 18 55 C20 76, 39 89, 60 85 C67 84, 73 80, 77 75 C54 81, 35 66, 35 47 C35 30, 45 19, 57 14 Z"
              fill={`url(#${gradientId})`}
              fillOpacity="0.35"
              stroke={`url(#${gradientId})`}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path
              d="M67 28 L71 39 L83 39.5 L73.5 46.5 L77 58 L67 51 L57 58 L60.5 46.5 L51 39.5 L63 39 Z"
              fill={`url(#${gradientId})`}
              fillOpacity="0.85"
              stroke={`url(#${gradientId})`}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </g>
        );

      case "rupee_coin":
        // Gold Indian Rupee Coin (₹) - Embossed Coin Rim & Bold ₹
        return (
          <g filter={`url(#${filterId})`}>
            <circle cx="50" cy="50" r="39" fill={`url(#${gradientId})`} fillOpacity="0.18" stroke={`url(#${gradientId})`} strokeWidth="3.8" />
            <circle cx="50" cy="50" r="31" fill="none" stroke={`url(#${gradientId})`} strokeWidth="2" strokeOpacity="0.65" />
            {/* Bold Geometric ₹ Sign */}
            <path
              d="M36 31 L65 31 M36 43 L64 43 M44 31 C56 31, 58 43, 52 50 C48 54, 41 55, 36 55 L58 75"
              stroke={`url(#${gradientId})`}
              strokeWidth="4.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </g>
        );

      case "money_bag":
        // Kubera Cash Bag (₹)
        return (
          <g filter={`url(#${filterId})`}>
            {/* Bag Flare Top */}
            <path
              d="M38 15 L62 15 L56 28 L44 28 Z"
              fill={`url(#${gradientId})`}
              fillOpacity="0.3"
              stroke={`url(#${gradientId})`}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {/* Bag Tie Collar */}
            <rect x="38" y="28" width="24" height="6" rx="3" fill={`url(#${gradientId})`} />
            {/* Plump Pouch Body */}
            <path
              d="M40 34 C24 44, 18 66, 26 79 C32 87, 68 87, 74 79 C82 66, 76 44, 60 34 Z"
              fill={`url(#${gradientId})`}
              fillOpacity="0.2"
              stroke={`url(#${gradientId})`}
              strokeWidth="3.4"
              strokeLinejoin="round"
            />
            {/* ₹ Symbol on Pouch */}
            <path
              d="M41 48 L59 48 M41 56 L58 56 M46 48 C54 48, 55 56, 51 61 C48 64, 43 64, 41 64 L55 76"
              stroke={`url(#${gradientId})`}
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </g>
        );

      case "business_ledger":
        // Executive Business Briefcase / Folio
        return (
          <g filter={`url(#${filterId})`}>
            {/* Top Handle */}
            <path d="M36 28 L36 20 C36 16, 40 14, 44 14 L56 14 C60 14, 64 16, 64 20 L64 28" stroke={`url(#${gradientId})`} strokeWidth="3.8" strokeLinecap="round" fill="none" />
            {/* Main Case */}
            <rect x="14" y="28" width="72" height="54" rx="10" fill={`url(#${gradientId})`} fillOpacity="0.18" stroke={`url(#${gradientId})`} strokeWidth="3.6" />
            {/* Flap Seam */}
            <path d="M14 48 Q50 57 86 48" stroke={`url(#${gradientId})`} strokeWidth="3" fill="none" />
            {/* Gold Clasp Lock */}
            <rect x="43" y="44" width="14" height="12" rx="3" fill={`url(#${gradientId})`} stroke={`url(#${gradientId})`} strokeWidth="1.5" />
          </g>
        );

      case "wealth_growth":
        // Ascending Wealth Pillars & Growth Arrow
        return (
          <g filter={`url(#${filterId})`}>
            {/* Base Line */}
            <line x1="14" y1="84" x2="86" y2="84" stroke={`url(#${gradientId})`} strokeWidth="3.5" strokeLinecap="round" />
            {/* 3 Growth Bars */}
            <rect x="19" y="58" width="14" height="26" rx="3" fill={`url(#${gradientId})`} fillOpacity="0.3" stroke={`url(#${gradientId})`} strokeWidth="2.8" />
            <rect x="43" y="44" width="14" height="40" rx="3" fill={`url(#${gradientId})`} fillOpacity="0.45" stroke={`url(#${gradientId})`} strokeWidth="2.8" />
            <rect x="67" y="28" width="14" height="56" rx="3" fill={`url(#${gradientId})`} fillOpacity="0.65" stroke={`url(#${gradientId})`} strokeWidth="2.8" />
            {/* Upward Trend Arrow */}
            <path d="M18 46 L42 32 L56 36 L80 14" stroke={`url(#${gradientId})`} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M68 14 L80 14 L80 26" stroke={`url(#${gradientId})`} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        );

      case "crown":
        // Imperial Royal Crown - Bold 3-Peak Crown
        return (
          <g filter={`url(#${filterId})`}>
            <path
              d="M16 70 L16 34 L34 50 L50 22 L66 50 L84 34 L84 70 Z"
              fill={`url(#${gradientId})`}
              fillOpacity="0.24"
              stroke={`url(#${gradientId})`}
              strokeWidth="3.4"
              strokeLinejoin="round"
            />
            <rect x="16" y="73" width="68" height="10" rx="4" fill={`url(#${gradientId})`} fillOpacity="0.45" stroke={`url(#${gradientId})`} strokeWidth="3" />
            <circle cx="16" cy="29" r="4" fill={`url(#${gradientId})`} />
            <circle cx="50" cy="17" r="5" fill={`url(#${gradientId})`} />
            <circle cx="84" cy="29" r="4" fill={`url(#${gradientId})`} />
          </g>
        );

      case "tree":
        // Kalpavriksha / Wealth Tree
        return (
          <g filter={`url(#${filterId})`}>
            {/* Lush Canopy */}
            <path
              d="M30 58 C16 54, 15 36, 28 30 C28 18, 40 12, 50 18 C60 12, 72 18, 72 30 C85 36, 84 54, 70 58 Z"
              fill={`url(#${gradientId})`}
              fillOpacity="0.2"
              stroke={`url(#${gradientId})`}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Trunk & Base */}
            <path d="M46 84 L47 54 M54 84 L53 54 M34 84 L66 84" stroke={`url(#${gradientId})`} strokeWidth="3.6" strokeLinecap="round" />
            {/* Gold Fruit Coins */}
            <circle cx="36" cy="36" r="4" fill={`url(#${gradientId})`} />
            <circle cx="50" cy="27" r="4.5" fill={`url(#${gradientId})`} />
            <circle cx="64" cy="36" r="4" fill={`url(#${gradientId})`} />
            <circle cx="50" cy="45" r="3.5" fill={`url(#${gradientId})`} />
          </g>
        );

      case "linebook":
      default:
        // Default LineBook Pro Open Page Book Emblem
        return (
          <g filter={`url(#${filterId})`}>
            {/* Book Outer Cover Base */}
            <path
              d="M12 24 C12 21, 15 19, 18 20 L46 26 L50 28 L54 26 L82 20 C85 19, 88 21, 88 24 L88 76 C88 79, 85 81, 82 80 L50 73 L18 80 C15 81, 12 79, 12 76 Z"
              fill={`url(#${gradientId})`}
              fillOpacity="0.18"
              stroke={`url(#${gradientId})`}
              strokeWidth="3.6"
              strokeLinejoin="round"
            />
            {/* Center Spine Seam */}
            <line x1="50" y1="28" x2="50" y2="73" stroke={`url(#${gradientId})`} strokeWidth="3.2" strokeLinecap="round" />
            {/* Left Page Ledger Lines */}
            <line x1="22" y1="36" x2="42" y2="40" stroke={`url(#${gradientId})`} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="22" y1="48" x2="42" y2="52" stroke={`url(#${gradientId})`} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="22" y1="60" x2="42" y2="64" stroke={`url(#${gradientId})`} strokeWidth="2.8" strokeLinecap="round" />
            {/* Right Page Ledger Lines */}
            <line x1="58" y1="40" x2="78" y2="36" stroke={`url(#${gradientId})`} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="58" y1="52" x2="78" y2="48" stroke={`url(#${gradientId})`} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="58" y1="64" x2="78" y2="60" stroke={`url(#${gradientId})`} strokeWidth="2.8" strokeLinecap="round" />
            {/* Golden Bookmark Ribbon */}
            <path
              d="M66 23 L74 21.5 L74 37 L70 33 L66 37 Z"
              fill={`url(#${gradientId})`}
            />
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity="0.9" />
          <stop offset="50%" stopColor={color} />
          <stop offset="100%" stopColor={color} stopOpacity="0.95" />
        </linearGradient>
        <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodColor={color} floodOpacity="0.22" />
        </filter>
      </defs>

      {renderEmblemPath()}
    </svg>
  );
};
