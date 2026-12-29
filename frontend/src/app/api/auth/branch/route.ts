import { NextResponse } from "next/server";
import { backendRequest, branchCookie, branchHeader, cookieOptions, forbiddenOrigin, getEmployeeToken, unavailable, validMutationOrigin } from "@/lib/auth-proxy";

export async function POST(request: Request) {
  if (!validMutationOrigin(request)) return forbiddenOrigin();
  try {
    const token = await getEmployeeToken();
    if (!token) return new NextResponse(null, { status: 401 });
    const { branchId } = await request.json();
    if (!Number.isSafeInteger(branchId) || branchId <= 0)
      return NextResponse.json({ title: "Choose a valid branch." }, { status: 400 });
    const response = await backendRequest("/api/auth/me", { headers: { [branchHeader]: String(branchId) } }, token);
    if (!response.ok || (await response.json()).branchId !== branchId)
      return NextResponse.json({ title: "This branch is unavailable." }, { status: 403 });
    const result = new NextResponse(null, { status: 204 });
    result.cookies.set(branchCookie, String(branchId), cookieOptions(request, 7200));
    return result;
  } catch {
    return unavailable();
  }
}
