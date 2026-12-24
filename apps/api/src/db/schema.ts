import { sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const localAccounts = sqliteTable('local_accounts', {
  username: text('username').primaryKey(),
  passwordSalt: text('password_salt').notNull(),
  passwordHash: text('password_hash').notNull(),
  createdAt: text('created_at').notNull()
});
