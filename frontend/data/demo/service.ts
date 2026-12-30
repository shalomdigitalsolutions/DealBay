import type { ClassifiedAd, ClassifiedCondition, UserSummary } from "@/types/dealbay";
import { DEMO_B2B_CATEGORIES, DEMO_B2B_LISTINGS, DEMO_B2B_SUPPLIERS } from "./b2b";
import {
  CLASSIFIED_CATEGORIES,
  DEMO_CLASSIFIED_ADS,
  filterClassifiedAds,
} from "./classifieds";
import {
  DEMO_COURSE_CATEGORIES,
  DEMO_COURSE_DETAILS,
  DEMO_COURSES,
  DEMO_INSTRUCTORS,
} from "./education";
import { getStaticHomepageData, getStaticShoppingHomeData } from "./homepage";
import { DEMO_EMPLOYERS, DEMO_JOB_CATEGORIES, DEMO_JOBS } from "./jobs";
import { DEMO_MATRIMONY_PROFILES } from "./matrimony";
import { DEMO_SERVICE_CATEGORIES, DEMO_SERVICE_PROVIDERS, DEMO_SERVICES } from "./services";
import {
  DEMO_COUPONS,
  DEMO_SHOPPING_CATEGORIES,
  DEMO_SHOPPING_PRODUCTS_30,
  DEMO_SHOPPING_SELLERS,
  filterStaticShoppingProducts,
  findStaticShoppingProduct,
} from "./shopping";

const DEMO_STORAGE_KEY = "dealbay_static_demo_store_v1";

interface DemoOrder {
  id: number;
  order_number: string;
  status: string;
  payment_status: string;
  total_amount: string;
  delivery_method: string;
  created_at: string;
  shipping_address: Record<string, string>;
  items: { id: number; product_title: string; quantity: number; price: string; primary_image: string }[];
}

interface DemoAddress {
  id: number;
  label: string;
  full_name: string;
  phone: string;
  address_line1: string;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
}

interface DemoStoreState {
  user: UserSummary | null;
  cartItems: { id: number; productId: number; selected_variant: string; quantity: number }[];
  savedForLater: { id: number; productId: number; selected_variant: string }[];
  wishlistProductIds: number[];
  orders: DemoOrder[];
  addresses: DemoAddress[];
  reviewsByProduct: Record<
    number,
    { id: number; user_name: string; rating: number; title: string; comment: string; created_at: string }[]
  >;
  appliedJobIds: number[];
  savedJobIds: number[];
  enrolledCourseIds: number[];
  completedLessonIds: number[];
  matrimonyInterestsSent: { id: number; profile_id: number; profile_name: string; status: string; message: string; created_at: string }[];
  blockedMatrimonyIds: number[];
  serviceBookings: { id: number; service_id: number; service_title: string; booking_date: string; time_slot: string; status: string; address: string }[];
  b2bEnquiries: { id: number; business_id: number; message: string; quantity: number; status: string; created_at: string }[];
  notifications: { id: number; title: string; message: string; is_read: boolean; created_at: string }[];
  messages: { id: number; participant: string; subject: string; last_message: string; updated_at: string }[];
  classifiedAds: ClassifiedAd[];
  savedClassifiedIds: number[];
  nextId: number;
}

const DEFAULT_DEMO_USER: UserSummary = {
  id: 1,
  full_name: "Rahul Sharma",
  email: "rahul.demo@dealbay.in",
  mobile: "9848012345",
  is_verified: true,
  is_superuser: false,
  email_verified: true,
  mobile_verified: true,
  is_suspended: false,
  created_at: "2026-01-10T10:00:00Z",
  profile: {
    city: "Hyderabad",
    state: "Telangana",
    pincode: "500081",
    bio: "DealBay multi-role demonstration account.",
    completion_percentage: 85,
    avatar_url: "/images/modules/shopping.png",
    gender: "male",
    date_of_birth: "1996-05-14",
    preferred_language: "English",
  },
  roles: [
    { id: 1, role_code: "customer", role_name: "Customer", status: "approved", requires_verification: false },
    { id: 2, role_code: "seller", role_name: "Seller", status: "approved", requires_verification: false },
    { id: 3, role_code: "job_seeker", role_name: "Job Seeker", status: "approved", requires_verification: false },
  ],
  approved_roles: ["customer", "seller", "job_seeker"],
  is_staff: false,
};

