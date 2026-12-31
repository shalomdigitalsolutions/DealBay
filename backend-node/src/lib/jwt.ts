import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";

export interface JwtTokenPayload {
  user_id: number;
  jti: string;
  token_type: "access" | "refresh";
  exp?: number;
  iat?: number;
}

export function signAccessToken(userId: number): { token: string; jti: string; expiresAt: Date } {
  const jti = crypto.randomUUID().replace(/-/g, "");
  const expiresInSeconds = env.JWT_ACCESS_MINUTES * 60;
  const token = jwt.sign(
    { user_id: userId, jti, token_type: "access" },
    env.JWT_ACCESS_SECRET,
    { expiresIn: expiresInSeconds }
  );
  return { token, jti, expiresAt: new Date(Date.now() + expiresInSeconds * 1000) };
}

export function signRefreshToken(userId: number): { token: string; jti: string; expiresAt: Date } {
  const jti = crypto.randomUUID().replace(/-/g, "");
  const expiresInSeconds = env.JWT_REFRESH_DAYS * 86400;
  const token = jwt.sign(
    { user_id: userId, jti, token_type: "refresh" },
    env.JWT_REFRESH_SECRET,
    { expiresIn: expiresInSeconds }
  );
  return { token, jti, expiresAt: new Date(Date.now() + expiresInSeconds * 1000) };
}

export function verifyAccessToken(token: string): JwtTokenPayload {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtTokenPayload;
  if (payload.token_type !== "access") throw new Error("Invalid token type");
  return payload;
}

export function verifyRefreshToken(token: string): JwtTokenPayload {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtTokenPayload;
  if (payload.token_type !== "refresh") throw new Error("Invalid token type");
  return payload;
}
