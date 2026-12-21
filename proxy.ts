import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Ververst de sessie bij elk verzoek en stuurt niet-ingelogde bezoekers naar /login.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(items) {
          items.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getUser();
  const opLogin = request.nextUrl.pathname.startsWith("/login");
  // De online offerte voor de klant is bereikbaar met de geheime link, zonder inloggen.
  // De link uit een herstelmail komt langs /auth/herstel, nog zonder sessie.
  // De meldingen van Resend over bezorgde mail komen zonder inloggen binnen; de databasefunctie controleert de handtekening.
  const openbaar = request.nextUrl.pathname.startsWith("/o/") || request.nextUrl.pathname.startsWith("/auth/") || request.nextUrl.pathname === "/api/mail/webhook"
    // De service worker en het manifest worden opgehaald door de browser zelf, zonder sessie.
    || request.nextUrl.pathname === "/sw.js" || request.nextUrl.pathname === "/manifest.webmanifest";

  if (!data.user && !opLogin && !openbaar) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (data.user && opLogin) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
