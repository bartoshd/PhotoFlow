import { z } from "zod";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  getPasswordValidationError,
} from "@/lib/password-policy";
import { isValidIanaTimeZone, parseStudioDateInput } from "@/lib/timezone";

const strongPasswordSchema = z
  .string()
  .min(
    PASSWORD_MIN_LENGTH,
    `Пароль має містити щонайменше ${PASSWORD_MIN_LENGTH} символів`
  )
  .max(PASSWORD_MAX_LENGTH, `Пароль занадто довгий (макс. ${PASSWORD_MAX_LENGTH})`)
  .superRefine((pw, ctx) => {
    const err = getPasswordValidationError(pw);
    if (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: err,
      });
    }
  });

export const currencySchema = z.enum(["EUR", "UAH", "USD"]);
export const clientTypeSchema = z.enum(["INDIVIDUAL", "COMPANY"]);
export const leadStatusSchema = z.enum([
  "NEW",
  "PRICE_SENT",
  "SCHEDULING",
  "AWAITING_DEPOSIT",
  "BOOKED",
  "COMPLETED",
  "LOST",
]);
export const shootStatusSchema = z.enum([
  "PLANNED",
  "SHOT",
  "SELECTING",
  "EDITING",
  "DELIVERED",
  "CANCELLED",
]);

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

const optionalEmail = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || z.string().email().safeParse(v).success, {
    message: "Некоректний формат email",
  })
  .transform((v) => (v && v.length > 0 ? v : null));

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .refine(
    (v) => !v || v.startsWith("http://") || v.startsWith("https://"),
    { message: "URL повинен починатися з http:// або https://" }
  )
  .transform((v) => (v && v.length > 0 ? v : null));

const optionalDecimal = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || (!Number.isNaN(Number(v)) && Number(v) >= 0), {
    message: "Сума має бути невід'ємним числом",
  })
  .transform((v) => (v && v.length > 0 ? Number(v) : null));

const requiredDecimal = z
  .string()
  .trim()
  .default("0")
  .refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, {
    message: "Сума має бути невід'ємним числом",
  })
  .transform((v) => (v.length > 0 ? Number(v) : 0));

const optionalDate = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || parseStudioDateInput(v) !== null, {
    message: "Некоректна дата",
  })
  .transform((v) => (v && v.length > 0 ? parseStudioDateInput(v) : null));

export const clientInputSchema = z.object({
  type: clientTypeSchema.default("INDIVIDUAL"),
  name: z.string().trim().min(1, "Ім'я обов'язкове"),
  companyName: optionalString,
  billingAddress: optionalString,
  email: optionalEmail,
  phone: optionalString,
  whatsapp: optionalString,
  telegram: optionalString,
  instagram: optionalString,
  facebook: optionalString,
  avatarUrl: optionalUrl,
  language: optionalString,
  birthDate: optionalDate,
  followUpAt: optionalDate,
  followUpNote: optionalString,
  portfolioConsent: z.boolean().optional().default(false),
  tags: z
    .union([
      z.array(z.string().trim()),
      z.string().transform((v) =>
        v
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      ),
    ])
    .optional()
    .default([])
    .transform((arr) =>
      Array.from(new Set(arr.map((t) => t.trim()).filter(Boolean)))
    ),
  notes: optionalString,
});

export const leadInputSchema = z.object({
  title: z.string().trim().min(1, "Назва ліда обов'язкова"),
  clientId: optionalString,
  newClientName: optionalString,
  status: leadStatusSchema.default("NEW"),
  source: optionalString,
  estimatedPrice: optionalDecimal,
  currency: currencySchema.default("EUR"),
  desiredDate: optionalDate,
  nextActionAt: optionalDate,
  nextActionNote: optionalString,
  lostReason: optionalString,
  notes: optionalString,
});

export const clientActivityInputSchema = z.object({
  clientId: optionalString,
  leadId: optionalString,
  type: z
    .enum(["NOTE", "CALL", "MESSAGE", "STATUS_CHANGE", "IMPORT"])
    .default("NOTE"),
  content: z.string().trim().min(1, "Текст події обов’язковий"),
});

export const convertLeadToShootSchema = z.object({
  leadId: z.string().min(1),
  title: z.string().trim().min(1, "Назва зйомки обов'язкова"),
  clientId: optionalString,
  newClientName: optionalString,
  shootType: optionalString,
  startTime: z
    .string()
    .trim()
    .min(1, "Дата початку обов'язкова")
    .refine((v) => parseStudioDateInput(v) !== null, "Некоректна дата")
    .transform((v) => parseStudioDateInput(v)!),
  endTime: optionalDate,
  deliveryDeadline: optionalDate,
  deadlineDaysOffset: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : v),
    z.coerce.number().int().min(1).max(365).optional()
  ),
  locationName: optionalString,
  price: requiredDecimal,
  deposit: requiredDecimal,
  currency: currencySchema.default("EUR"),
});

