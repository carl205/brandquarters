import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

type ClientRow = Database["public"]["Tables"]["clients"]["Row"];
type BlockRow = Database["public"]["Tables"]["blocks"]["Row"];
type BlockItemRow = Database["public"]["Tables"]["block_items"]["Row"];

interface LogoBgData {
  bg_type: "color" | "image" | "video";
  bg_color: string;
  bg_storage_path: string | null;
  logo_color: string | null;
}

function parseLogoBgs(content: string | null): LogoBgData[] {
  const defaults: LogoBgData = { bg_type: "color", bg_color: "#f5f5f5", bg_storage_path: null, logo_color: null };
  if (!content) return [defaults];
  try {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed.backgrounds) && parsed.backgrounds.length > 0) {
      return parsed.backgrounds.map((b: Partial<LogoBgData>) => ({ ...defaults, ...b }));
    }
    return [{ ...defaults, ...parsed }];
  } catch {
    return [defaults];
  }
}

interface TreatmentData {
  bg_type: "color" | "image" | "video";
  bg_color: string;
  bg_storage_path: string | null;
  bg_filename: string | null;
  bg_mime_type: string | null;
  logo_color: string;
}

/** Returns true if the hex color is "light" (text should be black). */
function isLightColor(hex: string): boolean {
  const c = hex.replace("#", "");
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  // Relative luminance (sRGB)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5;
}

function parseTreatment(content: string | null): TreatmentData {
  const defaults: TreatmentData = {
    bg_type: "color",
    bg_color: "#ffffff",
    bg_storage_path: null,
    bg_filename: null,
    bg_mime_type: null,
    logo_color: "#000000",
  };
  if (!content) return defaults;
  try {
    return { ...defaults, ...JSON.parse(content) };
  } catch {
    return defaults;
  }
}

interface GuidelinesPageProps {
  params: Promise<{ clientSlug: string }>;
}

