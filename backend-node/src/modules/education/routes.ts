import crypto from "node:crypto";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { PUBLIC_STATUSES, upsertSubmission } from "../../lib/adminRbac";
import { notifyUser } from "../../lib/notify";
import { slugify } from "../../lib/serializers";
import { type AuthenticatedRequest, isAdminOrModerator, optionalAuth, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

const shortHex = () => crypto.randomBytes(3).toString("hex");

function serializeCourse(c: any, hasAccess = false) {
  return {
    id: Number(c.id),
    instructor: Number(c.instructor_id),
    instructor_name: c.instructor?.display_name ?? "",
    category: Number(c.category_id),
    category_name: c.category?.name ?? "",
    title: c.title,
    slug: c.slug,
    subtitle: c.subtitle,
    description: c.description,
    thumbnail_url: c.thumbnail_url,
    level: c.level,
    language: c.language,
    price: String(c.price),
    duration_hours: c.duration_hours,
    has_certificate: c.has_certificate,
    enrollment_count: c.enrollment_count,
    rating_avg: Number(c.rating_avg),
    review_count: c.review_count,
    status: c.status,
    modules: (c.modules || []).map((m: any) => ({
      id: Number(m.id),
      title: m.title,
      sort_order: m.sort_order,
      lessons: (m.lessons || []).map((l: any) => ({
        id: Number(l.id),
        title: l.title,
        duration_minutes: l.duration_minutes,
        is_free_preview: l.is_free_preview,
        sort_order: l.sort_order,
        content: hasAccess || l.is_free_preview ? l.content : "",
        video_url: hasAccess || l.is_free_preview ? l.video_url : "",
        quiz_question: hasAccess || l.is_free_preview ? l.quiz_question : "",
        quiz_options: hasAccess || l.is_free_preview ? l.quiz_options : [],
      })),
    })),
    created_at: c.created_at,
  };
}

export const educationRouter = Router();

educationRouter.get("/categories/", async (_req, res, next) => {
  try {
    res.json(await prisma.courseCategory.findMany({ where: { is_active: true }, orderBy: { name: "asc" } }));
  } catch (err) {
    next(err);
  }
});

// Instructors
educationRouter.get("/instructors/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const where: any = mine && req.user ? { user_id: req.user.id } : admin ? {} : { status: { in: PUBLIC_STATUSES } };
    const rows = await prisma.instructorProfile.findMany({ where, orderBy: { created_at: "desc" } });
    res.json({ count: rows.length, results: rows });
  } catch (err) {
    next(err);
  }
});

educationRouter.post("/instructors/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const name = String(b.display_name || "").trim();
    const existing = await prisma.instructorProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!existing && !name) throw new HttpError(400, "display_name is required.");
    let inst;
    if (existing) {
      inst = await prisma.instructorProfile.update({
        where: { id: existing.id },
        data: {
          ...(b.display_name !== undefined ? { display_name: name } : {}),
          ...(b.headline !== undefined ? { headline: String(b.headline) } : {}),
          ...(b.bio !== undefined ? { bio: String(b.bio) } : {}),
          status: "pending_review",
          is_verified: false,
        },
      });
    } else {
      inst = await prisma.instructorProfile.create({
        data: {
          user_id: req.user!.id,
          display_name: name,
          slug: `${slugify(name).slice(0, 150)}-${shortHex()}`,
          headline: String(b.headline || ""),
          bio: String(b.bio || ""),
          expertise: String(b.expertise || ""),
          document_url: String(b.document_url || ""),
          city: String(b.city || ""),
          avatar_url: String(b.avatar_url || ""),
          is_verified: false,
          status: "pending_review",
          rejection_reason: "",
        },
      });
    }
    await upsertSubmission({ userId: req.user!.id, module: "education", targetType: "instructor_profile", targetId: inst.id, titleSnapshot: `Instructor: ${inst.display_name}`, status: "pending_review" });
    res.status(201).json(inst);
  } catch (err) {
    next(err);
  }
});