function createInitialStore(): DemoStoreState {
  return {
    user: null,
    cartItems: [
      { id: 1, productId: 101, selected_variant: "Storage: 128 GB, Color: Moonlight Silver", quantity: 1 },
    ],
    savedForLater: [],
    wishlistProductIds: [103, 107],
    orders: [
      {
        id: 8001,
        order_number: "DB-IND-2026-8001",
        status: "delivered",
        payment_status: "paid",
        total_amount: "3499.00",
        delivery_method: "standard",
        created_at: "2026-12-08T10:30:00Z",
        shipping_address: {
          full_name: "Rahul Sharma",
          phone: "9848012345",
          address_line1: "Plot 42, Madhapur HITEC Road",
          city: "Hyderabad",
          state: "Telangana",
          pincode: "500081",
        },
        items: [
          {
            id: 1,
            product_title: "Handwoven Pochampally Ikat Pure Silk Saree",
            quantity: 1,
            price: "3499.00",
            primary_image: "/images/shopping/products/pochampally-ikat-saree.jpg",
          },
        ],
      },
    ],
    addresses: [
      {
        id: 1,
        label: "Home",
        full_name: "Rahul Sharma",
        phone: "9848012345",
        address_line1: "Plot 42, Madhapur HITEC Road",
        city: "Hyderabad",
        state: "Telangana",
        pincode: "500081",
        is_default: true,
      },
      {
        id: 2,
        label: "Office",
        full_name: "Rahul Sharma",
        phone: "9848012345",
        address_line1: "Level 6, Financial District Nanakramguda",
        city: "Hyderabad",
        state: "Telangana",
        pincode: "500032",
        is_default: false,
      },
    ],
    reviewsByProduct: {
      101: [
        {
          id: 1,
          user_name: "Kiran Kumar",
          rating: 5,
          title: "Superb AMOLED display & battery backup",
          comment: "Using it in Hyderabad for 3 weeks — 5G reception is solid and 120Hz feels flagship-grade at ₹18,999.",
          created_at: "2026-12-05T14:20:00Z",
        },
        {
          id: 2,
          user_name: "Anitha Reddy",
          rating: 4,
          title: "Great value for money",
          comment: "Camera performs very well in daylight and delivery arrived within 2 days.",
          created_at: "2026-12-09T09:15:00Z",
        },
      ],
    },
    appliedJobIds: [301],
    savedJobIds: [302, 304],
    enrolledCourseIds: [601],
    completedLessonIds: [60101],
    matrimonyInterestsSent: [],
    blockedMatrimonyIds: [],
    serviceBookings: [
      {
        id: 7001,
        service_id: 501,
        service_title: "Complete House Electrical Checkup, Fan & MCB Switchboard Repair",
        booking_date: "2026-12-20",
        time_slot: "10:00 AM - 12:00 PM",
        status: "confirmed",
        address: "Plot 42, Madhapur, Hyderabad",
      },
    ],
    b2bEnquiries: [],
    notifications: [
      {
        id: 1,
        title: "Welcome to DealBay Demo Mode",
        message: "Explore all six Indian marketplace services with realistic static demo data.",
        is_read: false,
        created_at: "2026-12-15T08:00:00Z",
      },
      {
        id: 2,
        title: "Demo Order Delivered",
        message: "Your sample order DB-IND-2026-8001 has been marked delivered.",
        is_read: false,
        created_at: "2026-12-12T11:30:00Z",
      },
    ],
    messages: [
      {
        id: 1,
        participant: "Deccan Smart Retail Support",
        subject: "Order & Warranty Information",
        last_message: "Hello! All electronics carry 1-year authorized brand service warranty in India.",
        updated_at: "2026-12-14T16:10:00Z",
      },
    ],
    classifiedAds: DEMO_CLASSIFIED_ADS,
    savedClassifiedIds: [1001, 1005],
    nextId: 9100,
  };
}

let memoryStore: DemoStoreState = createInitialStore();

function loadStore(): DemoStoreState {
  if (typeof window === "undefined") return memoryStore;
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(memoryStore));
      return memoryStore;
    }
    const parsed = JSON.parse(raw) as DemoStoreState;
    const defaults = createInitialStore();
    return {
      ...defaults,
      ...parsed,
      classifiedAds: Array.isArray(parsed.classifiedAds) && parsed.classifiedAds.length > 0
        ? parsed.classifiedAds
        : defaults.classifiedAds,
      savedClassifiedIds: Array.isArray(parsed.savedClassifiedIds)
        ? parsed.savedClassifiedIds
        : defaults.savedClassifiedIds,
    };
  } catch {
    return memoryStore;
  }
}

function saveStore(store: DemoStoreState): void {
  memoryStore = store;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors in restricted browsers
    }
  }
}

