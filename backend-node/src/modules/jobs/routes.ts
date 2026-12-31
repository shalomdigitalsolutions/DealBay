import crypto from "node:crypto";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { PUBLIC_STATUSES, upsertSubmission } from "../../lib/adminRbac";
import { notifyUser } from "../../lib/notify";
import { slugify } from "../../lib/serializers";
import { type AuthenticatedRequest, isAdminOrModerator, optionalAuth, requireAuth } from "../../middleware/auth";
import { HttpError } from "../../middleware/errorHandler";

const shortHex = () => crypto.randomBytes(3).toString("hex");
const APP_STATUSES = ["applied", "under_review", "shortlisted", "interview_scheduled", "offered", "rejected", "withdrawn"];

function serializeJob(j: any) {
  return {
    id: Number(j.id),
    employer: Number(j.employer_id),
    company_name: j.employer?.company_name ?? "",
    company_logo: j.employer?.logo_url ?? "",
    company_verified: Boolean(j.employer?.is_verified),
    category: Number(j.category_id),
    category_name: j.category?.name ?? "",
    title: j.title,
    slug: j.slug,
    description: j.description,
    skills_required: j.skills_required,
    employment_type: j.employment_type,
    work_mode: j.work_mode,
    experience_min_years: j.experience_min_years,
    experience_max_years: j.experience_max_years,
    salary_min_inr: j.salary_min_inr,
    salary_max_inr: j.salary_max_inr,
    city: j.city,
    state: j.state,
    openings: j.openings,
    is_active: j.is_active,
    status: j.status,
    rejection_reason: j.rejection_reason,
    created_at: j.created_at,
  };
}

export const jobsRouter = Router();

jobsRouter.get("/categories/", async (_req, res, next) => {
  try {
    res.json(await prisma.jobCategory.findMany({ where: { is_active: true }, orderBy: { name: "asc" } }));
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/seeker-profile/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const p = await prisma.jobSeekerProfile.upsert({
      where: { user_id: req.user!.id },
      update: {},
      create: {
        user_id: req.user!.id,
        headline: "",
        qualifications: "",
        skills: "",
        experience_years: 0,
        preferred_locations: "",
        city: "",
        state: "",
      },
    });
    res.json(p);
  } catch (err) {
    next(err);
  }
});

jobsRouter.patch("/seeker-profile/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const existing = await prisma.jobSeekerProfile.upsert({
      where: { user_id: req.user!.id },
      update: {},
      create: {
        user_id: req.user!.id,
        headline: "",
        qualifications: "",
        skills: "",
        experience_years: 0,
        preferred_locations: "",
        city: "",
        state: "",
      },
    });
    const updated = await prisma.jobSeekerProfile.update({
      where: { id: existing.id },
      data: {
        ...(b.headline !== undefined ? { headline: String(b.headline) } : {}),
        ...(b.qualifications !== undefined ? { qualifications: String(b.qualifications) } : {}),
        ...(b.skills !== undefined ? { skills: String(b.skills) } : {}),
        ...(b.experience_years !== undefined ? { experience_years: Number(b.experience_years) } : {}),
        ...(b.preferred_locations !== undefined ? { preferred_locations: String(b.preferred_locations) } : {}),
        ...(b.city !== undefined || b.current_city !== undefined ? { city: String(b.city || b.current_city || "") } : {}),
        ...(b.state !== undefined ? { state: String(b.state) } : {}),
      },
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/resumes/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const seeker = await prisma.jobSeekerProfile.upsert({
      where: { user_id: req.user!.id },
      update: {},
      create: { user_id: req.user!.id, headline: "", qualifications: "", skills: "", experience_years: 0, preferred_locations: "", city: "", state: "" },
    });
    res.json(await prisma.resume.findMany({ where: { job_seeker_id: seeker.id }, orderBy: { created_at: "desc" } }));
  } catch (err) {
    next(err);
  }
});

