import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { SESSION_HINT_COOKIE } from "@/lib/auth/config";
import { getAccessToken, getUserInfo } from "@/lib/auth/server";

export async function GET() {
  const token = await getAccessToken();
  if (!token) {
    const jar = await cookies();
    if (jar.has(SESSION_HINT_COOKIE)) jar.delete(SESSION_HINT_COOKIE);
    return NextResponse.json({ user: null });
  }
  const info = await getUserInfo(token);
  return NextResponse.json({
    user: info ? { id: info.sub, email: info.email, name: info.name, picture: info.picture } : null,
  });
}
