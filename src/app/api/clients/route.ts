import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";
import type { Database } from "@/types/database";

type ClientRow = Database["public"]["Tables"]["clients"]["Row"];

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: clients, error } = await supabase
      .from("clients")
      .select("*, assets(count)")
      .order("created_at", { ascending: false })
      .returns<(ClientRow & { assets: { count: number }[] })[]>();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const formatted = (clients || []).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      primaryColor: c.primary_color,
      assetCount: c.assets?.[0]?.count || 0,
    }));

    return NextResponse.json({ clients: formatted });
  } catch (error) {
    console.error("Get clients error:", error);
    return NextResponse.json(
      { error: "Failed to get clients" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, primaryColor } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Client name is required" },
        { status: 400 }
      );
    }

    const slug = slugify(name);

    const { data: client, error } = await supabase
      .from("clients")
      .insert({
        name,
        slug,
        primary_color: primaryColor || "#3B82F6",
        created_by_id: user.id,
      })
      .select()
      .returns<ClientRow[]>()
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "A client with this slug already exists" },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ client }, { status: 201 });
  } catch (error) {
    console.error("Create client error:", error);
    return NextResponse.json(
      { error: "Failed to create client" },
      { status: 500 }
    );
  }
}