// Courses
educationRouter.get("/courses/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const where: any = mine && req.user ? { instructor: { user_id: req.user.id } } : admin ? {} : { status: { in: PUBLIC_STATUSES } };
    if (req.query.category) where.category = { slug: String(req.query.category) };
    if (req.query.level) where.level = String(req.query.level);
    if (req.query.max_price) where.price = { lte: Number(req.query.max_price) };
    if (req.query.search) {
      const q = String(req.query.search).trim();
      where.OR = [{ title: { contains: q } }, { subtitle: { contains: q } }, { description: { contains: q } }];
    }
    const rows = await prisma.course.findMany({
      where,
      include: { instructor: true, category: true, modules: { include: { lessons: { orderBy: { sort_order: "asc" } } }, orderBy: { sort_order: "asc" } } },
      orderBy: { created_at: "desc" },
    });
    res.json({ count: rows.length, results: rows.map((c) => serializeCourse(c, false)) });
  } catch (err) {
    next(err);
  }
});

educationRouter.get("/courses/:id/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const key = String(req.params.id);
    const c = await prisma.course.findFirst({
      where: /^\d+$/.test(key) ? { id: BigInt(key) } : { slug: key },
      include: { instructor: true, category: true, modules: { include: { lessons: { orderBy: { sort_order: "asc" } } }, orderBy: { sort_order: "asc" } } },
    });
    if (!c) throw new HttpError(404, "Course not found.");
    let hasAccess = false;
    if (req.user) {
      if (c.instructor.user_id === req.user.id || (await isAdminOrModerator(req.user))) hasAccess = true;
      else {
        const enr = await prisma.enrollment.findFirst({ where: { student_id: req.user.id, course_id: c.id }, select: { id: true } });
        hasAccess = Boolean(enr);
      }
    }
    res.json(serializeCourse(c, hasAccess));
  } catch (err) {
    next(err);
  }
});

educationRouter.post("/courses/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const inst = await prisma.instructorProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!inst) throw new HttpError(400, "Please complete your Instructor profile before creating a course.");
    if (!PUBLIC_STATUSES.includes(inst.status)) throw new HttpError(400, "Your Instructor profile is pending admin verification.");
    const b = req.body || {};
    const title = String(b.title || "").trim();
    if (!title || !b.category) throw new HttpError(400, "title and category are required.");
    const statusVal = b.submit_for_approval !== false ? "pending_review" : "draft";

    const course = await prisma.course.create({
      data: {
        instructor_id: inst.id,
        category_id: BigInt(String(b.category)),
        title,
        slug: `${slugify(title).slice(0, 180)}-${shortHex()}`,
        subtitle: String(b.subtitle || ""),
        description: String(b.description || ""),
        thumbnail_url: String(b.thumbnail_url || ""),
        level: String(b.level || "beginner"),
        language: String(b.language || "English"),
        price: Number(b.price || 0),
        duration_hours: Number(b.duration_hours || 1),
        has_certificate: b.has_certificate !== false,
        enrollment_count: 0,
        rating_avg: 0,
        review_count: 0,
        status: statusVal,
        rejection_reason: "",
      },
      include: { instructor: true, category: true, modules: { include: { lessons: true } } },
    });
    if (Array.isArray(b.initial_modules)) {
      for (let i = 0; i < b.initial_modules.length; i++) {
        const m = b.initial_modules[i];
        const cm = await prisma.courseModule.create({ data: { course_id: course.id, title: String(m.title || `Module ${i + 1}`), sort_order: i } });
        if (Array.isArray(m.lessons)) {
          for (let j = 0; j < m.lessons.length; j++) {
            const l = m.lessons[j];
            await prisma.courseLesson.create({
              data: {
                module_id: cm.id,
                title: String(l.title || `Lesson ${j + 1}`),
                content: String(l.content || ""),
                video_url: String(l.video_url || ""),
                resource_url: String(l.resource_url || ""),
                duration_minutes: Number(l.duration_minutes || 15),
                is_free_preview: Boolean(l.is_free_preview),
                sort_order: j,
                quiz_question: "",
                quiz_options: [] as never,
                quiz_correct_index: 0,
              },
            });
          }
        }
      }
    }
    await upsertSubmission({ userId: req.user!.id, module: "education", targetType: "course", targetId: course.id, titleSnapshot: course.title, status: statusVal });
    const fresh = await prisma.course.findUnique({ where: { id: course.id }, include: { instructor: true, category: true, modules: { include: { lessons: true } } } });
    res.status(201).json(serializeCourse(fresh, true));
  } catch (err) {
    next(err);
  }
});

