import { NextRequest, NextResponse } from "next/server";
import Tesseract from "tesseract.js";

export async function POST(req: NextRequest) {
  const { imageBase64 } = await req.json();

  const { data } = await Tesseract.recognize(imageBase64, "por");

  return NextResponse.json({ text: data.text });
}
