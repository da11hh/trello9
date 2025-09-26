import { pgTable, text, uuid, timestamp, boolean, integer, jsonb } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Users table
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").unique().notNull(),
  name: text("name").notNull(),
  avatar: text("avatar"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Workspaces table
export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  ownerId: uuid("owner_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Workspace members table
export const workspaceMembers = pgTable("workspace_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  role: text("role", { enum: ["owner", "admin", "member", "viewer"] }).default("member").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Pages table  
export const pages: any = pgTable("pages", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  icon: text("icon"),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  parentId: uuid("parent_id").references((): any => pages.id),
  createdById: uuid("created_by_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Blocks table
export const blocks: any = pgTable("blocks", {
  id: uuid("id").defaultRandom().primaryKey(),
  type: text("type").notNull(),
  content: jsonb("content"),
  pageId: uuid("page_id").references(() => pages.id).notNull(),
  parentId: uuid("parent_id").references((): any => blocks.id),
  position: integer("position").default(0).notNull(),
  createdById: uuid("created_by_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Boards table  
export const boards = pgTable("boards", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  createdById: uuid("created_by_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Board lists table
export const boardLists = pgTable("board_lists", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  boardId: uuid("board_id").references(() => boards.id).notNull(),
  position: integer("position").default(0).notNull(),
  color: text("color"),
  archivedAt: timestamp("archived_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Cards table
export const cards = pgTable("cards", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  listId: uuid("list_id").references(() => boardLists.id).notNull(),
  assigneeId: uuid("assignee_id").references(() => users.id),
  dueDate: timestamp("due_date"),
  startDate: timestamp("start_date"),
  position: integer("position").default(0).notNull(),
  labels: jsonb("labels"),
  coverColor: text("cover_color"),
  archivedAt: timestamp("archived_at"),
  createdById: uuid("created_by_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Labels table
export const labels = pgTable("labels", {
  id: uuid("id").defaultRandom().primaryKey(),
  boardId: uuid("board_id").references(() => boards.id).notNull(),
  name: text("name").notNull(),
  color: text("color").notNull(),
  position: integer("position").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Card labels table (many-to-many relationship)
export const cardLabels = pgTable("card_labels", {
  id: uuid("id").defaultRandom().primaryKey(),
  cardId: uuid("card_id").references(() => cards.id).notNull(),
  labelId: uuid("label_id").references(() => labels.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Card members table (many-to-many relationship)
export const cardMembers = pgTable("card_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  cardId: uuid("card_id").references(() => cards.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Checklists table
export const checklists = pgTable("checklists", {
  id: uuid("id").defaultRandom().primaryKey(),
  cardId: uuid("card_id").references(() => cards.id).notNull(),
  title: text("title").notNull(),
  position: integer("position").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Checklist items table
export const checklistItems = pgTable("checklist_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  checklistId: uuid("checklist_id").references(() => checklists.id).notNull(),
  title: text("title").notNull(),
  completed: boolean("completed").default(false).notNull(),
  position: integer("position").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Custom fields table
export const customFields = pgTable("custom_fields", {
  id: uuid("id").defaultRandom().primaryKey(),
  boardId: uuid("board_id").references(() => boards.id).notNull(),
  name: text("name").notNull(),
  type: text("type", { enum: ["text", "number", "date", "checkbox", "dropdown"] }).notNull(),
  options: jsonb("options"), // For dropdown options
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Card custom field values table
export const cardCustomFieldValues = pgTable("card_custom_field_values", {
  id: uuid("id").defaultRandom().primaryKey(),
  cardId: uuid("card_id").references(() => cards.id).notNull(),
  fieldId: uuid("field_id").references(() => customFields.id).notNull(),
  value: text("value"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Databases table
export const databases = pgTable("databases", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  schema: jsonb("schema"),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  createdById: uuid("created_by_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Database entries table
export const databaseEntries = pgTable("database_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  data: jsonb("data"),
  databaseId: uuid("database_id").references(() => databases.id).notNull(),
  createdById: uuid("created_by_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Comments table
export const comments: any = pgTable("comments", {
  id: uuid("id").defaultRandom().primaryKey(),
  content: text("content").notNull(),
  entityType: text("entity_type").notNull(), // 'page', 'card', 'block'
  entityId: uuid("entity_id").notNull(),
  parentId: uuid("parent_id").references((): any => comments.id),
  createdById: uuid("created_by_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Attachments table
export const attachments = pgTable("attachments", {
  id: uuid("id").defaultRandom().primaryKey(),
  filename: text("filename").notNull(),
  url: text("url").notNull(),
  size: integer("size"),
  mimeType: text("mime_type"),
  entityType: text("entity_type").notNull(),
  entityId: uuid("entity_id").notNull(),
  uploadedById: uuid("uploaded_by_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Activity table
export const activities = pgTable("activities", {
  id: uuid("id").defaultRandom().primaryKey(),
  type: text("type").notNull(),
  description: text("description").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: uuid("entity_id").notNull(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Relations
export const workspaceRelations = relations(workspaces, ({ one, many }) => ({
  owner: one(users, {
    fields: [workspaces.ownerId],
    references: [users.id],
  }),
  members: many(workspaceMembers),
  pages: many(pages),
  boards: many(boards),
  databases: many(databases),
  activities: many(activities),
}));

export const userRelations = relations(users, ({ many }) => ({
  ownedWorkspaces: many(workspaces),
  workspaceMembers: many(workspaceMembers),
  pages: many(pages),
  blocks: many(blocks),
  boards: many(boards),
  cards: many(cards),
  databases: many(databases),
  databaseEntries: many(databaseEntries),
  comments: many(comments),
  attachments: many(attachments),
  activities: many(activities),
  cardMembers: many(cardMembers),
}));

export const pageRelations = relations(pages, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [pages.workspaceId],
    references: [workspaces.id],
  }),
  parent: one(pages, {
    fields: [pages.parentId],
    references: [pages.id],
  }),
  children: many(pages),
  blocks: many(blocks),
  createdBy: one(users, {
    fields: [pages.createdById],
    references: [users.id],
  }),
}));

export const blockRelations = relations(blocks, ({ one, many }) => ({
  page: one(pages, {
    fields: [blocks.pageId],
    references: [pages.id],
  }),
  parent: one(blocks, {
    fields: [blocks.parentId],
    references: [blocks.id],
  }),
  children: many(blocks),
  createdBy: one(users, {
    fields: [blocks.createdById],
    references: [users.id],
  }),
}));

export const boardRelations = relations(boards, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [boards.workspaceId],
    references: [workspaces.id],
  }),
  createdBy: one(users, {
    fields: [boards.createdById],
    references: [users.id],
  }),
  lists: many(boardLists),
  labels: many(labels),
  customFields: many(customFields),
}));

export const boardListRelations = relations(boardLists, ({ one, many }) => ({
  board: one(boards, {
    fields: [boardLists.boardId],
    references: [boards.id],
  }),
  cards: many(cards),
}));

export const cardRelations = relations(cards, ({ one, many }) => ({
  list: one(boardLists, {
    fields: [cards.listId],
    references: [boardLists.id],
  }),
  assignee: one(users, {
    fields: [cards.assigneeId],
    references: [users.id],
  }),
  createdBy: one(users, {
    fields: [cards.createdById],
    references: [users.id],
  }),
  cardLabels: many(cardLabels),
  cardMembers: many(cardMembers),
  checklists: many(checklists),
  customFieldValues: many(cardCustomFieldValues),
}));

export const databaseRelations = relations(databases, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [databases.workspaceId],
    references: [workspaces.id],
  }),
  createdBy: one(users, {
    fields: [databases.createdById],
    references: [users.id],
  }),
  entries: many(databaseEntries),
}));

export const databaseEntryRelations = relations(databaseEntries, ({ one }) => ({
  database: one(databases, {
    fields: [databaseEntries.databaseId],
    references: [databases.id],
  }),
  createdBy: one(users, {
    fields: [databaseEntries.createdById],
    references: [users.id],
  }),
}));

export const commentRelations = relations(comments, ({ one, many }) => ({
  parent: one(comments, {
    fields: [comments.parentId],
    references: [comments.id],
  }),
  replies: many(comments),
  createdBy: one(users, {
    fields: [comments.createdById],
    references: [users.id],
  }),
}));

export const attachmentRelations = relations(attachments, ({ one }) => ({
  uploadedBy: one(users, {
    fields: [attachments.uploadedById],
    references: [users.id],
  }),
}));

export const activityRelations = relations(activities, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [activities.workspaceId],
    references: [workspaces.id],
  }),
  user: one(users, {
    fields: [activities.userId],
    references: [users.id],
  }),
}));

export const workspaceMemberRelations = relations(workspaceMembers, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceMembers.workspaceId],
    references: [workspaces.id],
  }),
  user: one(users, {
    fields: [workspaceMembers.userId],
    references: [users.id],
  }),
}));

// New table relations
export const labelRelations = relations(labels, ({ one, many }) => ({
  board: one(boards, {
    fields: [labels.boardId],
    references: [boards.id],
  }),
  cardLabels: many(cardLabels),
}));

export const cardLabelRelations = relations(cardLabels, ({ one }) => ({
  card: one(cards, {
    fields: [cardLabels.cardId],
    references: [cards.id],
  }),
  label: one(labels, {
    fields: [cardLabels.labelId],
    references: [labels.id],
  }),
}));

export const cardMemberRelations = relations(cardMembers, ({ one }) => ({
  card: one(cards, {
    fields: [cardMembers.cardId],
    references: [cards.id],
  }),
  user: one(users, {
    fields: [cardMembers.userId],
    references: [users.id],
  }),
}));

export const checklistRelations = relations(checklists, ({ one, many }) => ({
  card: one(cards, {
    fields: [checklists.cardId],
    references: [cards.id],
  }),
  items: many(checklistItems),
}));

export const checklistItemRelations = relations(checklistItems, ({ one }) => ({
  checklist: one(checklists, {
    fields: [checklistItems.checklistId],
    references: [checklists.id],
  }),
}));

export const customFieldRelations = relations(customFields, ({ one, many }) => ({
  board: one(boards, {
    fields: [customFields.boardId],
    references: [boards.id],
  }),
  cardValues: many(cardCustomFieldValues),
}));

export const cardCustomFieldValueRelations = relations(cardCustomFieldValues, ({ one }) => ({
  card: one(cards, {
    fields: [cardCustomFieldValues.cardId],
    references: [cards.id],
  }),
  field: one(customFields, {
    fields: [cardCustomFieldValues.fieldId],
    references: [customFields.id],
  }),
}));