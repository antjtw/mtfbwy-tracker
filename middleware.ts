import { NextResponse, type NextRequest } from "next/server";

/** Hands the page's address on to the layout, which needs it to send someone who hasn't chosen a username back to do so */
export function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-path", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|fonts/|api/).*)"] };
