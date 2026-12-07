import { relations } from 'drizzle-orm';
import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  neighborhood: text('neighborhood').notNull().default(''),
  role: text('role').notNull().default('community'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  userUid: text('user_uid'),
  reporterName: text('reporter_name').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  location: text('location').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('Reported'),
  priority: text('priority').notNull().default('Normal'),
  photoUrl: text('photo_url'),
  adminNotes: text('admin_notes'),
  confirmationsCount: integer('confirmations_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reportPhotos = pgTable('report_photos', {
  id: serial('id').primaryKey(),
  reportId: integer('report_id')
    .references(() => reports.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  mimeType: text('mime_type').notNull(),
  dataBase64: text('data_base64').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const statusHistory = pgTable('status_history', {
  id: serial('id').primaryKey(),
  reportId: integer('report_id')
    .references(() => reports.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull(),
  note: text('note'),
  changedByName: text('changed_by_name').notNull(),
  changedByUid: text('changed_by_uid'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reportConfirmations = pgTable(
  'report_confirmations',
  {
    id: serial('id').primaryKey(),
    reportId: integer('report_id')
      .references(() => reports.id, { onDelete: 'cascade' })
      .notNull(),
    userUid: text('user_uid').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('report_confirmations_report_user_idx').on(
      table.reportId,
      table.userUid
    ),
  ]
);

export const usersRelations = relations(users, ({ many }) => ({
  reports: many(reports),
}));

export const reportsRelations = relations(reports, ({ one, many }) => ({
  author: one(users, {
    fields: [reports.userId],
    references: [users.id],
  }),
  photo: one(reportPhotos, {
    fields: [reports.id],
    references: [reportPhotos.reportId],
  }),
  history: many(statusHistory),
  confirmations: many(reportConfirmations),
}));

export const reportPhotosRelations = relations(reportPhotos, ({ one }) => ({
  report: one(reports, {
    fields: [reportPhotos.reportId],
    references: [reports.id],
  }),
}));

export const statusHistoryRelations = relations(statusHistory, ({ one }) => ({
  report: one(reports, {
    fields: [statusHistory.reportId],
    references: [reports.id],
  }),
}));

export const reportConfirmationsRelations = relations(
  reportConfirmations,
  ({ one }) => ({
    report: one(reports, {
      fields: [reportConfirmations.reportId],
      references: [reports.id],
    }),
  })
);
