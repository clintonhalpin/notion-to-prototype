import { FatalError } from "workflow";
import {
  getPageContent,
  createSubpage,
  setProcessingStatus,
  setReadyForReviewStatus,
  type IdeaContent,
} from "@/lib/notion";
import { generatePRD, generatePrototype } from "@/lib/ai";
import { markdownToBlocks, createPrototypeLinkBlocks } from "@/lib/markdown-to-blocks";
import { uploadPrototype } from "@/lib/blob";

/**
 * Main workflow: Process an idea from Notion into a PRD and prototype
 *
 * Steps:
 * 1. Fetch idea content from Notion
 * 2. Update status to "Processing"
 * 3. Generate PRD via AI
 * 4. Create PRD subpage in Notion
 * 5. Generate HTML prototype
 * 6. Create prototype subpage in Notion
 * 7. Update status to "Ready for Review"
 */
export async function processIdea(pageId: string) {
  "use workflow";

  console.log(`Starting workflow for page: ${pageId}`);

  // Step 1: Fetch idea content from Notion
  const idea = await fetchIdeaContent(pageId);
  console.log(`Fetched idea: ${idea.title}`);

  // Step 2: Update status to Processing
  await markAsProcessing(pageId);

  // Step 3: Generate PRD via AI
  const prd = await createPRD(idea);
  console.log("PRD generated successfully");

  // Step 4: Create PRD subpage in Notion
  const prdPageId = await savePRDToNotion(pageId, idea.title, prd);
  console.log(`PRD page created: ${prdPageId}`);

  // Step 5: Generate HTML prototype
  const html = await createPrototype(idea, prd);
  console.log("Prototype generated successfully");

  // Step 6: Upload prototype to Vercel Blob
  const prototypeUrl = await uploadPrototypeToBlob(html, idea.title);
  console.log(`Prototype uploaded: ${prototypeUrl}`);

  // Step 7: Create prototype subpage in Notion with link
  const prototypePageId = await savePrototypeToNotion(pageId, idea.title, prototypeUrl);
  console.log(`Prototype page created: ${prototypePageId}`);

  // Step 8: Update status to Ready for Review
  await markAsReady(pageId);
  console.log("Workflow complete!");

  return {
    success: true,
    pageId,
    prdPageId,
    prototypePageId,
  };
}

/**
 * Step: Fetch idea content from Notion
 */
async function fetchIdeaContent(pageId: string): Promise<IdeaContent> {
  "use step";

  try {
    const content = await getPageContent(pageId);

    if (!content.title) {
      throw new FatalError("Page has no title - cannot process");
    }

    return content;
  } catch (error) {
    if (error instanceof FatalError) throw error;
    console.error("Error fetching page content:", error);
    throw error; // Will retry
  }
}

/**
 * Step: Mark the page as Processing
 */
async function markAsProcessing(pageId: string): Promise<void> {
  "use step";

  try {
    await setProcessingStatus(pageId);
  } catch (error) {
    console.error("Error updating status to Processing:", error);
    // Non-fatal, continue with workflow
  }
}

/**
 * Step: Generate PRD using AI
 */
async function createPRD(idea: IdeaContent): Promise<string> {
  "use step";

  try {
    const prd = await generatePRD(idea);

    if (!prd || prd.length < 100) {
      throw new Error("PRD generation returned insufficient content");
    }

    return prd;
  } catch (error) {
    console.error("Error generating PRD:", error);
    throw error; // Will retry with backoff
  }
}

/**
 * Step: Save PRD as a subpage in Notion
 */
async function savePRDToNotion(
  parentId: string,
  ideaTitle: string,
  prd: string
): Promise<string> {
  "use step";

  try {
    const blocks = markdownToBlocks(prd);
    const pageId = await createSubpage(
      parentId,
      `PRD - ${ideaTitle}`,
      "📋",
      blocks
    );
    return pageId;
  } catch (error) {
    console.error("Error creating PRD page:", error);
    throw error; // Will retry
  }
}

/**
 * Step: Generate HTML prototype using AI
 */
async function createPrototype(idea: IdeaContent, prd: string): Promise<string> {
  "use step";

  try {
    const html = await generatePrototype(idea, prd);

    if (!html || !html.includes("<html") && !html.includes("<!DOCTYPE")) {
      throw new Error("Prototype generation returned invalid HTML");
    }

    return html;
  } catch (error) {
    console.error("Error generating prototype:", error);
    throw error; // Will retry with backoff
  }
}

/**
 * Step: Upload prototype HTML to Vercel Blob storage
 */
async function uploadPrototypeToBlob(
  html: string,
  ideaTitle: string
): Promise<string> {
  "use step";

  try {
    const { viewUrl, blobUrl } = await uploadPrototype(html, ideaTitle);
    console.log(`Blob URL: ${blobUrl}`);
    return viewUrl;
  } catch (error) {
    console.error("Error uploading prototype to blob:", error);
    throw error; // Will retry
  }
}

/**
 * Step: Save prototype link as a subpage in Notion
 */
async function savePrototypeToNotion(
  parentId: string,
  ideaTitle: string,
  prototypeUrl: string
): Promise<string> {
  "use step";

  try {
    const blocks = createPrototypeLinkBlocks(ideaTitle, prototypeUrl);
    const pageId = await createSubpage(
      parentId,
      `Prototype - ${ideaTitle}`,
      "🎨",
      blocks
    );
    return pageId;
  } catch (error) {
    console.error("Error creating prototype page:", error);
    throw error; // Will retry
  }
}

/**
 * Step: Mark the page as Ready for Review
 */
async function markAsReady(pageId: string): Promise<void> {
  "use step";

  try {
    await setReadyForReviewStatus(pageId);
  } catch (error) {
    console.error("Error updating status to Ready for Review:", error);
    // Non-fatal at this point, the work is done
  }
}