export const shootInputSchema = z.object({
  title: z.string().trim().min(1, "Назва зйомки обов'язкова"),
  shootType: optionalString,
  status: shootStatusSchema.default("PLANNED"),
  clientId: z.string().trim().min(1, "Оберіть клієнта"),
  startTime: z
    .string()
    .trim()
    .min(1, "Дата початку обов'язкова")
    .refine((v) => parseStudioDateInput(v) !== null, "Некоректна дата")
    .transform((v) => parseStudioDateInput(v)!),
  endTime: optionalDate,
  deliveryDeadline: optionalDate,
  deadlineDaysOffset: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : v),
    z.coerce.number().int().min(1).max(365).optional()
  ),
  locationName: optionalString,
  locationAddress: optionalString,
  locationMapsUrl: optionalUrl,
  clientNotes: optionalString,
  crewNotes: optionalString,
  price: requiredDecimal,
  deposit: requiredDecimal,
  isDepositPaid: z.boolean().default(false),
  isFullyPaid: z.boolean().default(false),
  isTfp: z.boolean().default(false),
  currency: currencySchema.default("EUR"),
});

export const shootScheduleLocationSchema = z.object({
  startTime: z
    .string()
    .trim()
    .min(1, "Дата початку обов'язкова")
    .refine((v) => parseStudioDateInput(v) !== null, "Некоректна дата")
    .transform((v) => parseStudioDateInput(v)!),
  endTime: optionalDate,
  deliveryDeadline: optionalDate,
  deadlineDaysOffset: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : v),
    z.coerce.number().int().min(1).max(365).optional()
  ),
  locationName: optionalString,
  locationAddress: optionalString,
  locationMapsUrl: optionalUrl,
});

export const expenseInputSchema = z.object({
  shootId: optionalString,
  title: z.string().trim().min(1, "Назва витрати обов'язкова"),
  amount: z
    .string()
    .trim()
    .min(1, "Сума обов'язкова")
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
      message: "Сума має бути більше 0",
    })
    .transform((v) => Number(v)),
  currency: currencySchema.default("EUR"),
  isPaid: z.boolean().default(true),
  payerType: z.enum(["STUDIO", "CLIENT_COMPENSATED"]).default("STUDIO"),
  date: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? parseStudioDateInput(v) ?? new Date() : new Date())),
});

export const contractorInputSchema = z.object({
  name: z.string().trim().min(1, "Ім'я підрядника обов'язкове"),
  role: z.string().trim().min(1, "Роль / спеціалізація обов'язкова"),
  phone: optionalString,
  telegram: optionalString,
  instagram: optionalString,
  facebook: optionalString,
  avatarUrl: optionalUrl,
  notes: optionalString,
});

export const shootContractorInputSchema = z.object({
  shootId: z.string().trim().min(1),
  contractorId: z.string().trim().min(1, "Оберіть підрядника"),
  role: z.string().trim().min(1, "Вкажіть роль на зйомці"),
  callTime: optionalDate,
  fee: requiredDecimal,
  currency: currencySchema.default("EUR"),
  isPaid: z.boolean().default(false),
});

export const gearPresetInputSchema = z.object({
  name: z.string().trim().min(1, "Назва пресету обов'язкова"),
  itemsText: z
    .string()
    .trim()
    .min(1, "Додайте хоча б один пункт спорядження")
    .transform((v) =>
      v
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
    )
    .refine((arr) => arr.length > 0, {
      message: "Додайте хоча б один пункт спорядження",
    }),
});

export const shootGearItemInputSchema = z.object({
  shootId: z.string().trim().min(1),
  name: z.string().trim().min(1, "Назва спорядження обов'язкова"),
});

export const shootReferenceInputSchema = z.object({
  shootId: z.string().trim().min(1),
  imageUrl: z
    .string()
    .trim()
    .min(1, "Вкажіть посилання або завантажте зображення")
    .refine(
      (v) =>
        v.startsWith("http://") ||
        v.startsWith("https://") ||
        (v.startsWith("data:image/") && v.length <= 600_000),
      {
        message:
          "Дозволені лише посилання http(s):// або зображення до 400 КБ",
      }
    ),
  category: optionalString,
});

