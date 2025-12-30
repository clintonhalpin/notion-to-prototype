import { NextRequest, NextResponse } from "next/server";
import { list } from "@vercel/blob";

/**
 * Serve prototype HTML files with correct headers for browser display
 * URL format: /prototype/{id}
 * Maps to: blob storage prototypes/{id}.html
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  try {
    // List blobs to find the matching prototype
    const { blobs } = await list({
      prefix: `prototypes/${id}.html`,
      limit: 1,
    });

    if (blobs.length === 0) {
      return NextResponse.json(
        { error: "Prototype not found" },
        { status: 404 }
      );
    }

    const blob = blobs[0];
    
    // Fetch the HTML content from blob storage
    const response = await fetch(blob.url);
    
    if (!response.ok) {
      return NextResponse.json(
        { error: "Failed to fetch prototype" },
        { status: 500 }
      );
    }
    
    const html = await response.text();
    
    // Return with correct headers for browser display
    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": "inline",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Error serving prototype:", error);
    return NextResponse.json(
      { error: "Failed to load prototype" },
      { status: 500 }
    );
  }
}

