import { NextResponse } from "next/server";

import { readLocalStorageFile } from "@/lib/storage";

export const runtime = "nodejs";

type LocalFileRouteContext = {
  params: Promise<{ key: string[] }>;
};

const mimeTypeByExtension: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export async function GET(
  _request: Request,
  context: LocalFileRouteContext,
) {
  try {
    const { key } = await context.params;
    const extension = key.at(-1)?.split(".").pop()?.toLowerCase() ?? "";
    const mimeType = mimeTypeByExtension[extension];

    if (!mimeType) {
      return NextResponse.json(
        { success: false, error: "不支持的图片格式" },
        { status: 400 },
      );
    }

    const file = await readLocalStorageFile(key);

    return new NextResponse(file, {
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "截图不存在" },
      { status: 404 },
    );
  }
}
