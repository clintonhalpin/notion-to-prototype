import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { start } from "workflow/api";
import { processIdea } from "@/workflows/notion-to-prototype";
import { notionIdsMatch, notion } from "@/lib/notion";

/**
 * Verify Notion webhook signature
 * https://developers.notion.com/reference/webhooks
 */
function verifyWebhookSignature(
  body: string,
  signature: string | null,
  timestamp: string | null
): boolean {
  // Skip verification if flag is set (useful for initial webhook setup)
  if (process.env.SKIP_WEBHOOK_VERIFICATION === "true") {
    console.warn("⚠️ Webhook verification SKIPPED - remove SKIP_WEBHOOK_VERIFICATION after setup");
    return true;
  }

  if (!signature || !timestamp) {
    console.error("Missing signature or timestamp:", {
      hasSignature: !!signature,
      hasTimestamp: !!timestamp,
    });
    return false;
  }

  const secret = process.env.NOTION_WEBHOOK_SECRET;
  if (!secret) {
    console.warn("NOTION_WEBHOOK_SECRET not configured, skipping verification");
    return true; // Allow in development
  }

  const baseString = `v0:${timestamp}:${body}`;
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(baseString)
    .digest("hex");

  const isValid = signature === `v0=${expectedSignature}`;
  
  if (!isValid) {
    console.error("Signature mismatch:", {
      receivedSignature: signature.substring(0, 20) + "...",
      expectedSignature: `v0=${expectedSignature.substring(0, 16)}...`,
      timestamp,
      bodyLength: body.length,
      bodyPreview: body.substring(0, 100) + "...",
      secretConfigured: !!secret,
      secretLength: secret.length,
    });
  }

  return isValid;
}

/**
 * Handle Notion webhook events
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const signature = request.headers.get("x-notion-signature");
    const timestamp = request.headers.get("x-notion-request-timestamp");

    // Verify webhook signature
    if (!verifyWebhookSignature(body, signature, timestamp)) {
      console.error("Invalid webhook signature");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const payload = JSON.parse(body);

    // Handle webhook verification challenge
    if (payload.type === "url_verification") {
      console.log("Verification token:", payload);
      return NextResponse.json({ challenge: payload.challenge });
    }

    // Log the event for debugging
    console.log("Received Notion webhook:", payload);

    // Handle page.created events
    if (payload.type === "page.created") {
      const pageId = payload.entity?.id;
      
      // Parent database ID is at payload.data.parent.id when type is "database"
      const parent = payload.data?.parent;
      const parentDatabaseId = parent?.type === "database" ? parent.id : undefined;

      // Check if this is from our Ideas database
      const targetDatabaseId = process.env.IDEAS_DATABASE_ID;
      if (targetDatabaseId && !notionIdsMatch(parentDatabaseId, targetDatabaseId)) {
        console.log("Page not from Ideas database, skipping", {
          parentDatabaseId,
          targetDatabaseId,
        });
        return NextResponse.json({ status: "ignored" });
      }

      if (!pageId) {
        console.error("No page ID in webhook payload");
        return NextResponse.json({ error: "No page ID" }, { status: 400 });
      }

      // Fetch the page to check the Auto-Generate checkbox
      try {
        const page = await notion.pages.retrieve({ page_id: pageId });
        
        // Check if the Auto-Generate checkbox is checked
        const autoGenerate = 
          "properties" in page &&
          page.properties["Auto-Generate"] &&
          page.properties["Auto-Generate"].type === "checkbox" &&
          page.properties["Auto-Generate"].checkbox;

        if (!autoGenerate) {
          console.log(`Auto-Generate not checked for page ${pageId}, skipping workflow`);
          return NextResponse.json({ 
            status: "skipped", 
            reason: "Auto-Generate not checked",
            pageId 
          });
        }

        console.log(`Auto-Generate checked, starting workflow for page: ${pageId}`);

        // Start the workflow
        const run = await start(processIdea, [pageId]);

        return NextResponse.json({
          status: "workflow_started",
          runId: run.runId,
          pageId,
        });
      } catch (error) {
        console.error(`Error checking Auto-Generate flag for page ${pageId}:`, error);
        return NextResponse.json(
          { error: "Failed to check Auto-Generate flag" },
          { status: 500 }
        );
      }
    }

    // Handle page.content_updated events (optional, for template scenarios)
    if (payload.type === "page.content_updated") {
      console.log("Page content updated, may trigger re-processing if needed");
      return NextResponse.json({ status: "acknowledged" });
    }

    // Unknown event type
    return NextResponse.json({ status: "unknown_event" });
  } catch (error) {
    console.error("Webhook error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * Handle GET requests (for testing/health check)
 */
export async function GET() {
  return NextResponse.json({
    status: "ok",
    message: "Notion webhook endpoint is active",
  });
}

