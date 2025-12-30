import { Client } from "@notionhq/client";
import type {
  PageObjectResponse,
  BlockObjectRequest,
  RichTextItemResponse,
} from "@notionhq/client/build/src/api-endpoints";

// Initialize Notion client
export const notion = new Client({
  auth: process.env.NOTION_API_KEY,
});

/**
 * Normalize a Notion ID to UUID format with dashes
 * Handles both formats:
 * - From URL/copy: "2b6_xxxx_xxxx_xxxx_xxxx"
 * - From API: "2b6_xxxx_xxxx_xxxx_xxxx"
 */
export function normalizeNotionId(id: string): string {
  // Remove any existing dashes and lowercase
  const clean = id.replace(/-/g, "").toLowerCase();
  
  // Insert dashes in UUID format: 8-4-4-4-12
  return `${clean.slice(0, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}-${clean.slice(16, 20)}-${clean.slice(20)}`;
}

/**
 * Compare two Notion IDs regardless of format (with or without dashes)
 */
export function notionIdsMatch(id1: string | undefined | null, id2: string | undefined | null): boolean {
  if (!id1 || !id2) return false;
  return normalizeNotionId(id1) === normalizeNotionId(id2);
}

export interface IdeaContent {
  pageId: string;
  title: string;
  description: string;
  body: string;
  targetUser?: string;
  category?: string;
  priority?: string;
}

/**
 * Extract plain text from Notion rich text array
 */
function richTextToPlainText(richText: RichTextItemResponse[]): string {
  return richText.map((rt) => rt.plain_text).join("");
}

/**
 * Fetch page content including properties and body blocks
 */
export async function getPageContent(pageId: string): Promise<IdeaContent> {
  // Fetch page properties
  const page = (await notion.pages.retrieve({
    page_id: pageId,
  })) as PageObjectResponse;

  // Extract properties
  const properties = page.properties;

  // Get title
  let title = "";
  const titleProp = properties["Title"] || properties["Name"] || properties["title"];
  if (titleProp && titleProp.type === "title") {
    title = richTextToPlainText(titleProp.title);
  }

  // Get description
  let description = "";
  const descProp = properties["Description"];
  if (descProp && descProp.type === "rich_text") {
    description = richTextToPlainText(descProp.rich_text);
  }

  // Get target user
  let targetUser = "";
  const targetProp = properties["Target User"];
  if (targetProp && targetProp.type === "rich_text") {
    targetUser = richTextToPlainText(targetProp.rich_text);
  }

  // Get category
  let category = "";
  const categoryProp = properties["Category"];
  if (categoryProp && categoryProp.type === "select" && categoryProp.select) {
    category = categoryProp.select.name;
  }

  // Get priority
  let priority = "";
  const priorityProp = properties["Priority"];
  if (priorityProp && priorityProp.type === "select" && priorityProp.select) {
    priority = priorityProp.select.name;
  }

  // Fetch page body content (blocks)
  const blocks = await notion.blocks.children.list({
    block_id: pageId,
    page_size: 100,
  });

  // Convert blocks to plain text for AI context
  const bodyParts: string[] = [];
  for (const block of blocks.results) {
    if ("type" in block) {
      const blockType = block.type;
      const blockData = block[blockType as keyof typeof block];

      if (blockData && typeof blockData === "object" && "rich_text" in blockData) {
        const text = richTextToPlainText(
          blockData.rich_text as RichTextItemResponse[]
        );
        if (text) bodyParts.push(text);
      }
    }
  }

  return {
    pageId,
    title,
    description,
    body: bodyParts.join("\n\n"),
    targetUser,
    category,
    priority,
  };
}

/**
 * Create a subpage under the given parent page
 */
export async function createSubpage(
  parentId: string,
  title: string,
  icon: string,
  blocks: BlockObjectRequest[]
): Promise<string> {
  const response = await notion.pages.create({
    parent: {
      page_id: parentId,
    },
    icon: {
      type: "emoji",
      emoji: icon as "📋",
    },
    properties: {
      title: {
        title: [
          {
            text: {
              content: title,
            },
          },
        ],
      },
    },
    children: blocks.slice(0, 100), // Notion limits to 100 blocks per request
  });

  // If there are more blocks, append them in batches
  if (blocks.length > 100) {
    const remainingBlocks = blocks.slice(100);
    for (let i = 0; i < remainingBlocks.length; i += 100) {
      const batch = remainingBlocks.slice(i, i + 100);
      await notion.blocks.children.append({
        block_id: response.id,
        children: batch,
      });
    }
  }

  return response.id;
}

/**
 * Update a page property (e.g., Status)
 */
export async function updatePageProperty(
  pageId: string,
  propertyName: string,
  value: string
): Promise<void> {
  await notion.pages.update({
    page_id: pageId,
    properties: {
      [propertyName]: {
        select: {
          name: value,
        },
      },
    },
  });
}

/**
 * Set page status to "Processing"
 */
export async function setProcessingStatus(pageId: string): Promise<void> {
  await updatePageProperty(pageId, "Status", "Processing");
}

/**
 * Set page status to "Ready for Review"
 */
export async function setReadyForReviewStatus(pageId: string): Promise<void> {
  await updatePageProperty(pageId, "Status", "Ready for Review");
}