export const gearItemInputSchema = z.object({
  name: z.string().trim().min(1, "Назва техніки обов’язкова"),
  category: z.string().trim().min(1).default("Інше"),
  serialNumber: optionalString,
  purchasePrice: optionalDecimal,
  currency: currencySchema.default("EUR"),
  notes: optionalString,
});

export const studioSettingsSchema = z.object({
  businessName: z.string().trim().min(1, "Назва студії обов’язкова"),
  ownerName: optionalString,
  address: optionalString,
  taxId: optionalString,
  iban: optionalString,
  bic: optionalString,
  email: optionalEmail,
  phone: optionalString,
  invoiceLocale: z.enum(["de", "uk"]).default("de"),
  bankName: optionalString,
  mfo: optionalString,
  fopGroupNote: optionalString,
  fopGroup: z
    .enum(["NONE", "GROUP_1", "GROUP_2", "GROUP_3_5", "GROUP_3_3"])
    .default("NONE"),
  fopIncludeEsv: z.boolean().default(true),
  paymentUrl: optionalUrl,
  isKleinunternehmer: z.boolean().default(true),
  nextInvoiceNumber: z.coerce.number().int().min(1).default(1),
  webhookSecret: optionalString,
  digestEnabled: z.boolean().default(true),
  digestTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Час дайджесту має бути у форматі ГГ:ХХ")
    .default("08:00"),
  digestTimezone: z
    .string()
    .trim()
    .default("Europe/Berlin")
    .refine((v) => isValidIanaTimeZone(v), {
      message: "Некоректний IANA часовий пояс (напр. Europe/Kyiv або Europe/Berlin)",
    }),
  shootReminderEnabled: z.boolean().default(true),
  shootReminderHoursBefore: z.coerce.number().int().min(1).max(168).default(24),
  quietHoursEnabled: z.boolean().default(true),
  quietHoursStart: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Початок тихих годин у форматі ГГ:ХХ")
    .default("21:30"),
  quietHoursEnd: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Кінець тихих годин у форматі ГГ:ХХ")
    .default("08:00"),
  eveningReminderStart: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Час вечірнього анонсу у форматі ГГ:ХХ")
    .default("18:00"),
  deliveryReminderEnabled: z.boolean().default(true),
  deliveryReminderDaysBefore: z.coerce.number().int().min(0).max(30).default(2),
  crewReminderDaysBefore: z.coerce.number().int().min(1).max(30).default(3),
  birthdayReminderEnabled: z.boolean().default(true),
  birthdayReminderDaysBefore: z.coerce.number().int().min(0).max(14).default(1),
  logoUrl: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) =>
        !v ||
        v.startsWith("http://") ||
        v.startsWith("https://") ||
        (v.startsWith("data:image/") && v.length <= 450_000),
      { message: "Логотип має бути http(s):// або зображення до 300 КБ" }
    )
    .transform((v) => (v && v.length > 0 ? v : null)),
  brandColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Колір бренду має бути у форматі #RRGGBB")
    .default("#FF6600"),
  monthlyGoal: optionalDecimal,
  monthlyGoalCurrency: currencySchema.default("EUR"),
  telegramChatId: optionalString,
  telegramThreadId: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : v),
    z.coerce.number().int().positive().optional()
  ),
  publicCardEnabled: z.boolean().default(true),
  showPublicAvailability: z.boolean().default(false),
  publicLeadDaysBuffer: z.coerce.number().int().min(0).max(60).default(2),
  publicBioUk: optionalString,
  publicBioDe: optionalString,
  publicBioEn: optionalString,
  publicInstagram: optionalString,
  publicTelegram: optionalString,
  publicWhatsapp: optionalString,
  publicWebsite: optionalUrl,
  publicLinksJson: optionalString,
  impressumText: optionalString,
  privacyPolicyUrl: optionalUrl,
});

export const proofingTagSchema = z.enum([
  "RETOUCH",
  "PRINT",
  "PHOTOBOOK",
  "DELETE",
]);

export const proofingImageInputSchema = z.object({
  shootId: z.string().trim().min(1),
  filename: z.string().trim().min(1, "Назва файлу обов’язкова"),
  previewUrl: z
    .string()
    .trim()
    .min(1)
    .refine(
      (v) =>
        v.startsWith("http://") ||
        v.startsWith("https://") ||
        (v.startsWith("data:image/") && v.length <= 700_000),
      { message: "Некоректне прев’ю зображення" }
    ),
  downloadUrl: optionalUrl,
  storageKey: optionalString,
  sortOrder: z.coerce.number().int().default(0),
});

export const proofingFeedbackSchema = z.object({
  clientToken: z.string().uuid(),
  imageId: z.string().trim().min(1),
  isFavorite: z.boolean(),
  tags: z.array(proofingTagSchema).optional(),
  comment: optionalString,
});

