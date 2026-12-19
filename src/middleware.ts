import { clerkMiddleware } from "@clerk/nextjs/server";

// Clerk still needs this middleware to run.
// Auth checks now live inside each protected page (see dashboard/page.tsx).
export default clerkMiddleware();

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};