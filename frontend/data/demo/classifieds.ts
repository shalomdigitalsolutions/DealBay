import type { ClassifiedAd, ClassifiedCategory, ClassifiedCondition } from "@/types/dealbay";

export const CLASSIFIED_CATEGORIES: ClassifiedCategory[] = [
  { id: 1, name: "Mobiles & Tablets", slug: "mobiles-tablets", icon: "smartphone", description: "Smartphones, tablets & accessories" },
  { id: 2, name: "Electronics", slug: "electronics", icon: "laptop", description: "Laptops, TVs, audio & cameras" },
  { id: 3, name: "Cars & Bikes", slug: "cars-bikes", icon: "car", description: "Pre-owned cars, scooters & motorcycles" },
  { id: 4, name: "Furniture", slug: "furniture", icon: "sofa", description: "Sofas, beds, desks & wardrobes" },
  { id: 5, name: "Home Appliances", slug: "home-appliances", icon: "refrigerator", description: "Fridges, ACs, mixers & washing machines" },
  { id: 6, name: "Fashion & Accessories", slug: "fashion-accessories", icon: "shirt", description: "Apparel, footwear, watches & ethnic wear" },
  { id: 7, name: "Real Estate", slug: "real-estate", icon: "building", description: "Flats, plots & commercial properties for sale" },
  { id: 8, name: "Property for Rent", slug: "property-for-rent", icon: "key", description: "Apartments, PGs, houses & offices for rent" },
  { id: 9, name: "Jobs", slug: "jobs", icon: "briefcase", description: "Full-time, part-time & freelance openings" },
  { id: 10, name: "Books & Education", slug: "books-education", icon: "book", description: "Textbooks, exam prep & study guides" },
  { id: 11, name: "Sports & Fitness", slug: "sports-fitness", icon: "dumbbell", description: "Gym kits, cycles & outdoor sports gear" },
  { id: 12, name: "Other Products", slug: "other-products", icon: "package", description: "Musical instruments, crafts & miscellaneous" },
];

export const CLASSIFIED_CONDITIONS: { value: ClassifiedCondition; label: string; badgeClass: string }[] = [
  { value: "new", label: "New", badgeClass: "bg-[#E7F6FF] text-[#0557B8] border-[#BAE0FF]" },
  { value: "like_new", label: "Like New", badgeClass: "bg-[#DFFFE5] text-[#04783A] border-[#A7F3C0]" },
  { value: "good", label: "Good", badgeClass: "bg-[#FFF2B8] text-[#B45309] border-[#FCD34D]" },
  { value: "fair", label: "Fair", badgeClass: "bg-slate-100 text-slate-700 border-slate-200" },
];

export function getConditionMeta(condition: ClassifiedCondition) {
  return (
    CLASSIFIED_CONDITIONS.find((c) => c.value === condition) || {
      value: condition,
      label: "Good",
      badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    }
  );
}