jobsRouter.post("/resumes/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const seeker = await prisma.jobSeekerProfile.upsert({
      where: { user_id: req.user!.id },
      update: {},
      create: { user_id: req.user!.id, headline: "", qualifications: "", skills: "", experience_years: 0, preferred_locations: "", city: "", state: "" },
    });
    const isDefault = b.is_default !== false;
    if (isDefault) {
      await prisma.resume.updateMany({ where: { job_seeker_id: seeker.id, is_default: true }, data: { is_default: false } });
    }
    const r = await prisma.resume.create({
      data: {
        job_seeker_id: seeker.id,
        title: String(b.title || "Resume"),
        file_url: String(b.file_url || ""),
        is_default: isDefault,
      },
    });
    res.status(201).json(r);
  } catch (err) {
    next(err);
  }
});

// Employers
jobsRouter.get("/employers/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const where: any = mine && req.user ? { user_id: req.user.id } : admin ? {} : { status: { in: PUBLIC_STATUSES } };
    const rows = await prisma.employerProfile.findMany({ where, orderBy: { created_at: "desc" } });
    res.json({ count: rows.length, results: rows });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post("/employers/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const name = String(b.company_name || "").trim();
    const existing = await prisma.employerProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!existing && !name) throw new HttpError(400, "company_name is required.");

    let emp;
    if (existing) {
      emp = await prisma.employerProfile.update({
        where: { id: existing.id },
        data: {
          ...(b.company_name !== undefined ? { company_name: name } : {}),
          ...(b.industry !== undefined ? { industry: String(b.industry) } : {}),
          ...(b.description !== undefined ? { description: String(b.description) } : {}),
          ...(b.city !== undefined ? { city: String(b.city) } : {}),
          ...(b.state !== undefined ? { state: String(b.state) } : {}),
          ...(b.website !== undefined || b.website_url !== undefined ? { website_url: String(b.website_url || b.website || "") } : {}),
          status: "pending_review",
          is_verified: false,
        },
      });
    } else {
      emp = await prisma.employerProfile.create({
        data: {
          user_id: req.user!.id,
          company_name: name,
          slug: `${slugify(name).slice(0, 160)}-${shortHex()}`,
          industry: String(b.industry || "General"),
          description: String(b.description || ""),
          logo_url: String(b.logo_url || ""),
          company_size: String(b.company_size || ""),
          website_url: String(b.website_url || b.website || ""),
          document_url: String(b.document_url || ""),
          city: String(b.city || ""),
          state: String(b.state || ""),
          status: "pending_review",
          is_verified: false,
          rejection_reason: "",
        },
      });
      const role = await prisma.role.upsert({
        where: { code: "employer" },
        update: {},
        create: { code: "employer", name: "Employer", description: "", requires_verification: true },
      });
      await prisma.userRole.upsert({
        where: { user_id_role_id: { user_id: req.user!.id, role_id: role.id } },
        update: {},
        create: { user_id: req.user!.id, role_id: role.id, status: "pending", notes: "" },
      });
    }
    await upsertSubmission({ userId: req.user!.id, module: "jobs", targetType: "employer_profile", targetId: emp.id, titleSnapshot: `Employer: ${emp.company_name}`, status: "pending_review" });
    res.status(201).json(emp);
  } catch (err) {
    next(err);
  }
});