educationRouter.post("/courses/:courseId/modules/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const courseId = BigInt(String(req.params.courseId));
    const c = await prisma.course.findFirst({ where: { id: courseId, instructor: { user_id: req.user!.id } } });
    if (!c) throw new HttpError(404, "Course not found.");
    const mod = await prisma.courseModule.create({
      data: { course_id: c.id, title: String(req.body?.title || "New Module"), sort_order: Number(req.body?.sort_order || 0) },
    });
    res.status(201).json(mod);
  } catch (err) {
    next(err);
  }
});

educationRouter.post("/modules/:moduleId/lessons/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const modId = BigInt(String(req.params.moduleId));
    const m = await prisma.courseModule.findFirst({ where: { id: modId, course: { instructor: { user_id: req.user!.id } } } });
    if (!m) throw new HttpError(404, "Course module not found.");
    const b = req.body || {};
    const lesson = await prisma.courseLesson.create({
      data: {
        module_id: m.id,
        title: String(b.title || "New Lesson"),
        content: String(b.content || ""),
        video_url: String(b.video_url || ""),
        resource_url: String(b.resource_url || ""),
        duration_minutes: Number(b.duration_minutes || 15),
        is_free_preview: Boolean(b.is_free_preview),
        sort_order: Number(b.sort_order || 0),
        quiz_question: String(b.quiz_question || ""),
        quiz_options: (Array.isArray(b.quiz_options) ? b.quiz_options : []) as never,
        quiz_correct_index: Number(b.quiz_correct_index || 0),
      },
    });
    res.status(201).json(lesson);
  } catch (err) {
    next(err);
  }
});

// Enrollments
educationRouter.get("/enrollments/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const rows = await prisma.enrollment.findMany({
      where: { student_id: req.user!.id },
      include: { course: { include: { instructor: true } }, certificate: true, lesson_progress: true },
      orderBy: { created_at: "desc" },
    });
    res.json({ count: rows.length, results: rows });
  } catch (err) {
    next(err);
  }
});

educationRouter.post("/enrollments/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const courseId = BigInt(String(req.body?.course));
    const course = await prisma.course.findFirst({ where: { id: courseId, status: { in: PUBLIC_STATUSES } } });
    if (!course) throw new HttpError(404, "Course not found.");
    const existing = await prisma.enrollment.findFirst({ where: { student_id: req.user!.id, course_id: course.id } });
    if (existing) {
      res.json(existing);
      return;
    }
    if (Number(course.price) > 0 && !req.body?.payment_verified) {
      res.status(402).json({
        requires_payment: true,
        course_id: Number(course.id),
        amount: String(course.price),
        message: "Complete Razorpay payment to unlock this course.",
      });
      return;
    }
    const enr = await prisma.enrollment.create({
      data: { student_id: req.user!.id, course_id: course.id, payment_status: "paid", amount_paid: course.price, progress_percent: 0 },
    });
    await prisma.course.update({ where: { id: course.id }, data: { enrollment_count: { increment: 1 } } });
    await notifyUser(req.user!.id, {
      category: "education",
      title: `Enrolled: ${course.title}`,
      message: `You are now enrolled in ${course.title}. Start learning anytime!`,
      link: "/dashboard/courses",
    }).catch(() => {});
    res.status(201).json(enr);
  } catch (err) {
    next(err);
  }
});

