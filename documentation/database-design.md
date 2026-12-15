# DealBay MySQL Database Design (`dealbay_db`)

DealBay uses MySQL 8.0 (`utf8mb4_unicode_ci`) managed exclusively through Django ORM migrations.

## Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o| user_profiles : has
    users ||--o{ user_roles : assigned
    roles ||--o{ user_roles : grants
    users ||--o{ user_addresses : owns
    users ||--o{ user_documents : uploads
    users ||--o{ user_sessions : tracks
    users ||--o{ user_verifications : verifies
    users ||--o{ notifications : receives
    users ||--o{ listing_submissions : submits
    listing_submissions ||--o{ approval_history : logs
    users ||--o{ payments : initiates
    payments ||--o{ refunds : refunds
    conversations ||--o{ conversation_members : includes
    conversations ||--o{ messages : contains

    users ||--o| seller_profiles : sells_via
    seller_profiles ||--o{ products : lists
    product_categories ||--o{ products : categorizes
    products ||--o{ product_images : has
    users ||--o| carts : owns
    carts ||--o{ cart_items : holds
    users ||--o{ orders : places
    orders ||--o{ order_items : contains
    orders ||--o| shipments : ships_via
    products ||--o{ product_reviews : reviewed_by

    users ||--o| business_profiles : operates
    business_profiles ||--o{ b2b_listings : publishes
    b2b_categories ||--o{ b2b_listings : categorizes
    b2b_listings ||--o{ quotation_requests : receives
    quotation_requests ||--o{ quotations : answered_by
    business_profiles ||--o{ b2b_enquiries : receives

    users ||--o| job_seeker_profiles : seeks_via
    job_seeker_profiles ||--o{ resumes : uploads
    users ||--o| employer_profiles : hires_via
    employer_profiles ||--o{ jobs : posts
    job_categories ||--o{ jobs : categorizes
    jobs ||--o{ job_applications : receives

    users ||--o| matrimony_profiles : creates
    matrimony_profiles ||--o| matrimony_preferences : defines
    matrimony_profiles ||--o{ matrimony_photos : displays
    matrimony_profiles ||--o{ matrimony_interests : sends_receives

    users ||--o| service_providers : provides_via
    service_providers ||--o{ services : offers
    service_categories ||--o{ services : categorizes
    services ||--o{ service_bookings : booked_for
    service_bookings ||--o| service_reviews : reviewed_in

    users ||--o| instructor_profiles : teaches_via
    instructor_profiles ||--o{ courses : authors
    course_categories ||--o{ courses : categorizes
    courses ||--o{ course_modules : contains
    course_modules ||--o{ course_lessons : contains
    users ||--o{ enrollments : enrolls
    enrollments ||--o{ lesson_progress : tracks
    enrollments ||--o| certificates : earns
```

## Table Groups
- **Common & Security**: `users`, `roles`, `user_roles`, `user_profiles`, `user_addresses`, `user_documents`, `user_sessions`, `user_verifications`, `notifications`, `conversations`, `conversation_members`, `messages`, `payments`, `refunds`, `advertisements`, `reviews`, `reports`, `support_tickets`, `listing_submissions`, `approval_history`, `moderation_actions`, `audit_logs`.
- **Shopping**: `product_categories`, `seller_profiles`, `products`, `product_images`, `carts`, `cart_items`, `wishlists`, `orders`, `order_items`, `shipments`, `product_reviews`.
- **B2B**: `b2b_categories`, `business_profiles`, `b2b_listings`, `b2b_listing_images`, `quotation_requests`, `quotations`, `b2b_enquiries`.
- **Jobs**: `job_categories`, `job_seeker_profiles`, `employer_profiles`, `resumes`, `jobs`, `job_applications`, `saved_jobs`.
- **Matrimony**: `matrimony_profiles`, `matrimony_preferences`, `matrimony_photos`, `matrimony_interests`, `profile_blocks`, `profile_reports`.
- **Services**: `service_categories`, `service_providers`, `services`, `service_areas`, `provider_availability`, `service_bookings`, `service_reviews`.
- **Education**: `course_categories`, `instructor_profiles`, `courses`, `course_modules`, `course_lessons`, `enrollments`, `lesson_progress`, `course_reviews`, `certificates`.
