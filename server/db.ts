import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import * as schema from "../shared/schema.js";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

// Configure postgres client for local PostgreSQL
const sql = postgres(process.env.DATABASE_URL, {
  // For development, disable SSL verification to avoid certificate issues
  ssl: false,
  max: 10,
});

// Create the database instance
export const db = drizzle(sql, { schema });

// Development user ID - matches the one used in AUTH_DISABLED mode
const DEV_USER_ID = "550e8400-e29b-41d4-a716-446655440000";

// Automatic database seeding for development
export async function seedDevelopmentData() {
  try {
    // Only seed when AUTH_DISABLED is true (development mode)
    if (process.env.AUTH_DISABLED !== "true") {
      return;
    }

    console.log("🌱 Checking development data...");

    // Check if development user exists
    const existingUser = await db.select()
      .from(schema.users)
      .where(eq(schema.users.id, DEV_USER_ID))
      .limit(1);

    if (existingUser.length === 0) {
      console.log("📝 Creating development user...");
      await db.insert(schema.users).values({
        id: DEV_USER_ID,
        email: "dev@example.com",
        name: "Development User",
        avatar: null
      });
      console.log("✅ Development user created");
    }

    // Check if any workspace exists
    const existingWorkspaces = await db.select()
      .from(schema.workspaces)
      .limit(1);

    if (existingWorkspaces.length === 0) {
      console.log("🏢 Creating default workspace...");
      await db.insert(schema.workspaces).values({
        name: "Meu Workspace",
        description: "Workspace padrão para desenvolvimento",
        ownerId: DEV_USER_ID
      });
      console.log("✅ Default workspace created");
    }

    console.log("🎉 Development data ready!");
  } catch (error) {
    console.error("❌ Error seeding development data:", error);
    // Don't crash the app, just log the error
  }
}

// Export schema for convenience
export { schema };