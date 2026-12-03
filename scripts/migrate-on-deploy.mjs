// Runs before `next build`. On Vercel production deploys it applies db/schema.sql to the live
// database, so new columns and tables exist before the new code goes live. If that fails, the
// build fails and Vercel keeps the previous version running.
// Everywhere else (your computer, preview deploys) it does nothing, so only the live site's
// own deploy ever changes the live database.
if (process.env.VERCEL_ENV !== "production") {
  console.log("Database setup skipped (not a Vercel production deploy).");
} else if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing in Vercel's Production environment variables.");
  process.exit(1);
} else {
  await import("./setup-db.mjs");
}
