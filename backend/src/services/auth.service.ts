import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { User, type UserDocument } from "../models/user.model.js";
import { AppError } from "../utils/app-error.js";

const SALT_ROUNDS = 10;
const JWT_ALGORITHM = "HS256";

// Compared against when the email is unknown, so both failures take the same time
// and the response time does not reveal which emails have an account.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", SALT_ROUNDS);

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export function signToken(userId: string, sessionVersion = 0): string {
  return jwt.sign({ sessionVersion }, env.JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    subject: userId,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

export function readToken(token: string): { userId: string; sessionVersion: number } | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
    if (typeof payload !== "object" || typeof payload.sub !== "string") return null;
    return { userId: payload.sub, sessionVersion: payload.sessionVersion ?? 0 };
  } catch {
    return null;
  }
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await User.findOne({ _id: userId, isActive: true }).select("+password");
  if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Incorrect current password");
  }
  const password = await hashPassword(newPassword);
  const result = await User.updateOne(
    { _id: userId, isActive: true, password: user.password },
    { $set: { password }, $inc: { sessionVersion: 1 } },
  );
  if (result.matchedCount === 0) {
    throw new AppError(401, "UNAUTHORIZED", "Log in to continue");
  }
}

// Same error for an unknown email and a wrong password, so emails cannot be guessed.
export async function login(email: string, password: string): Promise<UserDocument> {
  const user = await User.findOne({ email }).select("+password");
  const valid = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  if (!user || !valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }
  if (!user.isActive) {
    throw new AppError(403, "ACCOUNT_DISABLED", "This account is turned off");
  }
  return user;
}

const google = new OAuth2Client();

// Signs in with the ID token from the "Sign in with Google" button. Google has checked
// who the person is; we only let in an account the clinic already made for that email,
// so nobody gets a new account this way.
export async function loginWithGoogle(credential: string): Promise<UserDocument> {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(404, "NOT_FOUND", "Google sign-in is not set up");
  }
  let email: string | undefined;
  try {
    const ticket = await google.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (payload?.email_verified) email = payload.email?.toLowerCase();
  } catch {
    // A forged, expired or foreign token: same answer as no email below.
  }
  if (!email) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Google sign-in failed");
  }
  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError(403, "NO_ACCOUNT", "No account uses this Google email");
  }
  if (!user.isActive) {
    throw new AppError(403, "ACCOUNT_DISABLED", "This account is turned off");
  }
  return user;
}
