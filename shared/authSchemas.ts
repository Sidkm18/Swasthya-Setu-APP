import { z } from "zod";

export const demoUserInputSchema = z.object({ name: z.string().trim().min(2).max(80), phone: z.string().trim().regex(/^[6-9]\d{9}$/), otp: z.string().regex(/^\d{6}$/) });
export const demoOtpRequestSchema = demoUserInputSchema.omit({ otp: true });
export const demoOtpVerifySchema = z.object({ challengeId: z.string().min(16).max(128), otp: z.string().regex(/^\d{6}$/) });
