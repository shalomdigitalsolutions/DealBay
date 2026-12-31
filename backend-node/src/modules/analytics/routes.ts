import { Router } from "express";
import { prisma } from "../../config/prisma";
import { PUBLIC_STATUSES } from "../../lib/adminRbac";
import { cache } from "../../lib/cache";
import { requireAdminOrModerator, requireAuth } from "../../middleware/auth";

export const analyticsRouter = Router();

analyticsRouter.get("/summary/", requireAuth, requireAdminOrModerator, async (_req, res, next) => {
  try {
    const cacheKey = "dealbay:analytics:summary";
    const cached = cache.get<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const [
      productsCount,
      ordersCount,
      adsCount,
      savedAdsCount,
      b2bListingsCount,
      b2bEnquiriesCount,
      jobsCount,
      jobAppsCount,
      matrimonyCount,
      matrimonyInterestsCount,
      servicesCount,
      bookingsCount,
      coursesCount,
      enrollmentsCount,
      payGroups,
    ] = await Promise.all([
      prisma.product.count({ where: { status: { in: PUBLIC_STATUSES } } }),
      prisma.order.count(),
      prisma.classifiedAd.count({ where: { status: "active" } }),
      prisma.savedClassifiedAd.count(),
      prisma.b2BListing.count({ where: { status: { in: PUBLIC_STATUSES } } }),
      prisma.b2BEnquiry.count(),
      prisma.job.count({ where: { status: { in: PUBLIC_STATUSES } } }),
      prisma.jobApplication.count(),
      prisma.matrimonyProfile.count({ where: { status: { in: PUBLIC_STATUSES } } }),
      prisma.matrimonyInterest.count(),
      prisma.service.count({ where: { status: { in: PUBLIC_STATUSES } } }),
      prisma.serviceBooking.count(),
      prisma.course.count({ where: { status: { in: PUBLIC_STATUSES } } }),
      prisma.enrollment.count(),
      prisma.payment.groupBy({
        by: ["module"],
        where: { status: "paid" },
        _count: { id: true },
        _sum: { amount: true },
      }),
    ]);

    const data = {
      modules: [
        { module: "shopping", label: "Shopping Marketplace", published_listings: productsCount, activity_count: ordersCount, activity_label: "Orders" },
        { module: "classifieds", label: "Classifieds Marketplace", published_listings: adsCount, activity_count: savedAdsCount, activity_label: "Saved Ads" },
        { module: "b2b", label: "B2B Marketplace", published_listings: b2bListingsCount, activity_count: b2bEnquiriesCount, activity_label: "Enquiries" },
        { module: "jobs", label: "Jobs & Recruitment", published_listings: jobsCount, activity_count: jobAppsCount, activity_label: "Applications" },
        { module: "matrimony", label: "Matrimony & Matchmaking", published_listings: matrimonyCount, activity_count: matrimonyInterestsCount, activity_label: "Interests" },
        { module: "services", label: "Local Services", published_listings: servicesCount, activity_count: bookingsCount, activity_label: "Bookings" },
        { module: "education", label: "Digital Skills & Training", published_listings: coursesCount, activity_count: enrollmentsCount, activity_label: "Enrollments" },
      ],
      payments_by_module: payGroups.map((g) => ({
        module: g.module,
        count: g._count.id,
        revenue: Number(g._sum.amount ?? 0),
      })),
    };

    cache.set(cacheKey, data, 60);
    res.json(data);
  } catch (err) {
    next(err);
  }
});
