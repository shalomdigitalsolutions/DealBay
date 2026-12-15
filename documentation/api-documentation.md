# DealBay REST API Documentation

Base URL: `/api/v1/`
Interactive OpenAPI / Swagger Docs:
- Swagger UI: `/api/docs/`
- ReDoc: `/api/redoc/`
- OpenAPI Schema JSON/YAML: `/api/schema/`

## Authentication (`/api/v1/auth/`)
- `POST /auth/register/` — Register a single common DealBay account (`full_name`, `email`, `mobile`, `password`, `confirm_password`, `accept_terms`).
- `POST /auth/login/` — Sign in using email or 10-digit Indian mobile + password; returns JWT `access`/`refresh` tokens and user summary.
- `POST /auth/logout/` — Blacklists refresh token and closes active session.
- `POST /auth/refresh/` — Rotates JWT access & refresh tokens.
- `POST /auth/verify/` — Verifies email/mobile OTP.
- `POST /auth/forgot-password/` & `POST /auth/reset-password/` — OTP-based password reset.
- `GET /auth/me/` — Returns authenticated user, profile, and approved roles.

## Users (`/api/v1/users/`)
- `GET/PATCH /users/profile/` — View or update profile info.
- `GET/POST/PATCH/DELETE /users/addresses/` — Manage Indian shipping addresses with 6-digit PIN validation.
- `GET/POST /users/documents/` — Upload KYC/verification documents.
- `GET /users/roles/` & `POST /users/roles/request/` — View available roles and request additional roles.
- `POST /users/change-password/` & `POST /users/deactivate/` — Security & account deactivation.

## Six Marketplace Modules
- **Shopping (`/api/v1/shopping/`)**: `categories/`, `sellers/`, `products/`, `products/{id}/reviews/`, `cart/`, `cart/items/`, `wishlist/`, `orders/`, `orders/{id}/cancel/`, `seller/orders/`.
- **B2B (`/api/v1/b2b/`)**: `categories/`, `businesses/`, `listings/`, `enquiries/`, `quotations/requests/`, `quotations/`.
- **Jobs (`/api/v1/jobs/`)**: `categories/`, `seeker-profile/`, `resumes/`, `employers/`, `listings/`, `applications/`, `applications/{id}/status/`, `saved/`.
- **Matrimony (`/api/v1/matrimony/`)**: `profiles/`, `interests/`, `interests/{id}/decision/`, `block/`, `reports/`.
- **Local Services (`/api/v1/services/`)**: `categories/`, `providers/`, `availability/`, `listings/`, `listings/{id}/reviews/`, `bookings/`, `bookings/{id}/action/`.
- **Education (`/api/v1/education/`)**: `categories/`, `instructors/`, `courses/`, `courses/{id}/modules/`, `modules/{id}/lessons/`, `enrollments/`, `lessons/{id}/complete/`, `courses/{id}/reviews/`.

## Shared Services & Moderation
- **Common**: `GET /health/`, `POST /upload/`, `GET /search/`, `GET /homepage/`, `support-tickets/`, `reports/`.
- **Messaging**: `GET/POST /messages/conversations/`, `GET /messages/conversations/{id}/`, `POST /messages/`.
- **Notifications**: `GET /notifications/`, `POST /notifications/read/`.
- **Payments (Razorpay)**: `GET /payments/`, `POST /payments/create/`, `POST /payments/verify/`, `POST /payments/webhook/`, `GET/POST /payments/refunds/`.
- **Admin Moderation (`/api/v1/management/`)**: `overview/`, `my-submissions/`, `approvals/`, `approvals/{id}/approve/`, `approvals/{id}/reject/`, `approvals/{id}/request-changes/`, `users/`, `users/{id}/action/`, `role-requests/`, `audit-logs/`.
