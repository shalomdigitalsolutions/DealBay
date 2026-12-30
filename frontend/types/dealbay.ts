export interface UserRoleInfo {
  id: number;
  role_code: string;
  role_name: string;
  requires_verification: boolean;
  status: string;
  notes?: string;
}

export interface UserProfile {
  avatar_url: string;
  bio: string;
  gender: string;
  date_of_birth: string | null;
  city: string;
  state: string;
  pincode: string;
  preferred_language: string;
  completion_percentage: number;
}

export interface UserSummary {
  id: number;
  email: string;
  mobile: string;
  full_name: string;
  is_staff: boolean;
  is_superuser: boolean;
  email_verified: boolean;
  mobile_verified: boolean;
  is_verified: boolean;
  is_suspended: boolean;
  created_at: string;
  profile: UserProfile;
  roles: UserRoleInfo[];
  approved_roles: string[];
}

export interface Product {
  id: number;
  seller: number;
  seller_name: string;
  seller_slug: string;
  seller_city: string;
  seller_verified: boolean;
  category: number;
  category_name: string;
  category_slug: string;
  title: string;
  slug: string;
  brand: string;
  sku?: string;
  description: string;
  specifications?: Record<string, string>;
  variants?: { name: string; options: string[] }[];
  price: string;
  mrp: string | null;
  discount_percent?: number;
  stock_quantity: number;
  city: string;
  state: string;
  delivery_days?: number;
  return_days?: number;
  is_deal_of_day?: boolean;
  is_bestseller?: boolean;
  is_handloom?: boolean;
  status: string;
  rejection_reason?: string;
  rating_avg: string;
  review_count: number;
  sold_count?: number;
  primary_image: string;
  images?: { id: number; image_url: string; alt_text: string; is_primary: boolean }[];
}

export interface ShoppingCategory {
  id: number;
  name: string;
  slug: string;
  icon: string;
  image_url: string;
  sort_order?: number;
  product_count?: number;
}

export interface ShoppingSeller {
  id: number;
  user: number;
  user_name: string;
  store_name: string;
  slug: string;
  business_type: string;
  owner_name: string;
  contact_email: string;
  contact_mobile: string;
  business_address: string;
  gst_number: string;
  description: string;
  city: string;
  state: string;
  logo_url: string;
  status: string;
  is_verified: boolean;
  rejection_reason: string;
  product_count: number;
  featured_products: { id: number; slug: string; title: string; price: string; primary_image: string }[];
}

export interface BusinessProfile {
  id: number;
  user: number;
  owner_name: string;
  company_name: string;
  slug: string;
  business_type: string;
  industry: string;
  gst_number: string;
  established_year: number | null;
  logo_url: string;
  description: string;
  city: string;
  state: string;
  status: string;
  is_verified: boolean;
}

export interface B2BListing {
  id: number;
  business: number;
  company_name: string;
  business_slug: string;
  business_type: string;
  business_verified: boolean;
  category: number;
  category_name: string;
  title: string;
  slug: string;
  description: string;
  min_order_quantity: number;
  unit_label: string;
  price_min: string;
  price_max: string;
  lead_time_days: number;
  city: string;
  state: string;
  status: string;
  primary_image: string;
}

export interface Job {
  id: number;
  employer: number;
  company_name: string;
  company_slug: string;
  company_logo: string;
  employer_verified: boolean;
  category: number;
  category_name: string;
  title: string;
  slug: string;
  description: string;
  qualifications: string;
  skills_required: string;
  experience_min_years: number;
  experience_max_years: number;
  salary_min_inr: number;
  salary_max_inr: number;
  employment_type: string;
  city: string;
  state: string;
  is_remote: boolean;
  openings: number;
  status: string;
  created_at: string;
}

export interface MatrimonyProfile {
  id: number;
  profile_code: string;
  display_name: string;
  gender: string;
  age: number;
  height_cm: number | null;
  marital_status: string;
  religion: string;
  mother_tongue: string;
  education: string;
  occupation: string;
  annual_income_range: string;
  city: string;
  state: string;
  about_me: string;
  family_details: string;
  contact_phone: string;
  photo_visibility: string;
  is_demo: boolean;
  is_verified: boolean;
  is_mutual_match: boolean;
  primary_photo: string;
  user?: number;
}

export interface ServiceItem {
  id: number;
  provider: number;
  provider_name: string;
  provider_slug: string;
  provider_verified: boolean;
  category: number;
  category_name: string;
  title: string;
  slug: string;
  description: string;
  base_price: string;
  price_unit: string;
  duration_minutes: number;
  image_url: string;
  city: string;
  state: string;
  rating_avg: string;
  review_count: number;
  status: string;
}

export interface Course {
  id: number;
  instructor: number;
  instructor_name: string;
  instructor_slug: string;
  instructor_headline: string;
  instructor_verified: boolean;
  category: number;
  category_name: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  thumbnail_url: string;
  price: string;
  level: string;
  language: string;
  duration_hours: string;
  has_certificate: boolean;
  rating_avg: string;
  review_count: number;
  enrollment_count: number;
  is_enrolled: boolean;
  modules?: {
    id: number;
    title: string;
    lessons: {
      id: number;
      title: string;
      content: string;
      video_url: string;
      resource_url: string;
      duration_minutes: number;
      is_free_preview: boolean;
      quiz_question: string;
      quiz_options: string[];
    }[];
  }[];
}

export interface Advertisement {
  id: number;
  title: string;
  subtitle: string;
  badge_text: string;
  cta_label: string;
  image_url: string;
  target_url: string;
  placement: string;
  module: string;
}

export type ClassifiedCondition = "new" | "like_new" | "good" | "fair";

export interface ClassifiedCategory {
  id: number;
  name: string;
  slug: string;
  icon: string;
  description?: string;
}

export interface ClassifiedAd {
  id: number;
  slug: string;
  title: string;
  description: string;
  price: string;
  is_negotiable: boolean;
  category: number;
  category_name: string;
  category_slug: string;
  condition: ClassifiedCondition;
  location: string;
  city: string;
  state: string;
  seller_name: string;
  seller_phone: string;
  seller_verified: boolean;
  seller_member_since: string;
  seller_type: "Individual" | "Dealer" | "Owner";
  images: string[];
  primary_image: string;
  is_featured?: boolean;
  views_count: number;
  created_at: string;
  status: "active" | "sold" | "pending_review";
  owner_id?: number | null;
}
