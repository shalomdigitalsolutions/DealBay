export type ServiceCardTheme =
  | "classifieds"
  | "shopping"
  | "b2b"
  | "jobs"
  | "matrimony"
  | "services"
  | "education";

export interface ServiceCardData {
  id: ServiceCardTheme;
  title: string;
  subtitle: string;
  href: string;
  cardBg: string;
  iconBg: string;
}

export const DEALBAY_SERVICES: ServiceCardData[] = [
  {
    id: "classifieds",
    title: "Classifieds Marketplace",
    subtitle: "Buy & Sell Used | Post Free Ads",
    href: "/classifieds",
    cardBg: "bg-gradient-to-b from-[#EFF9FF] to-[#D6F0FF] border-[#C2E6FF]",
    iconBg: "bg-gradient-to-b from-[#23A6FF] to-[#0055D4]",
  },
  {
    id: "b2b",
    title: "B2B Marketplace",
    subtitle: "Wholesale | Bulk Orders | Business Deals",
    href: "/b2b",
    cardBg: "bg-gradient-to-b from-[#EBFFEF] to-[#CCFAD5] border-[#B6F2C2]",
    iconBg: "bg-gradient-to-b from-[#34D058] to-[#04783A]",
  },
  {
    id: "jobs",
    title: "Jobs & Recruitment",
    subtitle: "Find Jobs | Hire Talent",
    href: "/jobs",
    cardBg: "bg-gradient-to-b from-[#FFF8D6] to-[#FFEBA3] border-[#FBE082]",
    iconBg: "bg-gradient-to-b from-[#FF9900] to-[#FF3D00]",
  },
  {
    id: "matrimony",
    title: "Matrimony & Matchmaking",
    subtitle: "Profiles | Matches",
    href: "/matrimony",
    cardBg: "bg-gradient-to-b from-[#FFF0F7] to-[#FFD6EB] border-[#FCC2DF]",
    iconBg: "bg-gradient-to-b from-[#FF409A] to-[#C2066A]",
  },
  {
    id: "services",
    title: "Local Services",
    subtitle: "Beauty | Salon | Home Services | Repairs",
    href: "/services",
    cardBg: "bg-gradient-to-b from-[#F5ECFF] to-[#E5CEFF] border-[#D6B4FF]",
    iconBg: "bg-gradient-to-b from-[#9333EA] to-[#4C1D95]",
  },
  {
    id: "education",
    title: "Digital Skills & Training",
    subtitle: "Online Courses | Certifications | Career Skills",
    href: "/education",
    cardBg: "bg-gradient-to-b from-[#EBF8FF] to-[#CBEBFF] border-[#B4E0FF]",
    iconBg: "bg-gradient-to-b from-[#1696E8] to-[#024A8F]",
  },
];