// Lesson complete + Quiz + Certificate generation
educationRouter.post("/lessons/:lessonId/complete/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const lessonId = BigInt(String(req.params.lessonId));
    const lesson = await prisma.courseLesson.findUnique({ where: { id: lessonId }, include: { module: { include: { course: true } } } });
    if (!lesson) throw new HttpError(404, "Lesson not found.");
    const course = lesson.module.course;
    const enr = await prisma.enrollment.findFirst({ where: { student_id: req.user!.id, course_id: course.id }, include: { certificate: true } });
    if (!enr) throw new HttpError(404, "Enrollment not found for this course.");

    const quizOpts = Array.isArray(lesson.quiz_options) ? lesson.quiz_options : [];
    if (lesson.quiz_question && quizOpts.length > 0 && req.body?.quiz_answer_index !== undefined) {
      if (Number(req.body.quiz_answer_index) !== lesson.quiz_correct_index) {
        throw new HttpError(400, "Incorrect quiz answer. Please try again.");
      }
    }

    await prisma.lessonProgress.upsert({
      where: { enrollment_id_lesson_id: { enrollment_id: enr.id, lesson_id: lesson.id } },
      update: { is_completed: true, quiz_passed: true, completed_at: new Date() },
      create: { enrollment_id: enr.id, lesson_id: lesson.id, is_completed: true, quiz_passed: true, completed_at: new Date() },
    });

    const [totalLessons, completedLessons] = await Promise.all([
      prisma.courseLesson.count({ where: { module: { course_id: course.id } } }),
      prisma.lessonProgress.count({ where: { enrollment_id: enr.id, is_completed: true } }),
    ]);
    const pct = Math.min(100, Math.floor((completedLessons / Math.max(1, totalLessons)) * 100));
    const completedAt = pct >= 100 && !enr.completed_at ? new Date() : enr.completed_at;
    await prisma.enrollment.update({ where: { id: enr.id }, data: { progress_percent: pct, completed_at: completedAt } });
    if (pct >= 100 && course.has_certificate && !enr.certificate) {
      await prisma.certificate.create({
        data: { enrollment_id: enr.id, certificate_code: `DBY-CERT-${crypto.randomBytes(4).toString("hex").toUpperCase()}` },
      });
    }
    const fresh = await prisma.enrollment.findUnique({ where: { id: enr.id }, include: { certificate: true, lesson_progress: true } });
    res.json(fresh);
  } catch (err) {
    next(err);
  }
});

// Reviews
educationRouter.get("/courses/:courseId/reviews/", async (req, res, next) => {
  try {
    const rows = await prisma.courseReview.findMany({
      where: { course_id: BigInt(String(req.params.courseId)) },
      include: { user: { select: { full_name: true } } },
      orderBy: { created_at: "desc" },
    });
    res.json({ count: rows.length, results: rows.map((r) => ({ ...r, id: Number(r.id), user_name: r.user.full_name })) });
  } catch (err) {
    next(err);
  }
});

educationRouter.post("/courses/:courseId/reviews/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const courseId = BigInt(String(req.params.courseId));
    const enr = await prisma.enrollment.findFirst({ where: { student_id: req.user!.id, course_id: courseId } });
    if (!enr) throw new HttpError(403, "Only enrolled students can review this course.");
    const review = await prisma.courseReview.create({
      data: {
        course_id: courseId,
        user_id: req.user!.id,
        rating: Math.min(5, Math.max(1, Number(req.body?.rating || 5))),
        comment: String(req.body?.comment || ""),
      },
    });
    const agg = await prisma.courseReview.aggregate({ where: { course_id: courseId }, _avg: { rating: true }, _count: { id: true } });
    await prisma.course.update({ where: { id: courseId }, data: { rating_avg: Number((agg._avg.rating ?? 0).toFixed(2)), review_count: agg._count.id } });
    res.status(201).json(review);
  } catch (err) {
    next(err);
  }
});