export function buildWhatsAppUrl(phone: string, title: string, priceLabel: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const text = `Hi! I saw your listing "${title}" (${priceLabel}) on DealBay Classifieds. Is it still available?`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function formatRelativeDate(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "Recently";
  const diffMs = Date.now() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export const DEMO_CLASSIFIED_ADS: ClassifiedAd[] = [
  {
    id: 1001,
    slug: "aeropulse-5g-smartphone-128gb-hyderabad",
    title: "AeroPulse 5G Smartphone (8GB / 128GB) — Barely Used with Box",
    description:
      "Selling my 4-month-old AeroPulse 5G smartphone in Moonlight Silver. 120Hz AMOLED display, zero scratches, battery health excellent. Original fast charger, bill, and warranty card included. Reason for selling: upgraded to a flagship model.",
    price: "14500",
    is_negotiable: true,
    category: 1,
    category_name: "Mobiles & Tablets",
    category_slug: "mobiles-tablets",
    condition: "like_new",
    location: "Madhapur, Hyderabad",
    city: "Hyderabad",
    state: "Telangana",
    seller_name: "Karthik Reddy",
    seller_phone: "9848011223",
    seller_verified: true,
    seller_member_since: "2024",
    seller_type: "Individual",
    images: [
      "/images/shopping/products/aeropulse-5g-128gb.jpg",
      "/images/shopping/products/vayu-m35-5g-amoled.jpg",
    ],
    primary_image: "/images/shopping/products/aeropulse-5g-128gb.jpg",
    is_featured: true,
    views_count: 342,
    created_at: "2026-12-25T10:30:00Z",
    status: "active",
  },
  {
    id: 1002,
    slug: "indibook-pro-14-laptop-i7-bengaluru",
    title: "IndiBook Pro 14\" Laptop (16GB RAM, 512GB SSD) — Mint Condition",
    description:
      "Sleek 14-inch aluminum ultrabook ideal for coding, design, and remote work. Backlit keyboard, crisp FHD display, 8-hour battery backup. Includes original 65W Type-C adapter and laptop sleeve.",
    price: "42000",
    is_negotiable: true,
    category: 2,
    category_name: "Electronics",
    category_slug: "electronics",
    condition: "like_new",
    location: "Indiranagar, Bengaluru",
    city: "Bengaluru",
    state: "Karnataka",
    seller_name: "Sneha Kulkarni",
    seller_phone: "9900123456",
    seller_verified: true,
    seller_member_since: "2023",
    seller_type: "Individual",
    images: [
      "/images/shopping/products/indibook-pro-14-laptop.jpg",
      "/images/demo/b2b-electronics.jpg",
    ],
    primary_image: "/images/shopping/products/indibook-pro-14-laptop.jpg",
    is_featured: true,
    views_count: 518,
    created_at: "2026-12-24T15:10:00Z",
    status: "active",
  },
  {
    id: 1003,
    slug: "soundcraft-anc-headphones-sealed-pack",
    title: "SoundCraft Wireless ANC Headphones — Brand New Sealed",
    description:
      "Unopened corporate gift box. Active Noise Cancellation, 40-hour playback, dual Bluetooth pairing, deep bass drivers. Valid Indian warranty available upon registration.",
    price: "3999",
    is_negotiable: false,
    category: 2,
    category_name: "Electronics",
    category_slug: "electronics",
    condition: "new",
    location: "Anna Nagar, Chennai",
    city: "Chennai",
    state: "Tamil Nadu",
    seller_name: "Prakash Subramanian",
    seller_phone: "9840198765",
    seller_verified: true,
    seller_member_since: "2025",
    seller_type: "Individual",
    images: [
      "/images/shopping/products/soundcraft-anc-headphones.jpg",
      "/images/shopping/products/tarang-60w-soundbar.jpg",
    ],
    primary_image: "/images/shopping/products/soundcraft-anc-headphones.jpg",
    is_featured: false,
    views_count: 184,
    created_at: "2026-12-23T09:45:00Z",
    status: "active",
  },
  {
    id: 1004,
    slug: "2022-commuter-bike-160cc-low-mileage-pune",
    title: "2022 Well-Maintained 160cc City Bike — 18,400 km, Single Owner",
    description:
      "Single-owner commuter motorcycle in great mechanical condition. Regularly serviced at authorized service center, valid comprehensive insurance until Oct 2027, brand new rear tyre. Ready for immediate RC transfer in Pune.",
    price: "78000",
    is_negotiable: true,
    category: 3,
    category_name: "Cars & Bikes",
    category_slug: "cars-bikes",
    condition: "good",
    location: "Kothrud, Pune",
    city: "Pune",
    state: "Maharashtra",
    seller_name: "Rohan Deshmukh",
    seller_phone: "9822044556",
    seller_verified: true,
    seller_member_since: "2022",
    seller_type: "Owner",
    images: [
      "/images/services/providers/packers-movers.jpg",
    ],
    primary_image: "/images/services/providers/packers-movers.jpg",
    is_featured: true,
    views_count: 612,
    created_at: "2026-12-26T08:00:00Z",
    status: "active",
  },
  {
    id: 1005,
    slug: "solid-teak-5-seater-sofa-set-hyderabad",
    title: "Solid Teakwood 5-Seater Sofa Set with Washable Cushions",
    description:
      "Handcrafted Deccan teak sofa set (3+1+1) in excellent condition with premium beige cushions. Selling due to apartment relocation. Buyer arranges pickup from Gachibowli (ground-floor access, elevator available).",
    price: "24500",
    is_negotiable: true,
    category: 4,
    category_name: "Furniture",
    category_slug: "furniture",
    condition: "good",
    location: "Gachibowli, Hyderabad",
    city: "Hyderabad",
    state: "Telangana",
    seller_name: "Meenakshi Rao",
    seller_phone: "9849055667",
    seller_verified: true,
    seller_member_since: "2024",
    seller_type: "Owner",
    images: [
      "/images/shopping/products/deccan-teak-sofa-set.jpg",
      "/images/b2b/suppliers/royal-furniture.jpg",
    ],
    primary_image: "/images/shopping/products/deccan-teak-sofa-set.jpg",
    is_featured: true,
    views_count: 279,
    created_at: "2026-12-25T13:20:00Z",
    status: "active",
  },
  {
    id: 1006,
    slug: "sheesham-wood-study-desk-work-from-home",
    title: "Sheesham Wood Study & WFH Computer Desk with 2 Drawers",
    description:
      "Sturdy solid sheesham wood desk (4ft x 2ft) with smooth cable management cutout and dual storage drawers. Minor usage marks on edge, structurally rock solid.",
    price: "6800",
    is_negotiable: true,
    category: 4,
    category_name: "Furniture",
    category_slug: "furniture",
    condition: "good",
    location: "Andheri West, Mumbai",
    city: "Mumbai",
    state: "Maharashtra",
    seller_name: "Amit Joshi",
    seller_phone: "9820112233",
    seller_verified: false,
    seller_member_since: "2025",
    seller_type: "Individual",
    images: [
      "/images/shopping/products/sheesham-study-desk.jpg",
      "/images/demo/b2b-furniture.jpg",
    ],
    primary_image: "/images/shopping/products/sheesham-study-desk.jpg",
    views_count: 149,
    created_at: "2026-12-22T18:05:00Z",
    status: "active",
  },
  {
    id: 1007,
    slug: "frostguard-260l-double-door-refrigerator",
    title: "FrostGuard 260L Double-Door Inverter Refrigerator (3 Star)",
    description:
      "Works silently with quick cooling and spacious vegetable tray. 2 years old, under compressor warranty. Spotless interior, freshly cleaned and ready for pickup.",
    price: "15200",
    is_negotiable: true,
    category: 5,
    category_name: "Home Appliances",
    category_slug: "home-appliances",
    condition: "like_new",
    location: "Kukatpally, Hyderabad",
    city: "Hyderabad",
    state: "Telangana",
    seller_name: "Srinivas Murthy",
    seller_phone: "9701234567",
    seller_verified: true,
    seller_member_since: "2023",
    seller_type: "Owner",
    images: [
      "/images/shopping/products/frostguard-260l-fridge.jpg",
      "/images/shopping/products/kitchenmate-750w-combo.jpg",
    ],
    primary_image: "/images/shopping/products/frostguard-260l-fridge.jpg",
    views_count: 231,
    created_at: "2026-12-24T11:15:00Z",
    status: "active",
  },
  {
    id: 1008,
    slug: "kitchenmate-750w-mixer-grinder-combo",
    title: "KitchenMate 750W Heavy-Duty Mixer Grinder (3 Stainless Jars)",
    description:
      "Powerful copper-motor mixer grinder suitable for dosa batter, chutneys, and dry spices. Barely used for 3 months in a guest apartment.",
    price: "2450",
    is_negotiable: false,
    category: 5,
    category_name: "Home Appliances",
    category_slug: "home-appliances",
    condition: "like_new",
    location: "Vaishali Nagar, Jaipur",
    city: "Jaipur",
    state: "Rajasthan",
    seller_name: "Priya Agarwal",
    seller_phone: "9829066778",
    seller_verified: false,
    seller_member_since: "2025",
    seller_type: "Individual",
    images: ["/images/shopping/products/kitchenmate-750w-combo.jpg"],
    primary_image: "/images/shopping/products/kitchenmate-750w-combo.jpg",
    views_count: 98,
    created_at: "2026-12-21T16:40:00Z",
    status: "active",
  },
  {
    id: 1009,
    slug: "handwoven-pochampally-ikat-silk-saree-new",
    title: "Handwoven Pochampally Ikat Silk Saree — Unworn with Blouse Piece",
    description:
      "Authentic Telangana handloom silk saree in royal blue and gold zari border. Brand new, never worn, ideal for weddings and festive occasions.",
    price: "3200",
    is_negotiable: true,
    category: 6,
    category_name: "Fashion & Accessories",
    category_slug: "fashion-accessories",
    condition: "new",
    location: "Jubilee Hills, Hyderabad",
    city: "Hyderabad",
    state: "Telangana",
    seller_name: "Lakshmi Devi",
    seller_phone: "9848077889",
    seller_verified: true,
    seller_member_since: "2024",
    seller_type: "Individual",
    images: [
      "/images/shopping/products/pochampally-ikat-saree.jpg",
      "/images/shopping/products/vegastride-running-shoes.jpg",
    ],
    primary_image: "/images/shopping/products/pochampally-ikat-saree.jpg",
    views_count: 165,
    created_at: "2026-12-25T17:00:00Z",
    status: "active",
  },
  {
    id: 1010,
    slug: "2bhk-ready-to-move-flat-for-sale-vijayawada",
    title: "2 BHK Ready-to-Move Apartment (1,180 sq.ft.) — Covered Parking",
    description:
      "East-facing 2 BHK flat on 3rd floor in a gated community near Benz Circle. Modular kitchen, 24x7 water, power backup, lift, and CCTV security. Clear title, bank loan approved.",
    price: "4850000",
    is_negotiable: true,
    category: 7,
    category_name: "Real Estate",
    category_slug: "real-estate",
    condition: "good",
    location: "Benz Circle, Vijayawada",
    city: "Vijayawada",
    state: "Andhra Pradesh",
    seller_name: "Venkat Estates (Owner Direct)",
    seller_phone: "9440111222",
    seller_verified: true,
    seller_member_since: "2021",
    seller_type: "Owner",
    images: [
      "/images/services/providers/interior-design.jpg",
      "/images/services/providers/home-cleaning.jpg",
    ],
    primary_image: "/images/services/providers/interior-design.jpg",
    is_featured: true,
    views_count: 890,
    created_at: "2026-12-26T06:30:00Z",
    status: "active",
  },
  {
    id: 1011,
    slug: "semi-furnished-2bhk-flat-for-rent-whitefield",
    title: "Semi-Furnished 2 BHK Flat for Rent — Near Metro & IT Parks",
    description:
      "Bright, airy 2 BHK with wardrobes, geysers, modular kitchen, and spacious balcony. Families and working professionals preferred. Zero brokerage — direct owner listing.",
    price: "24000",
    is_negotiable: true,
    category: 8,
    category_name: "Property for Rent",
    category_slug: "property-for-rent",
    condition: "like_new",
    location: "Whitefield, Bengaluru",
    city: "Bengaluru",
    state: "Karnataka",
    seller_name: "Rajesh Nair",
    seller_phone: "9886033445",
    seller_verified: true,
    seller_member_since: "2023",
    seller_type: "Owner",
    images: [
      "/images/services/providers/home-cleaning.jpg",
      "/images/services/providers/interior-design.jpg",
    ],
    primary_image: "/images/services/providers/home-cleaning.jpg",
    is_featured: true,
    views_count: 423,
    created_at: "2026-12-25T11:45:00Z",
    status: "active",
  },
  {
    id: 1012,
    slug: "store-operations-sales-executive-opening-delhi",
    title: "Hiring: Retail Store & Sales Executive (Full-Time, Immediate Join)",
    description:
      "Looking for energetic candidates with 1–3 years experience in retail billing, customer handling, and inventory coordination. Fixed monthly salary + performance incentives + PF benefits.",
    price: "22000",
    is_negotiable: true,
    category: 9,
    category_name: "Jobs",
    category_slug: "jobs",
    condition: "new",
    location: "Lajpat Nagar, Delhi",
    city: "Delhi",
    state: "Delhi",
    seller_name: "Indraprastha Retail Hub",
    seller_phone: "9811099887",
    seller_verified: true,
    seller_member_since: "2022",
    seller_type: "Dealer",
    images: ["/images/banners/jobs-professionals-hero.jpg"],
    primary_image: "/images/banners/jobs-professionals-hero.jpg",
    views_count: 276,
    created_at: "2026-12-24T12:00:00Z",
    status: "active",
  },
  {
    id: 1013,
    slug: "python-system-design-bundle-books",
    title: "Python & System Design Interview Books Bundle (Set of 3)",
    description:
      "Crisp, clean pages with minimal pencil highlights. Great for software engineering placements, GATE, and backend interview prep. Sold as a complete bundle.",
    price: "950",
    is_negotiable: true,
    category: 10,
    category_name: "Books & Education",
    category_slug: "books-education",
    condition: "good",
    location: "Ameerpet, Hyderabad",
    city: "Hyderabad",
    state: "Telangana",
    seller_name: "Divya Teja",
    seller_phone: "9000145678",
    seller_verified: false,
    seller_member_since: "2025",
    seller_type: "Individual",
    images: ["/images/shopping/products/mastering-python-system-design.jpg"],
    primary_image: "/images/shopping/products/mastering-python-system-design.jpg",
    views_count: 134,
    created_at: "2026-12-23T14:20:00Z",
    status: "active",
  },
  {
    id: 1014,
    slug: "fitbharat-home-gym-dumbbell-yoga-kit",
    title: "Complete Home Fitness Kit — Adjustable Dumbbells & Yoga Mat",
    description:
      "16 kg adjustable PVC dumbbell set with connecting rod, anti-slip TPE yoga mat, and resistance bands. Perfect for home workouts. Barely used.",
    price: "1999",
    is_negotiable: true,
    category: 11,
    category_name: "Sports & Fitness",
    category_slug: "sports-fitness",
    condition: "like_new",
    location: "Navrangpura, Ahmedabad",
    city: "Ahmedabad",
    state: "Gujarat",
    seller_name: "Harsh Patel",
    seller_phone: "9825012398",
    seller_verified: true,
    seller_member_since: "2024",
    seller_type: "Individual",
    images: ["/images/shopping/products/fitbharat-yoga-dumbbell-kit.jpg"],
    primary_image: "/images/shopping/products/fitbharat-yoga-dumbbell-kit.jpg",
    views_count: 158,
    created_at: "2026-12-22T07:50:00Z",
    status: "active",
  },
  {
    id: 1015,
    slug: "pulsefit-amoled-smartwatch-calling",
    title: "PulseFit AMOLED Calling Smartwatch — Spare Strap Included",
    description:
      "1.43\" round AMOLED display, Bluetooth calling, SpO2 & heart-rate tracking, IP68 water resistant. Comes with magnetic charger and extra silicone strap.",
    price: "1850",
    is_negotiable: true,
    category: 1,
    category_name: "Mobiles & Tablets",
    category_slug: "mobiles-tablets",
    condition: "good",
    location: "Edappally, Kochi",
    city: "Kochi",
    state: "Kerala",
    seller_name: "Nikhil Menon",
    seller_phone: "9847054321",
    seller_verified: false,
    seller_member_since: "2025",
    seller_type: "Individual",
    images: ["/images/shopping/products/pulsefit-amoled-watch.jpg"],
    primary_image: "/images/shopping/products/pulsefit-amoled-watch.jpg",
    views_count: 112,
    created_at: "2026-12-21T10:10:00Z",
    status: "active",
  },
  {
    id: 1016,
    slug: "nava-nord-lite-5g-used-fair-price",
    title: "Nava Nord Lite 5G (6GB / 128GB) — Working Great, Quick Sale",
    description:
      "Smooth daily-driver 5G phone with clean display (tempered glass applied since day 1). Minor scuff on back corner, zero functional issues. Includes box and cable.",
    price: "9200",
    is_negotiable: true,
    category: 12,
    category_name: "Other Products",
    category_slug: "other-products",
    condition: "fair",
    location: "Banjara Hills, Hyderabad",
    city: "Hyderabad",
    state: "Telangana",
    seller_name: "Arjun Varma",
    seller_phone: "9848099112",
    seller_verified: true,
    seller_member_since: "2023",
    seller_type: "Individual",
    images: [
      "/images/shopping/products/nava-nord-lite-5g.jpg",
      "/images/shopping/products/pembarthi-brass-diya.jpg",
    ],
    primary_image: "/images/shopping/products/nava-nord-lite-5g.jpg",
    views_count: 204,
    created_at: "2026-12-20T19:30:00Z",
    status: "active",
  },
];

export interface ClassifiedFilterParams {
  search?: string;
  category?: string;
  location?: string;
  condition?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
}

export function filterClassifiedAds(ads: ClassifiedAd[], f: ClassifiedFilterParams): ClassifiedAd[] {
  const q = (f.search || "").trim().toLowerCase();
  const cat = (f.category || "").trim().toLowerCase();
  const loc = (f.location || "").trim().toLowerCase();
  const cond = (f.condition || "").trim().toLowerCase();
  const minP = f.minPrice && f.minPrice > 0 ? f.minPrice : 0;
  const maxP = f.maxPrice && f.maxPrice > 0 ? f.maxPrice : 0;

  let result = ads.filter((ad) => {
    if (ad.status === "sold") return false;
    if (q) {
      const hay = `${ad.title} ${ad.description} ${ad.category_name} ${ad.location} ${ad.city} ${ad.seller_name}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (cat && cat !== "all") {
      if (ad.category_slug.toLowerCase() !== cat && String(ad.category) !== cat) return false;
    }
    if (loc) {
      const locHay = `${ad.location} ${ad.city} ${ad.state}`.toLowerCase();
      if (!locHay.includes(loc)) return false;
    }
    if (cond && cond !== "all" && ad.condition !== cond) return false;
    const priceNum = Number(ad.price || 0);
    if (minP && priceNum < minP) return false;
    if (maxP && priceNum > maxP) return false;
    return true;
  });

  switch (f.sort) {
    case "price_asc":
      result = [...result].sort((a, b) => Number(a.price) - Number(b.price));
      break;
    case "price_desc":
      result = [...result].sort((a, b) => Number(b.price) - Number(a.price));
      break;
    case "popular":
      result = [...result].sort((a, b) => (b.views_count || 0) - (a.views_count || 0));
      break;
    default:
      result = [...result].sort((a, b) => {
        if (Boolean(b.is_featured) !== Boolean(a.is_featured)) return b.is_featured ? 1 : -1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }

  return result;
}
