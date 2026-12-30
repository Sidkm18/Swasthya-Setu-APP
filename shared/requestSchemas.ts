import { z } from "zod";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RANGE_RE = /^(0?[1-9]|1[0-2]):[0-5]\d\s?(AM|PM)\s*-\s*(0?[1-9]|1[0-2]):[0-5]\d\s?(AM|PM)$/i;
const LANGUAGE_RE = /^[a-z]{2}(?:-[A-Z]{2})?$/;
const PHONE_RE = /^(?:\+?[1-9]\d{9,14}|[6-9]\d{9})$/;
const BLOOD_GROUP_RE = /^(A|B|AB|O)[+-]$/i;

export class RequestValidationError extends Error {
  status: number;
  details: string[];

  constructor(message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "RequestValidationError";
    this.status = status;
    this.details = details;
  }
}

function isoDateString(fieldName: string) {
  return z
    .string()
    .trim()
    .regex(ISO_DATE_RE, `${fieldName} must be an ISO date in YYYY-MM-DD format`);
}

function boundedOptionalString(maxLength: number) {
  return z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform((value) => value || undefined);
}

function boundedRequiredString(fieldName: string, maxLength: number) {
  return z.string().trim().min(1, `${fieldName} is required`).max(maxLength, `${fieldName} is too long`);
}

function flattenIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length ? issue.path.join(".") : "body";
    return `${path}: ${issue.message}`;
  });
}

export async function parseJsonBody<T>(
  req: { on: (event: string, handler: (chunk?: Buffer | string) => void) => void },
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  options: { maxBytes?: number; emptyBodyValue?: unknown } = {},
): Promise<T> {
  const maxBytes = options.maxBytes ?? 32 * 1024;

  return new Promise<T>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    req.on("data", (chunk) => {
      if (settled || chunk == null) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buffer.length;
      if (totalBytes > maxBytes) {
        fail(new RequestValidationError(`Request body exceeds ${maxBytes} bytes`, 413));
        return;
      }
      chunks.push(buffer);
    });

    req.on("error", () => {
      fail(new RequestValidationError("Unable to read request body"));
    });

    req.on("end", () => {
      if (settled) return;

      let parsed: unknown = options.emptyBodyValue ?? {};
      if (chunks.length > 0) {
        try {
          parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          fail(new RequestValidationError("Malformed JSON body"));
          return;
        }
      }

      const result = schema.safeParse(parsed);
      if (!result.success) {
        fail(new RequestValidationError("Invalid request body", 400, flattenIssues(result.error)));
        return;
      }

      settled = true;
      resolve(result.data);
    });
  });
}

export function getIdempotencyKeyFromHeaders(
  headers: Record<string, string | string[] | undefined> | undefined,
): string | undefined {
  if (!headers) return undefined;
  const headerValue = headers["x-idempotency-key"] ?? headers["X-Idempotency-Key"];
  const value = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  if (!normalized) return undefined;
  if (normalized.length > 120) {
    throw new RequestValidationError("x-idempotency-key is too long");
  }
  return normalized;
}

export const profileUpdateSchema = z
  .object({
    name: boundedOptionalString(80),
    phone: z
      .string()
      .trim()
      .refine((value) => !value || PHONE_RE.test(value), "phone must be a valid phone number")
      .optional(),
    language: z.string().trim().regex(LANGUAGE_RE, "language must be a valid language code").optional(),
    notificationsEnabled: z.boolean().optional(),
  })
  .strict();

export const childCreateSchema = z
  .object({
    name: boundedRequiredString("name", 80),
    dob: isoDateString("dob"),
    gender: z.enum(["male", "female", "other"]),
    blood_group: z
      .string()
      .trim()
      .toUpperCase()
      .refine((value) => !value || BLOOD_GROUP_RE.test(value), "blood_group must be a valid blood group")
      .optional()
      .transform((value) => value || null),
  })
  .strict();

export const vaccineCompletionSchema = z
  .object({
    completedDate: isoDateString("completedDate").optional(),
    centerName: boundedOptionalString(120),
    notes: boundedOptionalString(500),
  })
  .strict();

export const bookingCreateSchema = z
  .object({
    childId: z.string().trim().regex(/^\d+$/, "childId must be a numeric identifier"),
    vaccineId: z.string().trim().min(1).max(40).optional(),
    vaccineName: boundedOptionalString(120),
    centerId: boundedRequiredString("centerId", 120),
    centerName: boundedOptionalString(120),
    centerAddress: boundedOptionalString(240),
    centerCity: boundedOptionalString(120),
    sessionSite: boundedOptionalString(160),
    date: isoDateString("date"),
    time: z.string().trim().regex(TIME_RANGE_RE, "time must match HH:MM AM - HH:MM PM"),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (!value.vaccineId && !value.vaccineName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "vaccineId or vaccineName is required",
        path: ["vaccineId"],
      });
    }
  });

export const bookingRescheduleSchema = z
  .object({
    newDate: isoDateString("newDate"),
    newTime: z.string().trim().regex(TIME_RANGE_RE, "newTime must match HH:MM AM - HH:MM PM"),
    newCenterId: z.string().trim().min(1).max(120).optional(),
    newCenterName: boundedOptionalString(120),
    newCenterAddress: boundedOptionalString(240),
    newCenterCity: boundedOptionalString(120),
    newSessionSite: boundedOptionalString(160),
    remarks: boundedOptionalString(500),
  })
  .strict();

export const assistantQuerySchema = z
  .object({
    message: boundedRequiredString("message", 1000),
    rawMessage: boundedOptionalString(2000),
    childId: z.string().trim().regex(/^\d+$/, "childId must be a numeric identifier").optional(),
    lat: z.number().finite().min(-90).max(90).optional(),
    lng: z.number().finite().min(-180).max(180).optional(),
    language: z.string().trim().regex(LANGUAGE_RE, "language must be a valid language code").optional(),
  })
  .strict();

export const integrityReadingSchema = z
  .object({
    temperature: z.number().finite().min(-50).max(80),
    humidity: z.number().finite().min(0).max(100),
    battery: z.number().finite().min(0).max(100),
    timestamp: z.string().trim().datetime().optional(),
    doorOpen: z.boolean().optional(),
    tamper: z.boolean().optional(),
    status: z.enum(["online", "offline"]).optional(),
    location: z
      .object({
        lat: z.number().finite().min(-90).max(90),
        lng: z.number().finite().min(-180).max(180),
      })
      .strict()
      .optional(),
  })
  .strict();

export const integrityVerifySchema = z
  .object({
    code: boundedOptionalString(160),
    qrCode: boundedOptionalString(160),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (!value.code && !value.qrCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "code or qrCode is required",
        path: ["code"],
      });
    }
  });

export const voiceSttSchema = z
  .object({
    audioBase64: z.string().trim().min(1).max(6_000_000),
    mimeType: z.string().trim().min(1).max(100).optional(),
    languageCode: z.string().trim().regex(LANGUAGE_RE, "languageCode must be a valid language code").optional(),
  })
  .strict();

export const voiceTtsPostSchema = z
  .object({
    text: boundedRequiredString("text", 2500),
    languageCode: z.string().trim().regex(LANGUAGE_RE, "languageCode must be a valid language code").optional(),
    rate: z.number().finite().min(0.5).max(2).optional(),
  })
  .strict();
