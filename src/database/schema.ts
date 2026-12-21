import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).unique(),
  phone: varchar('phone', { length: 32 }).unique(),
  passwordHash: text('password_hash').notNull(),
  roles: jsonb('roles').$type<string[]>().notNull().default([]),
  primaryLocation: varchar('primary_location', { length: 160 }),
  industry: varchar('industry', { length: 120 }),
  businessStage: varchar('business_stage', { length: 80 }),
  interests: jsonb('interests').$type<string[]>().notNull().default([]),
  isEmailVerified: boolean('is_email_verified').notNull().default(false),
  isPhoneVerified: boolean('is_phone_verified').notNull().default(false),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  otpCode: varchar('otp_code', { length: 12 }),
  otpExpiresAt: timestamp('otp_expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const personalProfiles = pgTable('personal_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  fullName: varchar('full_name', { length: 160 }).notNull(),
  avatarUrl: text('avatar_url'),
  headline: varchar('headline', { length: 220 }),
  skills: jsonb('skills').$type<string[]>().notNull().default([]),
  experienceYears: integer('experience_years').notNull().default(0),
  about: text('about'),
  networkingPreferences: jsonb('networking_preferences')
    .$type<string[]>()
    .notNull()
    .default([]),
  contactPreference: varchar('contact_preference', { length: 40 })
    .notNull()
    .default('connections_or_enquiry'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const companyProfiles = pgTable('company_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  companyName: varchar('company_name', { length: 200 }).notNull(),
  logoUrl: text('logo_url'),
  description: text('description'),
  industry: varchar('industry', { length: 120 }).notNull(),
  category: varchar('category', { length: 120 }),
  location: varchar('location', { length: 160 }).notNull(),
  website: varchar('website', { length: 255 }),
  gstin: varchar('gstin', { length: 30 }),
  companySize: varchar('company_size', { length: 60 }),
  experienceYears: integer('experience_years').notNull().default(0),
  manufacturingCapabilities: text('manufacturing_capabilities'),
  exportImportCapabilities: text('export_import_capabilities'),
  verificationStatus: varchar('verification_status', { length: 24 })
    .notNull()
    .default('unverified'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const connections = pgTable('connections', {
  id: uuid('id').defaultRandom().primaryKey(),
  requesterId: uuid('requester_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  recipientId: uuid('recipient_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const listings = pgTable('listings', {
  id: uuid('id').defaultRandom().primaryKey(),
  companyId: uuid('company_id')
    .notNull()
    .references(() => companyProfiles.id, { onDelete: 'cascade' }),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description').notNull(),
  category: varchar('category', { length: 120 }).notNull(),
  listingType: varchar('listing_type', { length: 24 }).notNull().default('product'),
  priceMin: integer('price_min'),
  priceMax: integer('price_max'),
  currency: varchar('currency', { length: 8 }).notNull().default('INR'),
  unit: varchar('unit', { length: 40 }).default('unit'),
  moq: varchar('moq', { length: 80 }),
  availableQuantity: varchar('available_quantity', { length: 80 }),
  supplyCapacity: varchar('supply_capacity', { length: 120 }),
  location: varchar('location', { length: 160 }).notNull(),
  deliveryAvailable: boolean('delivery_available').notNull().default(true),
  exportAvailable: boolean('export_available').notNull().default(false),
  specifications: jsonb('specifications')
    .$type<Record<string, string>>()
    .notNull()
    .default({}),
  images: jsonb('images').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const enquiries = pgTable('enquiries', {
  id: uuid('id').defaultRandom().primaryKey(),
  listingId: uuid('listing_id').references(() => listings.id, {
    onDelete: 'set null',
  }),
  companyId: uuid('company_id')
    .notNull()
    .references(() => companyProfiles.id, { onDelete: 'cascade' }),
  buyerId: uuid('buyer_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  sellerId: uuid('seller_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  subject: varchar('subject', { length: 200 }).notNull(),
  message: text('message').notNull(),
  requiredQuantity: varchar('required_quantity', { length: 80 }),
  deliveryLocation: varchar('delivery_location', { length: 160 }),
  status: varchar('status', { length: 24 }).notNull().default('pending'),
  sellerReply: text('seller_reply'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const conversations = pgTable('conversations', {
  id: uuid('id').defaultRandom().primaryKey(),
  participantOneId: uuid('participant_one_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  participantTwoId: uuid('participant_two_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  enquiryId: uuid('enquiry_id').references(() => enquiries.id, {
    onDelete: 'set null',
  }),
  lastMessageText: text('last_message_text'),
  lastMessageAt: timestamp('last_message_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const messages = pgTable('messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  conversationId: uuid('conversation_id')
    .notNull()
    .references(() => conversations.id, { onDelete: 'cascade' }),
  senderId: uuid('sender_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
  type: varchar('type', { length: 40 }).notNull(),
  title: varchar('title', { length: 180 }).notNull(),
  body: text('body').notNull(),
  referenceId: uuid('reference_id'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const deviceTokens = pgTable('device_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  platform: varchar('platform', { length: 24 }).notNull().default('android'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export type UserRecord = typeof users.$inferSelect;
export type PersonalProfileRecord = typeof personalProfiles.$inferSelect;
export type CompanyProfileRecord = typeof companyProfiles.$inferSelect;
export type ConnectionRecord = typeof connections.$inferSelect;
export type ListingRecord = typeof listings.$inferSelect;
export type EnquiryRecord = typeof enquiries.$inferSelect;
export type ConversationRecord = typeof conversations.$inferSelect;
export type MessageRecord = typeof messages.$inferSelect;
export type NotificationRecord = typeof notifications.$inferSelect;
export type DeviceTokenRecord = typeof deviceTokens.$inferSelect;