export const gallerySettingsSchema = z.object({
  shootId: z.string().trim().min(1),
  allowGalleryDownload: z.boolean().default(true),
  allowDeleteTag: z.boolean().default(false),
  galleryDriveUrl: optionalUrl,
  galleryArchiveUrl: optionalUrl,
  galleryPassword: z
    .string()
    .trim()
    .max(64, "Пароль до галереї занадто довгий (макс. 64 символи)")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const modelReleaseInputSchema = z.object({
  shootId: z.string().trim().min(1),
  signerName: z.string().trim().min(1, "Вкажіть ПІБ підписанта"),
  signerDocument: optionalString,
  signatureDataUrl: z
    .string()
    .trim()
    .refine(
      (v) => v.startsWith("data:image/png;base64,") && v.length <= 500_000,
      { message: "Додайте підпис на полотні" }
    ),
});

export const webhookLeadSchema = z.object({
  title: z.string().trim().min(1, "title is required"),
  clientName: optionalString,
  email: optionalEmail,
  phone: optionalString,
  source: optionalString,
  estimatedPrice: optionalDecimal,
  currency: currencySchema.default("EUR"),
  desiredDate: optionalDate,
  notes: optionalString,
});

export const packageAddonSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
  price: z.coerce.number().min(0).default(0),
});

export const servicePackageInputSchema = z.object({
  name: z.string().trim().min(1, "Назва пакета обов’язкова"),
  nameDe: optionalString,
  nameEn: optionalString,
  shootType: optionalString,
  description: optionalString,
  descriptionDe: optionalString,
  descriptionEn: optionalString,
  durationHours: optionalDecimal,
  deliverables: optionalString,
  deliverablesDe: optionalString,
  deliverablesEn: optionalString,
  price: z.coerce.number().min(0, "Ціна не може бути від’ємною").default(0),
  currency: currencySchema.default("EUR"),
  depositPercent: z.coerce.number().int().min(0).max(100).default(30),
  addons: z.array(packageAddonSchema).default([]),
  isActive: z.boolean().default(true),
});

export const quoteItemSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1, "Назва позиції обов’язкова"),
  description: z.string().trim().optional(),
  price: z.coerce.number().min(0).default(0),
  isOptional: z.boolean().default(false),
  isSelected: z.boolean().default(true),
});

export const quoteInputSchema = z.object({
  title: z.string().trim().min(1, "Назва пропозиції обов’язкова"),
  clientId: optionalString,
  leadId: optionalString,
  clientName: z.string().trim().min(1, "Ім’я клієнта обов’язкове"),
  currency: currencySchema.default("EUR"),
  depositPercent: z.coerce.number().int().min(0).max(100).default(30),
  validUntil: optionalDate,
  notes: optionalString,
  items: z.array(quoteItemSchema).min(1, "Додайте хоча б одну позицію"),
});

export const quoteClientResponseSchema = z.object({
  action: z.enum(["ACCEPT", "DECLINE"]),
  selectedItemIds: z.array(z.string()).default([]),
  clientComment: optionalString,
});

export const publicBriefSchema = z.object({
  studioSlug: optionalString,
  certificateId: optionalString,
  language: z.enum(["uk", "de", "en"]).default("uk"),
  clientName: z.string().trim().min(1, "Name is required"),
  email: optionalEmail,
  phone: optionalString,
  instagram: optionalString,
  facebook: optionalString,
  telegram: optionalString,
  shootType: optionalString,
  desiredDate: optionalDate,
  preferredSlot: optionalString,
  location: optionalString,
  budget: optionalString,
  moodNotes: optionalString,
  referencesText: optionalString,
});

export const albumTagSchema = z.enum(["COVER", "SPREAD", "RETOUCH", "PRINT"]);

export const albumProjectInputSchema = z.object({
  title: z.string().trim().min(1, "Назва проєкту / класу обов’язкова"),
  schoolName: optionalString,
  className: optionalString,
  shootId: optionalString,
  clientId: optionalString,
  maxPortraitsPerChild: z.coerce.number().int().min(1).max(30).default(4),
  maxCommonLikes: z.coerce.number().int().min(1).max(100).default(15),
  allowDownload: z.boolean().default(true),
  commonDriveUrl: optionalUrl,
  deadline: optionalDate,
  notes: optionalString,
});

export const albumStudentInputSchema = z.object({
  projectId: z.string().trim().min(1),
  name: z.string().trim().min(1, "Ім’я дитини обов’язкове"),
  bookCaption: optionalString,
  parentName: optionalString,
  parentContact: optionalString,
});

