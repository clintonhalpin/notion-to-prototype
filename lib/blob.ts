import { put } from "@vercel/blob";

/**
 * Upload an HTML prototype to Vercel Blob storage
 * Returns a URL through our app that serves the HTML with correct headers
 */
export async function uploadPrototype(
  html: string,
  ideaTitle: string
): Promise<{ viewUrl: string; blobUrl: string }> {
  // Create a slug from the title
  const slug = ideaTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);

  const timestamp = Date.now();
  const prototypeId = `${slug}-${timestamp}`;
  const filename = `prototypes/${prototypeId}.html`;

  const blob = await put(filename, html, {
    access: "public",
    contentType: "text/html",
    addRandomSuffix: false,
  });

  // Return both the direct blob URL and a view URL through our app
  const appUrl = process.env.VERCEL_URL 
    ? `https://${process.env.VERCEL_URL}` 
    : process.env.APP_URL || "http://localhost:3000";
  
  return {
    viewUrl: `${appUrl}/prototype/${prototypeId}`,
    blobUrl: blob.url,
  };
}

