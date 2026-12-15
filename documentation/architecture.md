# DealBay Architecture

## Modular Monolith Overview

DealBay is built as a modular monolithic full-stack platform with:
- **One Next.js App Router Frontend (`frontend/`)**
- **One Django + Django REST Framework Backend (`backend/`)**
- **One MySQL 8 Database (`dealbay_db`)**
- **Six Business Modules**: `shopping`, `b2b`, `jobs`, `matrimony`, `services`, `education`
- **Shared Core Services**: `accounts` (common auth & multi-role RBAC), `common` (upload, global search, homepage aggregate, reports, support tickets), `moderation` (central approval workflow & audit logs), `messaging`, `notifications`, `payments` (Razorpay), `advertisements`, and `analytics`.

```mermaid
flowchart TD
    Web["Next.js App Router Frontend (Port 3000)"] -->|REST API + JWT /api/v1/| API["Django REST Framework Backend (Port 8000)"]
    Mobile["Future Android / iOS Apps"] -->|REST API + JWT /api/v1/| API

    subgraph Backend["DealBay Modular Monolith"]
        Core["Shared Core: accounts, common, moderation, notifications, messaging, payments, ads, analytics"]
        Mod1["Shopping Marketplace"]
        Mod2["B2B Marketplace"]
        Mod3["Jobs & Recruitment"]
        Mod4["Matrimony & Matchmaking"]
        Mod5["Local Services"]
        Mod6["Digital Skills & Training"]
        Core --- Mod1 & Mod2 & Mod3 & Mod4 & Mod5 & Mod6
    end

    API --> MySQL["MySQL 8 (dealbay_db)"]
    API --> Redis["Redis (Cache & Celery Broker)"]
    API --> Storage["Local Media / Cloudinary Storage"]
    API --> Razorpay["Razorpay Payment Gateway"]
```

## Key Architectural Rules
1. **Single Common Account**: Users register once in `accounts.User` and can hold multiple roles via `UserRole` (`customer`, `seller`, `business_buyer`, `supplier`, `job_seeker`, `employer`, `matrimony_member`, `service_provider`, `instructor`, `admin`).
2. **Central Moderation**: Every user-generated listing and provider/seller/employer/instructor onboarding profile enters `moderation.ListingSubmission` in `pending_review` state and only appears publicly once `status` is `approved` or `published`. Admins cannot approve their own submissions.
3. **Privacy-by-Design in Matrimony**: Public serializers strip `contact_phone`, private family details, and restricted photos unless the viewer is authenticated and/or a mutual accepted match.
4. **Backend-Verified Payments**: Razorpay order creation and HMAC signature verification happen exclusively on the Django backend.