export const albumPhotoInputSchema = z.object({
  projectId: z.string().trim().min(1),
  studentId: optionalString,
  kind: z.enum(["INDIVIDUAL", "COMMON"]).default("COMMON"),
  filename: z.string().trim().min(1, "Назва файлу обов’язкова"),
  previewUrl: z
    .string()
    .trim()
    .min(1)
    .refine(
      (v) =>
        v.startsWith("http://") ||
        v.startsWith("https://") ||
        (v.startsWith("data:image/") && v.length <= 700_000),
      { message: "Некоректне прев’ю зображення" }
    ),
  downloadUrl: optionalUrl,
  storageKey: optionalString,
  sortOrder: z.coerce.number().int().default(0),
});

export const albumChoiceInputSchema = z.object({
  studentToken: z.string().uuid(),
  photoId: z.string().trim().min(1),
  isLiked: z.boolean().optional(),
  tags: z.array(albumTagSchema).optional(),
  comment: optionalString,
});

export const albumStudentConfirmSchema = z.object({
  studentToken: z.string().uuid(),
  bookCaption: z.string().trim().min(1, "Перевірте або вкажіть ПІБ дитини для книги"),
  parentName: optionalString,
  parentContact: optionalString,
  parentComment: optionalString,
});

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

export const registerStudioSchema = z
  .object({
    studioName: z.string().trim().min(2, "Назва студії занадто коротка (мін. 2 символи)").max(80),
    ownerName: z.string().trim().min(2, "Вкажіть ім’я власника").max(80),
    email: z.string().trim().email("Введіть коректний Email"),
    phone: optionalString,
    telegramHandle: optionalString,
    digestTimezone: z
      .string()
      .trim()
      .default("Europe/Berlin")
      .refine((v) => isValidIanaTimeZone(v), {
        message: "Некоректний часовий пояс IANA (напр. Europe/Kyiv)",
      }),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Підтвердіть пароль"),
    note: optionalString,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Паролі не співпадають",
    path: ["confirmPassword"],
  });

export const shootExtraInputSchema = z.object({
  shootId: z.string().trim().min(1),
  title: z.string().trim().min(1, "Опис доплати обов’язковий").max(160),
  amount: requiredDecimal,
  isPaid: z.boolean().default(false),
});

export const giftCertificateInputSchema = z.object({
  buyerName: z.string().trim().min(1, "Вкажіть ім’я замовника"),
  recipientName: z.string().trim().min(1, "Вкажіть ім’я отримувача"),
  serviceLabel: z.string().trim().min(1, "Вкажіть послугу або формат зйомки"),
  amount: requiredDecimal,
  currency: currencySchema.default("EUR"),
  language: z.enum(["uk", "de", "en"]).default("uk"),
  issuedAt: optionalDate,
  expiresAt: optionalDate,
  noExpiry: z.boolean().optional().default(false),
  isPaid: z.boolean().default(true),
  notes: optionalString,
});

export const giftCertificateDatesUpdateSchema = z.object({
  id: z.string().trim().min(1),
  issuedAt: z
    .string()
    .trim()
    .min(1, "Дата покупки обов’язкова")
    .refine((v) => parseStudioDateInput(v) !== null, "Некоректна дата")
    .transform((v) => parseStudioDateInput(v)!),
  expiresAt: optionalDate,
});

export const savedLocationInputSchema = z.object({
  name: z.string().trim().min(1, "Вкажіть назву локації").max(120),
  address: optionalString,
  mapsUrl: optionalUrl,
  notes: optionalString,
});

export const superAdminUpdateStudioSchema = z.object({

  studioId: z.string().trim().min(1),
  status: z.enum(["PENDING", "APPROVED", "SUSPENDED"]),
  plan: z.string().trim().min(1).max(32).default("TRIAL"),
  expiresAt: optionalDate,
  notes: optionalString,
});

export const superAdminCreateStudioSchema = z.object({
  studioName: z.string().trim().min(2, "Назва студії обов’язкова").max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug може містити лише латиницю, цифри та дефіс")
    .min(2)
    .max(48),
  ownerName: z.string().trim().min(2, "Вкажіть ім’я власника").max(80),
  email: z.string().trim().email("Некоректний Email"),
  password: strongPasswordSchema,
  phone: optionalString,
  digestTimezone: z
    .string()
    .trim()
    .default("Europe/Berlin")
    .refine((v) => isValidIanaTimeZone(v), {
      message: "Некоректний часовий пояс",
    }),
  plan: z.string().trim().min(1).max(32).default("TRIAL"),
  expiresAt: optionalDate,
  notes: optionalString,
});
