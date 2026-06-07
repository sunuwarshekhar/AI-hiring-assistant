import { NextRequest, NextResponse } from "next/server";
import { extractTextFromPDF } from "@/lib/utils/pdf";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await extractTextFromPDF(buffer);

    return NextResponse.json({ text });
  } catch (error) {
    const message = error instanceof Error ? error.message : "PDF parse failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
