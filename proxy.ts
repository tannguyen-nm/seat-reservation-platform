import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/src/infrastructure/auth/auth.config";

const { auth } = NextAuth(authConfig);

const PROTECTED = ["/seats", "/payment", "/confirmation", "/checkout"];

export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;
  const isProtected = PROTECTED.some((p) => pathname.startsWith(p));

  if (isProtected && !req.auth) {
    const url = req.nextUrl.clone();
    url.pathname = "/auth/login";
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }
});

export const proxyConfig = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