// Listings
jobsRouter.get("/listings/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const mine = req.query.mine === "1";
    const admin = req.user ? await isAdminOrModerator(req.user) : false;
    const where: any = {};
    if (mine && req.user) where.employer = { user_id: req.user.id };
    else if (!admin) {
      where.status = { in: PUBLIC_STATUSES };
      where.is_active = true;
    }
    if (req.query.category) where.category = { slug: String(req.query.category) };
    if (req.query.city) where.city = { contains: String(req.query.city) };
    if (req.query.employment_type) where.employment_type = String(req.query.employment_type);
    if (req.query.min_salary) where.salary_max_inr = { gte: Number(req.query.min_salary) };
    if (req.query.experience) where.experience_min_years = { lte: Number(req.query.experience) };
    if (req.query.search) {
      const q = String(req.query.search).trim();
      where.OR = [{ title: { contains: q } }, { skills_required: { contains: q } }, { employer: { company_name: { contains: q } } }];
    }
    const rows = await prisma.job.findMany({ where, include: { employer: true, category: true }, orderBy: { created_at: "desc" } });
    res.json({ count: rows.length, results: rows.map(serializeJob) });
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/listings/:id/", optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const key = String(req.params.id);
    const j = await prisma.job.findFirst({ where: /^\d+$/.test(key) ? { id: BigInt(key) } : { slug: key }, include: { employer: true, category: true } });
    if (!j) throw new HttpError(404, "Job not found.");
    res.json(serializeJob(j));
  } catch (err) {
    next(err);
  }
});

jobsRouter.post("/listings/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const emp = await prisma.employerProfile.findFirst({ where: { user_id: req.user!.id } });
    if (!emp) throw new HttpError(400, "Please register your Employer Profile before posting jobs.");
    if (!PUBLIC_STATUSES.includes(emp.status)) throw new HttpError(400, "Your Employer Profile is pending admin verification.");
    const b = req.body || {};
    const title = String(b.title || "").trim();
    if (!title || !b.category) throw new HttpError(400, "title and category are required.");
    const statusVal = b.submit_for_approval !== false ? "pending_review" : "draft";
    const job = await prisma.job.create({
      data: {
        employer_id: emp.id,
        category_id: BigInt(String(b.category)),
        title,
        slug: `${slugify(title).slice(0, 180)}-${shortHex()}`,
        description: String(b.description || ""),
        skills_required: String(b.skills_required || ""),
        qualifications: String(b.qualifications || ""),
        employment_type: String(b.employment_type || "full_time"),
        is_remote: Boolean(b.is_remote || b.work_mode === "remote"),
        experience_min_years: Number(b.experience_min_years || 0),
        experience_max_years: Number(b.experience_max_years || 5),
        salary_min_inr: Number(b.salary_min_inr || 0),
        salary_max_inr: Number(b.salary_max_inr || 0),
        city: String(b.city || emp.city),
        state: String(b.state || emp.state),
        openings: Number(b.openings || 1),
        is_active: true,
        status: statusVal,
        rejection_reason: "",
      },
      include: { employer: true, category: true },
    });
    await upsertSubmission({ userId: req.user!.id, module: "jobs", targetType: "job", targetId: job.id, titleSnapshot: job.title, status: statusVal });
    res.status(201).json(serializeJob(job));
  } catch (err) {
    next(err);
  }
});

