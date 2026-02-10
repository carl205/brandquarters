import { createAdminClient } from "@/lib/supabase/admin";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path");
  if (!path) {
    return new NextResponse("Missing path parameter", { status: 400 });
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase.storage
    .from("assets")
    .download(path);

  if (error || !data) {
    return new NextResponse("Font not found", { status: 404 });
  }

  let contentType = "application/octet-stream";
  if (path.endsWith(".woff2")) contentType = "font/woff2";
  else if (path.endsWith(".woff")) contentType = "font/woff";
  else if (path.endsWith(".ttf")) contentType = "font/ttf";
  else if (path.endsWith(".otf")) contentType = "font/otf";

  return new NextResponse(data, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
