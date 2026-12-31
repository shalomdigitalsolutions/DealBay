import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";

export class HttpError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json(
      err.details ? { detail: err.message, errors: err.details } : { detail: err.message }
    );
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ detail: "Validation failed.", errors: err.flatten().fieldErrors });
    return;
  }
  if (err instanceof multer.MulterError) {
    res.status(400).json({ detail: err.code === "LIMIT_FILE_SIZE" ? "File exceeds maximum allowed size." : err.message });
    return;
  }
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ detail: "Invalid JSON payload." });
    return;
  }
  console.error("[UNHANDLED ERROR]", err);
  res.status(500).json({ detail: "Internal server error." });
}