// Applications
jobsRouter.get("/applications/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const role = String(req.query.role || "applicant");
    const where: any = role === "employer"
      ? { job: { employer: { user_id: req.user!.id } }, ...(req.query.job_id ? { job_id: BigInt(String(req.query.job_id)) } : {}) }
      : { applicant_id: req.user!.id };
    const rows = await prisma.jobApplication.findMany({
      where,
      include: { job: { include: { employer: true } }, applicant: { select: { full_name: true, email: true } }, resume: true },
      orderBy: { created_at: "desc" },
    });
    res.json({
      count: rows.length,
      results: rows.map((a) => ({
        id: Number(a.id),
        job: Number(a.job_id),
        job_title: a.job.title,
        company_name: a.job.employer.company_name,
        applicant: Number(a.applicant_id),
        applicant_name: a.applicant.full_name,
        applicant_email: a.applicant.email,
        resume_url: a.resume_url_snapshot || a.resume?.file_url || "",
        cover_letter: a.cover_letter,
        status: a.status,
        interview_date: a.interview_date,
        interview_notes: a.interview_notes,
        employer_notes: a.employer_notes,
        created_at: a.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post("/applications/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const b = req.body || {};
    const job = await prisma.job.findFirst({ where: { id: BigInt(String(b.job)), status: { in: PUBLIC_STATUSES }, is_active: true }, include: { employer: true } });
    if (!job) throw new HttpError(404, "Job not found or inactive.");
    if (job.employer.user_id === req.user!.id) throw new HttpError(400, "You cannot apply to your own job posting.");
    const dup = await prisma.jobApplication.findFirst({ where: { job_id: job.id, applicant_id: req.user!.id } });
    if (dup) throw new HttpError(400, "You have already applied for this job.");

    let resumeUrl = String(b.resume_url_snapshot || "");
    let resumeId: bigint | null = null;
    if (b.resume) {
      const r = await prisma.resume.findFirst({ where: { id: BigInt(String(b.resume)), job_seeker: { user_id: req.user!.id } } });
      if (!r) throw new HttpError(404, "Resume not found.");
      resumeId = r.id;
      if (!resumeUrl) resumeUrl = r.file_url;
    }
    const app = await prisma.jobApplication.create({
      data: {
        job_id: job.id,
        applicant_id: req.user!.id,
        resume_id: resumeId,
        resume_url_snapshot: resumeUrl,
        cover_letter: String(b.cover_letter || ""),
        status: "applied",
        interview_notes: "",
        employer_notes: "",
      },
    });
    await notifyUser(job.employer.user_id, {
      category: "jobs",
      title: `New Application: ${job.title}`,
      message: `${req.user!.full_name} applied for ${job.title}.`,
      link: "/dashboard/applications",
    }).catch(() => {});
    res.status(201).json(app);
  } catch (err) {
    next(err);
  }
});

jobsRouter.post("/applications/:pk/status/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const pk = BigInt(String(req.params.pk));
    const app = await prisma.jobApplication.findFirst({ where: { id: pk, job: { employer: { user_id: req.user!.id } } }, include: { job: true } });
    if (!app) throw new HttpError(404, "Application not found.");
    const newStatus = String(req.body?.status || "");
    if (!APP_STATUSES.includes(newStatus)) throw new HttpError(400, `Invalid application status. Choose from: ${APP_STATUSES.join(", ")}`);
    const updated = await prisma.jobApplication.update({
      where: { id: pk },
      data: {
        status: newStatus,
        ...(req.body?.interview_date ? { interview_date: new Date(req.body.interview_date) } : {}),
        ...(req.body?.interview_notes !== undefined ? { interview_notes: String(req.body.interview_notes) } : {}),
        ...(req.body?.employer_notes !== undefined ? { employer_notes: String(req.body.employer_notes) } : {}),
      },
    });
    await notifyUser(app.applicant_id, {
      category: "jobs",
      title: `Application Update: ${app.job.title}`,
      message: `Your application status is now ${newStatus.replace(/_/g, " ")}.`,
      link: "/dashboard/applications",
    }).catch(() => {});
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Saved Jobs
jobsRouter.get("/saved/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const saved = await prisma.savedJob.findMany({ where: { user_id: req.user!.id }, include: { job: { include: { employer: true, category: true } } } });
    res.json({ results: saved.map((s) => ({ id: Number(s.id), job: serializeJob(s.job), created_at: s.created_at })) });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post("/saved/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const jobId = BigInt(String(req.body?.job_id));
    const job = await prisma.job.findFirst({ where: { id: jobId, status: { in: PUBLIC_STATUSES } } });
    if (!job) throw new HttpError(404, "Job not found.");
    const item = await prisma.savedJob.upsert({
      where: { user_id_job_id: { user_id: req.user!.id, job_id: job.id } },
      update: {},
      create: { user_id: req.user!.id, job_id: job.id },
    });
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
});

jobsRouter.delete("/saved/:jobId/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await prisma.savedJob.deleteMany({ where: { user_id: req.user!.id, job_id: BigInt(String(req.params.jobId)) } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
