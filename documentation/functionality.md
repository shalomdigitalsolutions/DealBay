# DealBay Platform Functionality Guide

## Core Flows
1. **Guest Browsing**: Visitors can browse the homepage, global search, and all six module directories without logging in. Protected actions redirect to `/login?next=...` and return after sign-in.
2. **Post Your Ad**: Logged-in users click **Post Your Ad** in the header to create Products, B2B Listings, Jobs, Matrimony Profiles, Local Services, or Courses.
3. **Admin Approval Workflow**:
   - Submissions enter `pending_review` in `listing_submissions`.
   - Moderators/Admins review in `/management/approvals` and either **Approve & Publish**, **Request Changes**, or **Reject** (with mandatory reason).
   - Editing key details on a published listing automatically returns it to `pending_review`.
   - Administrators are blocked from approving their own submissions.
4. **Shopping & Razorpay**: Cart -> Checkout -> Order creation (atomic stock deduction) -> Razorpay order creation -> Backend HMAC signature verification -> Seller order fulfillment -> Verified buyer reviews.
5. **B2B RFQ & Quotations**: Verified manufacturers/wholesalers publish listings with MOQ and price bands; buyers submit RFQs and receive supplier quotes.
6. **Jobs & Applications**: Verified employers post jobs; candidates upload resumes, apply, and track status (`applied` -> `under_review` -> `shortlisted` -> `interview` -> `selected`/`rejected`).
7. **Matrimony Privacy**: Contact numbers and restricted photos (`members_only` / `accepted_only`) are stripped from public API responses and unlocked only according to consent and mutual match status.
8. **Local Services**: Verified providers list services with INR rates; customers book date/time slots and providers accept/complete bookings.
9. **Digital Skills & Training**: Unenrolled users only see free preview lessons; enrollment unlocks full lessons & quizzes and generates completion certificates (`DBY-CERT-...`).