function buildCartResponse(store: DemoStoreState) {
  let subtotal = 0;
  let mrpTotal = 0;
  let itemCount = 0;
  const items = store.cartItems
    .map((ci) => {
      const product = DEMO_SHOPPING_PRODUCTS_30.find((p) => p.id === ci.productId);
      if (!product) return null;
      const unitPrice = Number(product.price);
      const mrp = Number(product.mrp || product.price);
      subtotal += unitPrice * ci.quantity;
      mrpTotal += mrp * ci.quantity;
      itemCount += ci.quantity;
      return {
        id: ci.id,
        product,
        selected_variant: ci.selected_variant,
        quantity: ci.quantity,
        line_total: (unitPrice * ci.quantity).toFixed(2),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return {
    id: 1,
    subtotal: subtotal.toFixed(2),
    mrp_total: mrpTotal.toFixed(2),
    total_savings: Math.max(0, mrpTotal - subtotal).toFixed(2),
    item_count: itemCount,
    items,
  };
}

function findProductByIdOrSlug(param: string) {
  return findStaticShoppingProduct(param);
}

function filterShoppingProducts(params: URLSearchParams) {
  return filterStaticShoppingProducts({
    search: params.get("search") || "",
    category: params.get("category") || "",
    brand: params.get("brand") || "",
    city: params.get("city") || "",
    seller: params.get("seller") || "",
    minPrice: Number(params.get("min_price") || 0),
    maxPrice: Number(params.get("max_price") || 0),
    minDiscount: Number(params.get("min_discount") || 0),
    minRating: Number(params.get("min_rating") || 0),
    inStock: params.get("in_stock") === "1",
    isDeal: params.get("is_deal") === "1",
    isHandloom: params.get("is_handloom") === "1",
    sort: params.get("sort") || "newest",
  });
}

export async function handleStaticApiRequest<T>(
  method: string,
  path: string,
  rawBody?: unknown
): Promise<T> {
  const upperMethod = method.toUpperCase();
  const [pathnameRaw, queryStr = ""] = path.split("?");
  const pathname = pathnameRaw.startsWith("/") ? pathnameRaw : `/${pathnameRaw}`;
  const cleanPath = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const params = new URLSearchParams(queryStr);
  const body =
    typeof rawBody === "string"
      ? (() => {
          try {
            return JSON.parse(rawBody) as Record<string, unknown>;
          } catch {
            return {};
          }
        })()
      : ((rawBody as Record<string, unknown>) || {});

  const store = loadStore();

  // ---------------- HOMEPAGE ----------------
  if (cleanPath === "/homepage/") {
    return getStaticHomepageData() as T;
  }

  // ---------------- GLOBAL SEARCH ----------------
  if (cleanPath === "/search/") {
    const qRaw = (params.get("q") || "").trim();
    const q = qRaw.toLowerCase();
    const cityRaw = (params.get("city") || "").trim();
    const city = cityRaw.toLowerCase();
    const moduleFilter = (params.get("module") || "").trim().toLowerCase();

    const matchText = (text?: string) => !q || (text || "").toLowerCase().includes(q);
    const matchCity = (c?: string) => !city || (c || "").toLowerCase().includes(city);

    const include = (m: string) => !moduleFilter || moduleFilter === "all" || moduleFilter === m;

    return {
      query: qRaw,
      city: cityRaw,
      results: {
        shopping: include("shopping")
          ? DEMO_SHOPPING_PRODUCTS_30.filter(
              (p) => (matchText(p.title) || matchText(p.category_name) || matchText(p.brand)) && matchCity(p.city)
            )
          : [],
        classifieds: include("classifieds")
          ? store.classifiedAds.filter(
              (a) =>
                a.status !== "sold" &&
                (matchText(a.title) || matchText(a.description) || matchText(a.category_name) || matchText(a.location)) &&
                (matchCity(a.city) || matchCity(a.location))
            )
          : [],
        b2b_listings: include("b2b")
          ? DEMO_B2B_LISTINGS.filter(
              (b) => (matchText(b.title) || matchText(b.company_name) || matchText(b.category_name)) && matchCity(b.city)
            )
          : [],
        b2b_businesses: include("b2b")
          ? DEMO_B2B_SUPPLIERS.filter(
              (s) => (matchText(s.company_name) || matchText(s.category_name)) && matchCity(s.city)
            )
          : [],
        jobs: include("jobs")
          ? DEMO_JOBS.filter(
              (j) =>
                (matchText(j.title) || matchText(j.company_name) || matchText(j.skills_required)) &&
                matchCity(j.city)
            )
          : [],
        matrimony: include("matrimony")
          ? DEMO_MATRIMONY_PROFILES.filter(
              (m) => (matchText(m.display_name) || matchText(m.occupation) || matchText(m.education)) && matchCity(m.city)
            )
          : [],
        services: include("services")
          ? DEMO_SERVICES.filter(
              (s) => (matchText(s.title) || matchText(s.provider_name) || matchText(s.category_name)) && matchCity(s.city)
            )
          : [],
        education: include("education")
          ? DEMO_COURSES.filter(
              (c) => matchText(c.title) || matchText(c.instructor_name) || matchText(c.category_name)
            )
          : [],
      },
    } as T;
  }

  // ---------------- AUTH & USER ACCOUNT ----------------
  if (cleanPath === "/auth/me/") {
    return (store.user || null) as T;
  }
  if (cleanPath === "/auth/login/") {
    const identifier = String(body.identifier || body.email_or_mobile || body.email || DEFAULT_DEMO_USER.email);
    const demoUser: UserSummary = {
      ...DEFAULT_DEMO_USER,
      email: identifier.includes("@") ? identifier : DEFAULT_DEMO_USER.email,
      mobile: /^\d{10}$/.test(identifier) ? identifier : DEFAULT_DEMO_USER.mobile,
    };
    store.user = demoUser;
    saveStore(store);
    return {
      tokens: {
        access: "demo-access-token",
        refresh: "demo-refresh-token",
      },
      user: demoUser,
      message: "Signed in to DealBay Demo Account (demo only — not connected to production database).",
    } as T;
  }
  if (cleanPath === "/auth/register/") {
    const demoUser: UserSummary = {
      ...DEFAULT_DEMO_USER,
      full_name: String(body.full_name || "Rahul Sharma"),
      email: String(body.email || DEFAULT_DEMO_USER.email),
      mobile: String(body.mobile || DEFAULT_DEMO_USER.mobile),
    };
    store.user = demoUser;
    saveStore(store);
    return {
      tokens: {
        access: "demo-access-token",
        refresh: "demo-refresh-token",
      },
      user: demoUser,
      message: "Demo registration complete (frontend preview only — not persisted to production server).",
    } as T;
  }
  if (cleanPath === "/auth/logout/") {
    store.user = null;
    saveStore(store);
    return { detail: "Logged out from demo session." } as T;
  }
  if (cleanPath === "/auth/password-reset/" || cleanPath === "/auth/verify-otp/" || cleanPath === "/auth/roles/request/" || cleanPath === "/users/roles/request/") {
    return { message: "Demo role/verification request recorded locally (no backend server required)." } as T;
  }
  if (cleanPath === "/users/profile/") {
    if (upperMethod === "PATCH") {
      store.user = { ...(store.user || DEFAULT_DEMO_USER), ...body } as UserSummary;
      saveStore(store);
    }
    return (store.user || DEFAULT_DEMO_USER) as T;
  }
  if (cleanPath === "/users/addresses/") {
    if (upperMethod === "POST") {
      const next: DemoAddress = {
        id: ++store.nextId,
        label: String(body.label || "Home"),
        full_name: String(body.full_name || DEFAULT_DEMO_USER.full_name),
        phone: String(body.phone || DEFAULT_DEMO_USER.mobile),
        address_line1: String(body.address_line1 || ""),
        city: String(body.city || "Hyderabad"),
        state: String(body.state || "Telangana"),
        pincode: String(body.pincode || "500081"),
        is_default: store.addresses.length === 0,
      };
      store.addresses.push(next);
      saveStore(store);
      return next as T;
    }
    return store.addresses as T;
  }
  if (cleanPath === "/notifications/") {
    const unreadCount = store.notifications.filter((n) => !n.is_read).length;
    return { results: store.notifications, count: store.notifications.length, unread_count: unreadCount } as T;
  }
  if (cleanPath.startsWith("/notifications/")) {
    store.notifications = store.notifications.map((n) => ({ ...n, is_read: true }));
    saveStore(store);
    return { detail: "Notifications marked read." } as T;
  }
  if (cleanPath.startsWith("/messages/")) {
    if (upperMethod === "POST") {
      return {
        id: ++store.nextId,
        detail: "Demo message sent locally (static demonstration).",
      } as T;
    }
    return { results: store.messages, count: store.messages.length } as T;
  }
  if (cleanPath === "/upload/") {
    return { url: "/images/shopping/promotional/fallback-product.jpg" } as T;
  }

  // ---------------- SHOPPING MODULE ----------------
  if (cleanPath === "/shopping/home/") {
    return getStaticShoppingHomeData() as T;
  }
  if (cleanPath === "/shopping/categories/") {
    return DEMO_SHOPPING_CATEGORIES as T;
  }
  if (cleanPath === "/shopping/sellers/") {
    if (params.get("mine") === "1") {
      return { results: DEMO_SHOPPING_SELLERS.slice(0, 1), count: 1 } as T;
    }
    if (upperMethod === "POST") {
      return {
        ...DEMO_SHOPPING_SELLERS[0],
        store_name: String(body.store_name || "Demo Store"),
        status: "pending_review",
        message: "Demo seller application submitted (frontend demonstration only).",
      } as T;
    }
    return { results: DEMO_SHOPPING_SELLERS, count: DEMO_SHOPPING_SELLERS.length } as T;
  }
  if (cleanPath === "/shopping/seller/dashboard/") {
    return {
      total_products: 12,
      published_products: 10,
      pending_products: 2,
      rejected_products: 0,
      total_orders: 48,
      pending_orders: 5,
      completed_orders: 43,
      total_sales: "284590.00",
      recent_orders: store.orders,
    } as T;
  }
  if (cleanPath === "/shopping/seller/products/") {
    if (upperMethod === "POST") {
      return {
        ...DEMO_SHOPPING_PRODUCTS_30[0],
        id: ++store.nextId,
        title: String(body.title || "Demo Product"),
        status: "draft",
        message: "Demo product saved locally (not saved to production database).",
      } as T;
    }
    return { results: DEMO_SHOPPING_PRODUCTS_30.slice(0, 8), count: 8 } as T;
  }
  if (cleanPath === "/shopping/products/") {
    const filtered = filterShoppingProducts(params);
    const pageSize = Number(params.get("page_size") || 40);
    return { results: filtered.slice(0, pageSize), count: filtered.length } as T;
  }
  const reviewsMatch = cleanPath.match(/^\/shopping\/products\/([^/]+)\/reviews\/$/);
  if (reviewsMatch) {
    const product = findProductByIdOrSlug(reviewsMatch[1]);
    const pid = product?.id || 101;
    if (upperMethod === "POST") {
      const review = {
        id: ++store.nextId,
        user_name: store.user?.full_name || "Demo Shopper",
        rating: Number(body.rating || 5),
        title: String(body.title || "Verified Demo Review"),
        comment: String(body.comment || ""),
        created_at: new Date().toISOString(),
      };
      store.reviewsByProduct[pid] = [review, ...(store.reviewsByProduct[pid] || [])];
      saveStore(store);
      return review as T;
    }
    const existing = store.reviewsByProduct[pid] || [
      {
        id: 1,
        user_name: "Suresh Babu",
        rating: 5,
        title: "Excellent quality & prompt Indian delivery",
        comment: "Matched the exact description and pricing shown on DealBay Shopping.",
        created_at: "2026-12-06T12:00:00Z",
      },
    ];
    return { results: existing, count: existing.length } as T;
  }
  const productDetailMatch = cleanPath.match(/^\/shopping\/products\/([^/]+)\/$/);
  if (productDetailMatch) {
    const product = findProductByIdOrSlug(productDetailMatch[1]) || DEMO_SHOPPING_PRODUCTS_30[0];
    return product as T;
  }
  const pinMatch = cleanPath.match(/^\/shopping\/pincode\/([^/]+)\/$/);
  if (pinMatch) {
    const pin = decodeURIComponent(pinMatch[1]);
    return {
      pincode: pin,
      deliverable: /^\d{6}$/.test(pin),
      cod_eligible: true,
      message: `Delivery available to ${pin} in 2–4 business days across India.`,
    } as T;
  }
  if (cleanPath === "/shopping/coupons/validate/") {
    const code = String(body.code || "").trim().toUpperCase();
    const subtotal = Number(body.subtotal || 0);
    const coupon = DEMO_COUPONS.find((c) => c.code === code);
    if (!coupon) {
      throw new Error("Invalid demo coupon code. Try DEALBAY10, FESTIVAL15, or HANDLOOM15.");
    }
    if (subtotal < coupon.min) {
      throw new Error(`Minimum order ₹${coupon.min} required for ${coupon.code}.`);
    }
    const rawDiscount = Math.round((subtotal * coupon.percent) / 100);
    const discountAmount = Math.min(rawDiscount, coupon.max);
    return { code: coupon.code, discount_amount: discountAmount.toFixed(2) } as T;
  }

  // CART
  if (cleanPath === "/shopping/cart/") {
    return buildCartResponse(store) as T;
  }
  if (cleanPath === "/shopping/cart/items/" && upperMethod === "POST") {
    const pid = Number(body.product_id);
    const qty = Math.max(1, Number(body.quantity || 1));
    const variant = String(body.selected_variant || "");
    const existing = store.cartItems.find((i) => i.productId === pid && i.selected_variant === variant);
    if (existing) {
      existing.quantity += qty;
    } else {
      store.cartItems.push({ id: ++store.nextId, productId: pid, selected_variant: variant, quantity: qty });
    }
    saveStore(store);
    return buildCartResponse(store) as T;
  }
  const cartItemMatch = cleanPath.match(/^\/shopping\/cart\/items\/(\d+)\/$/);
  if (cartItemMatch) {
    const itemId = Number(cartItemMatch[1]);
    if (upperMethod === "PATCH") {
      const qty = Number(body.quantity || 1);
      if (qty <= 0) {
        store.cartItems = store.cartItems.filter((i) => i.id !== itemId);
      } else {
        store.cartItems = store.cartItems.map((i) => (i.id === itemId ? { ...i, quantity: qty } : i));
      }
      saveStore(store);
      return buildCartResponse(store) as T;
    }
    if (upperMethod === "DELETE") {
      store.cartItems = store.cartItems.filter((i) => i.id !== itemId);
      saveStore(store);
      return buildCartResponse(store) as T;
    }
  }
  if (cleanPath === "/shopping/cart/merge/" && upperMethod === "POST") {
    const incoming = (body.items as { product_id: number; quantity: number; selected_variant?: string }[]) || [];
    for (const it of incoming) {
      const variant = it.selected_variant || "";
      const existing = store.cartItems.find((x) => x.productId === it.product_id && x.selected_variant === variant);
      if (!existing) {
        store.cartItems.push({
          id: ++store.nextId,
          productId: it.product_id,
          selected_variant: variant,
          quantity: Math.max(1, it.quantity || 1),
        });
      }
    }
    saveStore(store);
    return buildCartResponse(store) as T;
  }
  if (cleanPath === "/shopping/cart/saved-for-later/") {
    if (upperMethod === "POST") {
      if (body.cart_item_id) {
        const ci = store.cartItems.find((i) => i.id === Number(body.cart_item_id));
        if (ci) {
          store.cartItems = store.cartItems.filter((i) => i.id !== ci.id);
          store.savedForLater.push({ id: ++store.nextId, productId: ci.productId, selected_variant: ci.selected_variant });
        }
      } else if (body.move_to_cart_id) {
        const sv = store.savedForLater.find((s) => s.id === Number(body.move_to_cart_id));
        if (sv) {
          store.savedForLater = store.savedForLater.filter((s) => s.id !== sv.id);
          store.cartItems.push({ id: ++store.nextId, productId: sv.productId, selected_variant: sv.selected_variant, quantity: 1 });
        }
      }
      saveStore(store);
      return { detail: "Updated saved items." } as T;
    }
    const results = store.savedForLater
      .map((s) => {
        const product = DEMO_SHOPPING_PRODUCTS_30.find((p) => p.id === s.productId);
        return product ? { id: s.id, product, selected_variant: s.selected_variant } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    return { results } as T;
  }

  // WISHLIST
  if (cleanPath === "/shopping/wishlist/") {
    if (upperMethod === "POST") {
      const pid = Number(body.product_id);
      if (pid && !store.wishlistProductIds.includes(pid)) {
        store.wishlistProductIds.push(pid);
        saveStore(store);
      }
      return { detail: "Added to wishlist (demo).", count: store.wishlistProductIds.length } as T;
    }
    const results = store.wishlistProductIds
      .map((pid, idx) => {
        const product = DEMO_SHOPPING_PRODUCTS_30.find((p) => p.id === pid);
        return product ? { id: idx + 1, product } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    return { results, count: results.length } as T;
  }
  const wishDelMatch = cleanPath.match(/^\/shopping\/wishlist\/(\d+)\/$/);
  if (wishDelMatch && upperMethod === "DELETE") {
    const pid = Number(wishDelMatch[1]);
    store.wishlistProductIds = store.wishlistProductIds.filter((id) => id !== pid);
    saveStore(store);
    return { detail: "Removed from wishlist." } as T;
  }

  // ORDERS & DEMO PAYMENTS
  if (cleanPath === "/shopping/orders/") {
    if (upperMethod === "POST") {
      const cartData = buildCartResponse(store);
      const total = Math.max(1, Number(cartData.subtotal || 1499)).toFixed(2);
      const newOrder: DemoOrder = {
        id: ++store.nextId,
        order_number: `DB-DEMO-${new Date().getFullYear()}-${store.nextId}`,
        status: "confirmed",
        payment_status: "paid",
        total_amount: total,
        delivery_method: String(body.delivery_method || "standard"),
        created_at: new Date().toISOString(),
        shipping_address: (body.shipping_address as Record<string, string>) || store.addresses[0] || {},
        items: cartData.items.map((it) => ({
          id: it.id,
          product_title: it.product.title,
          quantity: it.quantity,
          price: it.product.price,
          primary_image: it.product.primary_image,
        })),
      };
      store.orders = [newOrder, ...store.orders];
      store.cartItems = [];
      saveStore(store);
      return newOrder as T;
    }
    return { results: store.orders, count: store.orders.length } as T;
  }
  const orderDetailMatch = cleanPath.match(/^\/shopping\/orders\/([^/]+)\/$/);
  if (orderDetailMatch) {
    const order = store.orders.find((o) => String(o.id) === orderDetailMatch[1]) || store.orders[0];
    return order as T;
  }
  if (cleanPath === "/payments/create/") {
    return { razorpay: { order_id: `order_demo_${Date.now()}`, amount: 10000, currency: "INR" } } as T;
  }
  if (cleanPath === "/payments/verify/") {
    return { status: "verified", demo: true, message: "Demo payment confirmed locally (no real transaction processed)." } as T;
  }

  // ---------------- B2B MODULE ----------------
  if (cleanPath === "/b2b/categories/") {
    return DEMO_B2B_CATEGORIES as T;
  }
  if (cleanPath === "/b2b/businesses/") {
    if (upperMethod === "POST") {
      return {
        ...DEMO_B2B_SUPPLIERS[0],
        id: ++store.nextId,
        company_name: String(body.company_name || "Demo Enterprise"),
        status: "pending_review",
        message: "Demo business listing saved locally (frontend preview only).",
      } as T;
    }
    const q = (params.get("search") || "").toLowerCase();
    const city = (params.get("city") || "").toLowerCase();
    const results = DEMO_B2B_SUPPLIERS.filter(
      (s) =>
        (!q || s.company_name.toLowerCase().includes(q) || s.category_name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)) &&
        (!city || s.city.toLowerCase().includes(city))
    );
    return { results, count: results.length } as T;
  }
  const b2bBizDetail = cleanPath.match(/^\/b2b\/businesses\/(\d+)\/$/);
  if (b2bBizDetail) {
    const biz = DEMO_B2B_SUPPLIERS.find((s) => s.id === Number(b2bBizDetail[1])) || DEMO_B2B_SUPPLIERS[0];
    return biz as T;
  }
  if (cleanPath === "/b2b/listings/") {
    const q = (params.get("search") || "").toLowerCase();
    const city = (params.get("city") || "").toLowerCase();
    const category = (params.get("category") || "").toLowerCase();
    const results = DEMO_B2B_LISTINGS.filter(
      (l) =>
        (!q || l.title.toLowerCase().includes(q) || l.company_name.toLowerCase().includes(q) || l.category_name.toLowerCase().includes(q)) &&
        (!city || l.city.toLowerCase().includes(city)) &&
        (!category || l.category_name.toLowerCase().includes(category))
    );
    return { results, count: results.length } as T;
  }
  if (cleanPath === "/b2b/enquiries/" || cleanPath === "/b2b/quotations/requests/") {
    if (upperMethod === "POST") {
      const enq = {
        id: ++store.nextId,
        business_id: Number(body.business || 201),
        message: String(body.message || "Wholesale quotation request"),
        quantity: Number(body.quantity || 50),
        status: "submitted_demo",
        created_at: new Date().toISOString(),
        detail: "Demo quotation enquiry sent! (Frontend preview — not saved to production database).",
      };
      store.b2bEnquiries.unshift(enq);
      saveStore(store);
      return enq as T;
    }
    return { results: store.b2bEnquiries, count: store.b2bEnquiries.length } as T;
  }

  // ---------------- JOBS MODULE ----------------
  if (cleanPath === "/jobs/categories/") {
    return DEMO_JOB_CATEGORIES as T;
  }
  if (cleanPath === "/jobs/employers/") {
    return { results: DEMO_EMPLOYERS, count: DEMO_EMPLOYERS.length } as T;
  }
  if (cleanPath === "/jobs/listings/") {
    if (upperMethod === "POST") {
      return {
        ...DEMO_JOBS[0],
        id: ++store.nextId,
        title: String(body.title || "Demo Job Posting"),
        message: "Demo job created locally (not saved to production server).",
      } as T;
    }
    const q = (params.get("search") || "").toLowerCase();
    const city = (params.get("city") || "").toLowerCase();
    const empType = (params.get("employment_type") || "").toLowerCase();
    const category = (params.get("category") || "").toLowerCase();
    const results = DEMO_JOBS.filter(
      (j) =>
        (!q || j.title.toLowerCase().includes(q) || j.company_name.toLowerCase().includes(q) || j.skills_required.toLowerCase().includes(q)) &&
        (!city || j.city.toLowerCase().includes(city)) &&
        (!empType || j.employment_type === empType) &&
        (!category || j.category_name.toLowerCase().includes(category))
    );
    return { results, count: results.length } as T;
  }
  const jobDetail = cleanPath.match(/^\/jobs\/listings\/(\d+)\/$/);
  if (jobDetail) {
    const job = DEMO_JOBS.find((j) => j.id === Number(jobDetail[1])) || DEMO_JOBS[0];
    return job as T;
  }
  if (cleanPath === "/jobs/applications/") {
    if (upperMethod === "POST") {
      const jid = Number(body.job || body.job_id);
      if (jid && !store.appliedJobIds.includes(jid)) store.appliedJobIds.push(jid);
      saveStore(store);
      return {
        id: ++store.nextId,
        job: jid,
        status: "applied",
        message: "Demo job application submitted locally (not sent to production server).",
      } as T;
    }
    const results = store.appliedJobIds.map((jid, idx) => {
      const job = DEMO_JOBS.find((j) => j.id === jid) || DEMO_JOBS[0];
      return { id: idx + 1, job, job_title: job.title, company_name: job.company_name, status: "applied", created_at: "2026-12-14T10:00:00Z" };
    });
    return { results, count: results.length } as T;
  }
  if (cleanPath === "/jobs/saved/" || cleanPath.startsWith("/jobs/saved/")) {
    if (upperMethod === "POST") {
      const jid = Number(body.job || body.job_id);
      if (jid && !store.savedJobIds.includes(jid)) store.savedJobIds.push(jid);
      saveStore(store);
      return { detail: "Job saved locally in demo mode." } as T;
    }
    const results = store.savedJobIds.map((jid, idx) => ({
      id: idx + 1,
      job: DEMO_JOBS.find((j) => j.id === jid) || DEMO_JOBS[0],
    }));
    return { results, count: results.length } as T;
  }

  // ---------------- MATRIMONY MODULE ----------------
  if (cleanPath === "/matrimony/profiles/") {
    const q = (params.get("search") || "").toLowerCase();
    const city = (params.get("city") || "").toLowerCase();
    const gender = (params.get("gender") || "").toLowerCase();
    const language = (params.get("language") || "").toLowerCase();
    const results = DEMO_MATRIMONY_PROFILES.filter(
      (m) =>
        !store.blockedMatrimonyIds.includes(m.id) &&
        (!q || m.display_name.toLowerCase().includes(q) || m.occupation.toLowerCase().includes(q) || m.education.toLowerCase().includes(q)) &&
        (!city || m.city.toLowerCase().includes(city)) &&
        (!gender || m.gender.toLowerCase() === gender) &&
        (!language || m.mother_tongue.toLowerCase().includes(language))
    );
    return { results, count: results.length } as T;
  }
  const matDetail = cleanPath.match(/^\/matrimony\/profiles\/(\d+)\/$/);
  if (matDetail) {
    const profile = DEMO_MATRIMONY_PROFILES.find((m) => m.id === Number(matDetail[1])) || DEMO_MATRIMONY_PROFILES[0];
    return profile as T;
  }
  if (cleanPath === "/matrimony/interests/") {
    if (upperMethod === "POST") {
      const pid = Number(body.receiver || body.profile_id || 401);
      const prof = DEMO_MATRIMONY_PROFILES.find((m) => m.id === pid) || DEMO_MATRIMONY_PROFILES[0];
      const item = {
        id: ++store.nextId,
        profile_id: pid,
        profile_name: prof.display_name,
        status: "pending",
        message: String(body.message || "Demo interest sent!"),
        created_at: new Date().toISOString(),
      };
      store.matrimonyInterestsSent.unshift(item);
      saveStore(store);
      return { ...item, detail: "Interest submitted locally (fictional demo profile)." } as T;
    }
    return { results: store.matrimonyInterestsSent, count: store.matrimonyInterestsSent.length } as T;
  }
  if (cleanPath === "/matrimony/block/" && upperMethod === "POST") {
    const pid = Number(body.blocked_profile || body.profile_id);
    if (pid && !store.blockedMatrimonyIds.includes(pid)) store.blockedMatrimonyIds.push(pid);
    saveStore(store);
    return { detail: "Demo profile hidden locally." } as T;
  }
  if (cleanPath === "/matrimony/reports/" && upperMethod === "POST") {
    return { detail: "Demo moderation report recorded locally." } as T;
  }

  // ---------------- LOCAL SERVICES MODULE ----------------
  if (cleanPath === "/services/categories/") {
    return DEMO_SERVICE_CATEGORIES as T;
  }
  if (cleanPath === "/services/providers/") {
    if (params.get("mine") === "1") {
      return { results: [], count: 0 } as T;
    }
    if (upperMethod === "POST") {
      return {
        id: ++store.nextId,
        business_name: String(body.business_name || "Demo Service Partner"),
        status: "pending_review",
        message: "Demo provider registration recorded locally.",
      } as T;
    }
    return { results: DEMO_SERVICE_PROVIDERS, count: DEMO_SERVICE_PROVIDERS.length } as T;
  }
  if (cleanPath === "/services/listings/") {
    const q = (params.get("search") || "").toLowerCase();
    const city = (params.get("city") || "").toLowerCase();
    const category = (params.get("category") || "").toLowerCase();
    const results = DEMO_SERVICES.filter(
      (s) =>
        (!q || s.title.toLowerCase().includes(q) || s.provider_name.toLowerCase().includes(q) || s.category_name.toLowerCase().includes(q)) &&
        (!city || s.city.toLowerCase().includes(city)) &&
        (!category || s.category_name.toLowerCase().includes(category))
    );
    return { results, count: results.length } as T;
  }
  if (cleanPath === "/services/bookings/") {
    if (upperMethod === "POST") {
      const sid = Number(body.service || 501);
      const svc = DEMO_SERVICES.find((s) => s.id === sid) || DEMO_SERVICES[0];
      const booking = {
        id: ++store.nextId,
        service_id: sid,
        service_title: svc.title,
        booking_date: String(body.booking_date || "2026-12-22"),
        time_slot: String(body.time_slot || "10:00 AM - 12:00 PM"),
        status: "confirmed_demo",
        address: String(body.address || "Hyderabad"),
      };
      store.serviceBookings.unshift(booking);
      saveStore(store);
      return { ...booking, detail: "Demo service booking confirmed locally (frontend demonstration)." } as T;
    }
    return { results: store.serviceBookings, count: store.serviceBookings.length } as T;
  }

  // ---------------- EDUCATION MODULE ----------------
  if (cleanPath === "/education/categories/") {
    return DEMO_COURSE_CATEGORIES as T;
  }
  if (cleanPath === "/education/instructors/") {
    return { results: DEMO_INSTRUCTORS, count: DEMO_INSTRUCTORS.length } as T;
  }
  if (cleanPath === "/education/courses/") {
    const q = (params.get("search") || "").toLowerCase();
    const level = (params.get("level") || "").toLowerCase();
    const category = (params.get("category") || "").toLowerCase();
    const results = DEMO_COURSES.filter(
      (c) =>
        (!q || c.title.toLowerCase().includes(q) || c.instructor_name.toLowerCase().includes(q) || c.category_name.toLowerCase().includes(q)) &&
        (!level || c.level.toLowerCase() === level) &&
        (!category || c.category_name.toLowerCase().includes(category))
    );
    return { results, count: results.length } as T;
  }
  const courseDetail = cleanPath.match(/^\/education\/courses\/(\d+)\/$/);
  if (courseDetail) {
    const cid = Number(courseDetail[1]);
    const course = DEMO_COURSES.find((c) => c.id === cid) || DEMO_COURSES[0];
    const curriculum = DEMO_COURSE_DETAILS[course.id] || { modules: [] };
    return {
      ...course,
      ...curriculum,
      is_enrolled: store.enrolledCourseIds.includes(course.id),
    } as T;
  }
  if (cleanPath === "/education/enrollments/") {
    if (upperMethod === "POST") {
      const cid = Number(body.course || body.course_id || 601);
      if (!store.enrolledCourseIds.includes(cid)) store.enrolledCourseIds.push(cid);
      saveStore(store);
      return { id: ++store.nextId, course: cid, status: "enrolled", detail: "Enrolled in demo course!" } as T;
    }
    const results = store.enrolledCourseIds.map((cid, idx) => ({
      id: idx + 1,
      course: DEMO_COURSES.find((c) => c.id === cid) || DEMO_COURSES[0],
      progress_percent: 35,
    }));
    return { results, count: results.length } as T;
  }
  const lessonComplete = cleanPath.match(/^\/education\/lessons\/(\d+)\/complete\/$/);
  if (lessonComplete && upperMethod === "POST") {
    const lid = Number(lessonComplete[1]);
    if (!store.completedLessonIds.includes(lid)) store.completedLessonIds.push(lid);
    saveStore(store);
    return { detail: "Demo lesson marked complete." } as T;
  }

  // ---------------- CLASSIFIEDS MODULE ----------------
  if (cleanPath === "/classifieds/categories/") {
    return CLASSIFIED_CATEGORIES as T;
  }
  if (cleanPath === "/classifieds/ads/") {
    if (upperMethod === "POST") {
      const catId = Number(body.category || 12);
      const cat = CLASSIFIED_CATEGORIES.find((c) => c.id === catId || c.slug === String(body.category)) || CLASSIFIED_CATEGORIES[CLASSIFIED_CATEGORIES.length - 1];
      const rawImages = Array.isArray(body.images)
        ? body.images.map((x) => String(x)).filter(Boolean)
        : [];
      const fallbackImg = "/images/placeholders/shopping.png";
      const images = rawImages.length > 0 ? rawImages : [fallbackImg];
      const id = ++store.nextId;
      const title = String(body.title || "Untitled Classified Ad").trim();
      const slugBase = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "ad";
      const locationStr = String(body.location || body.city || "Hyderabad").trim();
      const cityStr = String(body.city || locationStr.split(",").pop()?.trim() || "Hyderabad").trim();
      const newAd: ClassifiedAd = {
        id,
        slug: `${slugBase}-${id}`,
        title,
        description: String(body.description || "").trim(),
        price: String(body.price ?? "0"),
        is_negotiable: Boolean(body.is_negotiable),
        category: cat.id,
        category_name: cat.name,
        category_slug: cat.slug,
        condition: (String(body.condition || "good") as ClassifiedCondition),
        location: locationStr,
        city: cityStr,
        state: String(body.state || "India"),
        seller_name: String(body.seller_name || store.user?.full_name || "DealBay Seller").trim(),
        seller_phone: String(body.seller_phone || body.contact_number || store.user?.mobile || "9000000000").replace(/\D/g, "").slice(-10),
        seller_verified: Boolean(store.user?.is_verified),
        seller_member_since: String(new Date().getFullYear()),
        seller_type: "Individual",
        images,
        primary_image: images[0],
        is_featured: false,
        views_count: 1,
        created_at: new Date().toISOString(),
        status: "active",
        owner_id: store.user?.id ?? null,
      };
      store.classifiedAds = [newAd, ...store.classifiedAds];
      saveStore(store);
      return newAd as T;
    }
    const filtered = filterClassifiedAds(store.classifiedAds, {
      search: params.get("search") || "",
      category: params.get("category") || "",
      location: params.get("location") || params.get("city") || "",
      condition: params.get("condition") || "",
      minPrice: Number(params.get("min_price") || 0),
      maxPrice: Number(params.get("max_price") || 0),
      sort: params.get("sort") || "newest",
    });
    return { results: filtered, count: filtered.length } as T;
  }
  const classifiedContactMatch = cleanPath.match(/^\/classifieds\/ads\/([^/]+)\/contact\/$/);
  if (classifiedContactMatch && upperMethod === "POST") {
    const key = classifiedContactMatch[1];
    const ad = store.classifiedAds.find((a) => String(a.id) === key || a.slug === key);
    if (ad) {
      store.messages.unshift({
        id: ++store.nextId,
        participant: ad.seller_name,
        subject: `Enquiry: ${ad.title}`,
        last_message: String(body.message || "Hi, I am interested in your classified listing."),
        updated_at: new Date().toISOString(),
      });
      saveStore(store);
    }
    return {
      detail: "Message sent to seller successfully!",
      seller_phone: ad?.seller_phone || "",
    } as T;
  }
  const classifiedDetailMatch = cleanPath.match(/^\/classifieds\/ads\/([^/]+)\/$/);
  if (classifiedDetailMatch) {
    const key = classifiedDetailMatch[1];
    const ad = store.classifiedAds.find((a) => String(a.id) === key || a.slug === key);
    if (!ad) {
      throw new Error("Classified listing not found.");
    }
    if (upperMethod === "DELETE") {
      store.classifiedAds = store.classifiedAds.filter((a) => a.id !== ad.id);
      saveStore(store);
      return { detail: "Ad deleted." } as T;
    }
    const related = store.classifiedAds
      .filter((a) => a.id !== ad.id && a.category_slug === ad.category_slug)
      .slice(0, 4);
    return { ...ad, related_ads: related } as T;
  }
  if (cleanPath === "/classifieds/saved/") {
    if (upperMethod === "POST") {
      const adId = Number(body.ad_id);
      let saved = false;
      if (adId) {
        if (store.savedClassifiedIds.includes(adId)) {
          store.savedClassifiedIds = store.savedClassifiedIds.filter((id) => id !== adId);
          saved = false;
        } else {
          store.savedClassifiedIds.push(adId);
          saved = true;
        }
        saveStore(store);
      }
      return { saved, saved_ids: store.savedClassifiedIds } as T;
    }
    return { saved_ids: store.savedClassifiedIds } as T;
  }

  // Fallback empty list/object for secondary admin/dashboard paths in demo mode
  return { results: [], count: 0 } as T;
}