export default async function GuidelinesPage({ params }: GuidelinesPageProps) {
  const { clientSlug } = await params;
  const supabase = createAdminClient();

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("slug", clientSlug)
    .single<ClientRow>();

  if (!client) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">
            Guidelines Not Found
          </h1>
          <p className="text-gray-500 mt-2">
            This brand guidelines page does not exist.
          </p>
        </div>
      </div>
    );
  }

  const primaryColor = client.primary_color || "#3B82F6";
  const secondaryColor = client.secondary_color || "#1E293B";
  const titleFont = client.title_font || "Inter";
  const bodyFont = client.body_font || "Inter";

  // Build same-origin font URLs via API proxy (avoids CORS issues with Supabase signed URLs)
  const titleFontUrl = client.title_font_url
    ? `/api/fonts?path=${encodeURIComponent(client.title_font_url)}`
    : null;
  const bodyFontUrl = client.body_font_url
    ? `/api/fonts?path=${encodeURIComponent(client.body_font_url)}`
    : null;

  const { data: blocksData } = await supabase
    .from("blocks")
    .select("*")
    .eq("client_id", client.id)
    .order("position", { ascending: true })
    .returns<BlockRow[]>();

  const blocks = blocksData || [];

  let items: BlockItemRow[] = [];
  if (blocks.length > 0) {
    const blockIds = blocks.map((b) => b.id);
    const { data: itemsData } = await supabase
      .from("block_items")
      .select("*")
      .in("block_id", blockIds)
      .order("position", { ascending: true })
      .returns<BlockItemRow[]>();
    items = itemsData || [];
  }

  // Generate signed URLs for all media items
  const mediaItems = items.filter(
    (i) => i.item_type === "media" && i.storage_path
  );
  const signedUrls: Record<string, string> = {};
  for (const item of mediaItems) {
    const { data } = await supabase.storage
      .from("assets")
      .createSignedUrl(item.storage_path!, 3600);
    if (data?.signedUrl) signedUrls[item.id] = data.signedUrl;
  }

  // Generate signed URLs for treatment backgrounds
  const treatmentItems = items.filter((i) => i.item_type === "treatment");
  const treatmentBgUrls: Record<string, string> = {};
  for (const item of treatmentItems) {
    const t = parseTreatment(item.content);
    if (t.bg_storage_path) {
      const { data } = await supabase.storage
        .from("assets")
        .createSignedUrl(t.bg_storage_path, 3600);
      if (data?.signedUrl) treatmentBgUrls[item.id] = data.signedUrl;
    }
  }

  // Generate signed URLs for logo item backgrounds (multiple per item)
  const logoBgUrls: Record<string, string> = {};
  const logoBlocks = blocks.filter((b) => b.block_type === "logo");
  for (const lb of logoBlocks) {
    const logoMediaItems = items.filter(
      (i) => i.block_id === lb.id && i.item_type === "media" && i.content
    );
    for (const lm of logoMediaItems) {
      const bgs = parseLogoBgs(lm.content);
      for (let i = 0; i < bgs.length; i++) {
        if (bgs[i].bg_storage_path) {
          const { data } = await supabase.storage
            .from("assets")
            .createSignedUrl(bgs[i].bg_storage_path!, 3600);
          if (data?.signedUrl) logoBgUrls[`${lm.id}-${i}`] = data.signedUrl;
        }
      }
    }
  }

  // Find logo URL from first logo block
  const logoBlock = blocks.find((b) => b.block_type === "logo");
  let logoSignedUrl: string | null = null;
  if (logoBlock) {
    const logoItem = items.find(
      (i) =>
        i.block_id === logoBlock.id &&
        i.item_type === "media" &&
        i.storage_path
    );
    if (logoItem) {
      const { data } = await supabase.storage
        .from("assets")
        .createSignedUrl(logoItem.storage_path!, 3600);
      if (data?.signedUrl) logoSignedUrl = data.signedUrl;
    }
  }

  // Build nav items from blocks that have titles
  const navItems = blocks
    .filter((b) => b.title)
    .map((b) => ({ id: b.id, title: b.title! }));

  const colors = { primary: primaryColor, secondary: secondaryColor, titleFont, bodyFont };
  const light = isLightColor(primaryColor);
  const textBase = light ? "rgba(0,0,0,0.85)" : "rgba(255,255,255,1)";
  const textMuted = light ? "rgba(0,0,0,0.5)" : "rgba(255,255,255,0.7)";
  const textSubtle = light ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.4)";
  const hoverBg = light ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.1)";
  const borderColor = light ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.1)";

  // Build Google Fonts <link> URL for preset fonts (always include Inter as fallback)
  const googleFonts = new Set<string>();
  googleFonts.add("Inter"); // always load Inter as baseline
  if (!titleFontUrl) googleFonts.add(titleFont);
  if (!bodyFontUrl) googleFonts.add(bodyFont);
  const googleFontsHref = `https://fonts.googleapis.com/css2?${[...googleFonts].map((f) => `family=${f.replace(/ /g, "+")}:wght@300;400;500;600;700`).join("&")}&display=swap`;

  // Build @font-face for custom uploaded fonts
  function fontFormat(path: string): string {
    if (path.endsWith(".woff2")) return 'format("woff2")';
    if (path.endsWith(".woff")) return 'format("woff")';
    if (path.endsWith(".ttf")) return 'format("truetype")';
    if (path.endsWith(".otf")) return 'format("opentype")';
    return "";
  }
  const titleFontFormat = client.title_font_url ? fontFormat(client.title_font_url) : "";
  const bodyFontFormat = client.body_font_url ? fontFormat(client.body_font_url) : "";
  const fontFaces = [
    titleFontUrl ? `@font-face { font-family: "${titleFont}"; src: url("${titleFontUrl}") ${titleFontFormat}; font-display: swap; }` : "",
    bodyFontUrl ? `@font-face { font-family: "${bodyFont}"; src: url("${bodyFontUrl}") ${bodyFontFormat}; font-display: swap; }` : "",
  ].filter(Boolean).join("\n");

  return (
    <div className="min-h-screen bg-white flex" style={{ fontFamily: `"${bodyFont}", sans-serif` }}>
      {/* Google Fonts loaded via <link> — reliable unlike @import in body <style> */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={googleFontsHref} />
      <style>{`
        ${fontFaces}
        .gl-nav-link { color: ${textMuted}; }
        .gl-nav-link:hover { color: ${textBase}; background: ${hoverBg}; }
      `}</style>
      {/* Sidebar */}
      <aside
        className="w-56 shrink-0 fixed top-0 left-0 h-screen flex flex-col"
        style={{ backgroundColor: primaryColor }}
      >
        <div className="p-6 pb-4">
          {logoSignedUrl ? (
            <img
              src={logoSignedUrl}
              alt={client.name}
              className="max-h-10 w-auto object-contain mb-2"
              style={{ filter: light ? "none" : "brightness(0) invert(1)" }}
            />
          ) : (
            <h1 className="text-lg font-bold" style={{ color: textBase, fontFamily: `"${titleFont}", sans-serif` }}>{client.name}</h1>
          )}
          <span className="text-xs font-medium uppercase tracking-widest" style={{ color: textMuted }}>
            Brand Guidelines
          </span>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-6">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="gl-nav-link block px-3 py-2 text-sm rounded transition-colors"
            >
              {item.title}
            </a>
          ))}
        </nav>
        <div className="p-4" style={{ borderTop: `1px solid ${borderColor}` }}>
          <p className="text-xs" style={{ color: textSubtle }}>
            Powered by <span className="font-medium" style={{ color: textMuted }}>BrandQuarters</span>
          </p>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 ml-56">
        {blocks.length === 0 ? (
          <div className="flex items-center justify-center min-h-screen">
            <p className="text-gray-400">No guidelines have been added yet.</p>
          </div>
        ) : (
          <div>
            {blocks.map((block) => {
              const blockItems = items.filter((i) => i.block_id === block.id);

              if (block.block_type === "logo") {
                return (
                  <LogoSection
                    key={block.id}
                    block={block}
                    items={blockItems}
                    signedUrls={signedUrls}
                    logoBgUrls={logoBgUrls}
                    colors={colors}
                  />
                );
              }

              if (block.block_type === "treatment") {
                return (
                  <TreatmentSection
                    key={block.id}
                    block={block}
                    items={blockItems}
                    treatmentBgUrls={treatmentBgUrls}
                    logoUrl={logoSignedUrl}
                    colors={colors}
                  />
                );
              }

              return (
                <StandardSection
                  key={block.id}
                  block={block}
                  items={blockItems}
                  signedUrls={signedUrls}
                  colors={colors}
                />
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

/* ── Shared colors type ── */

interface GuidelineColors {
  primary: string;
  secondary: string;
  titleFont: string;
  bodyFont: string;
}

/* ── Section header: title left, description right ── */

function SectionHeader({
  id,
  title,
  texts,
  colors,
}: {
  id: string;
  title: string | null;
  texts: BlockItemRow[];
  colors: GuidelineColors;
}) {
  if (!title && texts.length === 0) return null;
  return (
    <div id={id} className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 scroll-mt-8">
      <div>
        {title && (
          <h2 className="text-2xl font-light tracking-tight" style={{ color: colors.secondary, fontFamily: `"${colors.titleFont}", sans-serif` }}>
            {title}
          </h2>
        )}
      </div>
      {texts.length > 0 && (
        <div className="md:col-span-2 space-y-3">
          {texts.map((item) => (
            <p
              key={item.id}
              className="text-sm text-gray-500 leading-relaxed whitespace-pre-wrap"
            >
              {item.content}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Standard block: media + text ── */

function StandardSection({
  block,
  items,
  signedUrls,
  colors,
}: {
  block: BlockRow;
  items: BlockItemRow[];
  signedUrls: Record<string, string>;
  colors: GuidelineColors;
}) {
  const mediaItems = items
    .filter((i) => i.item_type === "media" && i.side === "left")
    .sort((a, b) => a.position - b.position);
  const textItems = items
    .filter((i) => i.item_type === "text" && i.side === "right")
    .sort((a, b) => a.position - b.position);

  return (
    <section className="px-12 py-14 border-b border-gray-100">
      <SectionHeader id={block.id} title={block.title} texts={textItems} colors={colors} />
      {mediaItems.length > 0 && (
        <div className={`grid gap-6 ${mediaItems.length === 1 ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"}`}>
          {mediaItems.map((item) => {
            const url = signedUrls[item.id];
            if (!url) return null;
            const isVideo = item.mime_type?.startsWith("video/");
            return (
              <div
                key={item.id}
                className="bg-gray-50 flex items-center justify-center p-8"
              >
                {isVideo ? (
                  <video src={url} controls className="w-full h-auto" />
                ) : (
                  <img
                    src={url}
                    alt={item.filename || ""}
                    className="w-full h-auto object-contain"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ── Logo block: logo files + per-item bg ── */

function logoGridCols(count: number): string {
  if (count <= 1) return "grid-cols-1";
  if (count === 2) return "grid-cols-1 md:grid-cols-2";
  if (count === 3) return "grid-cols-1 md:grid-cols-3";
  return "grid-cols-1 md:grid-cols-2 lg:grid-cols-4";
}

function logoSize(count: number): string {
  if (count <= 1) return "h-24 max-w-48";
  if (count === 2) return "h-16 max-w-36";
  if (count === 3) return "h-14 max-w-32";
  return "h-12 max-w-28";
}

function LogoSection({
  block,
  items,
  signedUrls,
  logoBgUrls,
  colors,
}: {
  block: BlockRow;
  items: BlockItemRow[];
  signedUrls: Record<string, string>;
  logoBgUrls: Record<string, string>;
  colors: GuidelineColors;
}) {
  const mediaItems = items
    .filter((i) => i.item_type === "media" && i.side === "left")
    .sort((a, b) => a.position - b.position);
  const textItems = items
    .filter((i) => i.item_type === "text" && i.side === "right")
    .sort((a, b) => a.position - b.position);

  // Build flat list of cells: each logo item × each background
  const cells: { item: BlockItemRow; bg: LogoBgData; bgIdx: number }[] = [];
  for (const item of mediaItems) {
    const bgs = parseLogoBgs(item.content);
    bgs.forEach((bg, bgIdx) => cells.push({ item, bg, bgIdx }));
  }

  return (
    <section className="px-12 py-14 border-b border-gray-100">
      <SectionHeader id={block.id} title={block.title} texts={textItems} colors={colors} />
      {cells.length > 0 && (
        <div className={`grid gap-6 ${logoGridCols(cells.length)}`}>
          {cells.map(({ item, bg, bgIdx }) => {
            const url = signedUrls[item.id];
            if (!url) return null;
            const bgUrl = logoBgUrls[`${item.id}-${bgIdx}`];
            return (
              <div
                key={`${item.id}-${bgIdx}`}
                className="aspect-video overflow-hidden relative flex items-center justify-center p-10"
                style={{ backgroundColor: bg.bg_color }}
              >
                {bgUrl && bg.bg_type === "image" && (
                  <img
                    src={bgUrl}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                {bgUrl && bg.bg_type === "video" && (
                  <video
                    src={bgUrl}
                    className="absolute inset-0 w-full h-full object-cover"
                    muted
                    loop
                    autoPlay
                    playsInline
                  />
                )}
                <div
                  className={`relative z-10 w-full ${logoSize(cells.length)}`}
                  style={{
                    backgroundColor: bg.logo_color || "#000000",
                    WebkitMaskImage: `url(${url})`,
                    maskImage: `url(${url})`,
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskPosition: "center",
                    maskPosition: "center",
                  }}
                />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ── Treatment block: logo on different backgrounds ── */

function TreatmentSection({
  block,
  items,
  treatmentBgUrls,
  logoUrl,
  colors,
}: {
  block: BlockRow;
  items: BlockItemRow[];
  treatmentBgUrls: Record<string, string>;
  logoUrl: string | null;
  colors: GuidelineColors;
}) {
  const treatmentItems = items
    .filter((i) => i.item_type === "treatment")
    .sort((a, b) => a.position - b.position);
  const textItems = items
    .filter((i) => i.item_type === "text" && i.side === "right")
    .sort((a, b) => a.position - b.position);

  return (
    <section className="px-12 py-14 border-b border-gray-100">
      <SectionHeader id={block.id} title={block.title} texts={textItems} colors={colors} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {treatmentItems.map((item) => {
          const treatment = parseTreatment(item.content);
          const bgUrl = treatmentBgUrls[item.id];

          return (
            <div
              key={item.id}
              className="aspect-video overflow-hidden relative flex items-center justify-center"
              style={{ backgroundColor: treatment.bg_color }}
            >
              {bgUrl && treatment.bg_type === "image" && (
                <img
                  src={bgUrl}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              {bgUrl && treatment.bg_type === "video" && (
                <video
                  src={bgUrl}
                  className="absolute inset-0 w-full h-full object-cover"
                  muted
                  loop
                  autoPlay
                  playsInline
                />
              )}
              {logoUrl ? (
                <div
                  className="relative z-10 h-12 w-24"
                  style={{
                    backgroundColor: treatment.logo_color,
                    WebkitMaskImage: `url(${logoUrl})`,
                    maskImage: `url(${logoUrl})`,
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskPosition: "center",
                    maskPosition: "center",
                  }}
                />
              ) : (
                <span
                  className="relative z-10 text-3xl font-bold tracking-tight"
                  style={{ color: treatment.logo_color }}
                >
                  Logo
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
