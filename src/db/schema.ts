import {relations} from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull().default(''),
  referralCode: text('referral_code').notNull(),
  preferencesJson: text('preferences_json').notNull().default('{}'),
  passStateJson: text('pass_state_json').notNull().default('{}'),
  appliedCouponCode: text('applied_coupon_code'),
  autoRedeemCoins: boolean('auto_redeem_coins').notNull().default(false),
  referralCount: integer('referral_count').notNull().default(0),
  joinedAt: timestamp('joined_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const trips = pgTable('trips', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  status: text('status').notNull(),
  vehicleId: text('vehicle_id').notNull(),
  loadConfirmed: text('load_confirmed').notNull().default('pending'), // 'pending' | 'yes' | 'no'
  loadConfirmedAt: timestamp('load_confirmed_at'),
  distanceKm: doublePrecision('distance_km').notNull(),
  durationMin: doublePrecision('duration_min').notNull(),
  totalFare: integer('total_fare').notNull(),
  paymentMethod: text('payment_method').notNull(),
  payloadJson: text('payload_json').notNull(),
  driverLat: doublePrecision('driver_lat'),
  driverLng: doublePrecision('driver_lng'),
  driverHeading: doublePrecision('driver_heading'),
  driverSpeedKmh: doublePrecision('driver_speed_kmh'),
  locationUpdatedAt: timestamp('location_updated_at'),
  trackingShareToken: text('tracking_share_token').unique(),
  driverShareToken: text('driver_share_token').unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const walletTransactions = pgTable('wallet_transactions', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  title: text('title').notNull(),
  amount: integer('amount').notNull(),
  method: text('method').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coinTransactions = pgTable('coin_transactions', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  label: text('label').notNull(),
  coins: integer('coins').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull(),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const claims = pgTable('claims', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  tripId: text('trip_id').notNull(),
  issueType: text('issue_type').notNull(),
  amountClaimed: integer('amount_claimed').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('under_review'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const emergencyContacts = pgTable('emergency_contacts', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  relation: text('relation').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const supportTickets = pgTable('support_tickets', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({many}) => ({
  trips: many(trips),
  walletTransactions: many(walletTransactions),
  coinTransactions: many(coinTransactions),
  notifications: many(notifications),
  claims: many(claims),
  emergencyContacts: many(emergencyContacts),
  supportTickets: many(supportTickets),
}));

export const tripsRelations = relations(trips, ({one}) => ({
  user: one(users, {fields: [trips.userId], references: [users.id]}),
}));

export const walletTransactionsRelations = relations(
  walletTransactions,
  ({one}) => ({
    user: one(users, {
      fields: [walletTransactions.userId],
      references: [users.id],
    }),
  })
);

export const coinTransactionsRelations = relations(
  coinTransactions,
  ({one}) => ({
    user: one(users, {
      fields: [coinTransactions.userId],
      references: [users.id],
    }),
  })
);

export const notificationsRelations = relations(notifications, ({one}) => ({
  user: one(users, {fields: [notifications.userId], references: [users.id]}),
}));

export const claimsRelations = relations(claims, ({one}) => ({
  user: one(users, {fields: [claims.userId], references: [users.id]}),
}));

export const emergencyContactsRelations = relations(
  emergencyContacts,
  ({one}) => ({
    user: one(users, {
      fields: [emergencyContacts.userId],
      references: [users.id],
    }),
  })
);

export const supportTicketsRelations = relations(supportTickets, ({one}) => ({
  user: one(users, {fields: [supportTickets.userId], references: [users.id]}),
}));
