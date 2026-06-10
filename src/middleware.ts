import createIntlMiddleware from "next-intl/middleware";
import { type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";

const intl = createIntlMiddleware(routing);

export async function middleware(request: NextRequest) {
  return intl(request);
}

export const config = {
  matcher: [
    "/((?!api|_next|admin|wh|auth|login|offline|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|webm|woff2?|js|webmanifest|txt)$).*)",
  ],
};
