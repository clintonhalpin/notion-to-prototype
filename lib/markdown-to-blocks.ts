import type { BlockObjectRequest } from "@notionhq/client/build/src/api-endpoints";

/**
 * Split code content into chunks at line boundaries, respecting max length
 */
function splitCodeIntoChunks(code: string, maxLength: number): string[] {
  const chunks: string[] = [];
  const lines = code.split("\n");
  let currentChunk = "";

  for (const line of lines) {
    // If adding this line would exceed the limit, start a new chunk
    if (currentChunk.length + line.length + 1 > maxLength && currentChunk.length > 0) {
      chunks.push(currentChunk);
      currentChunk = line;
    } else {
      currentChunk = currentChunk ? currentChunk + "\n" + line : line;
    }
  }

  // Don't forget the last chunk
  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return chunks;
}

/**
 * Convert markdown text to Notion blocks
 * Supports: headings (h1-h3), paragraphs, bullet lists, numbered lists, code blocks
 */
export function markdownToBlocks(markdown: string): BlockObjectRequest[] {
  const blocks: BlockObjectRequest[] = [];
  const lines = markdown.split("\n");

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Skip empty lines
    if (!line.trim()) {
      i++;
      continue;
    }

    // Code blocks
    if (line.trim().startsWith("```")) {
      const language = line.trim().slice(3).trim() || "plain text";
      const codeLines: string[] = [];
      i++;

      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // Skip closing ```

      const codeContent = codeLines.join("\n");
      
      // Notion has a 2000 character limit per code block
      // Split into multiple blocks if needed
      const maxLength = 1990; // Leave room for safety
      if (codeContent.length <= maxLength) {
        blocks.push({
          object: "block",
          type: "code",
          code: {
            rich_text: [
              {
                type: "text",
                text: { content: codeContent },
              },
            ],
            language: language as "plain text",
          },
        });
      } else {
        // Split code into chunks at line boundaries
        const chunks = splitCodeIntoChunks(codeContent, maxLength);
        chunks.forEach((chunk, index) => {
          blocks.push({
            object: "block",
            type: "code",
            code: {
              rich_text: [
                {
                  type: "text",
                  text: { content: index > 0 ? `// ... continued (part ${index + 1})\n${chunk}` : chunk },
                },
              ],
              language: language as "plain text",
            },
          });
        });
      }
      continue;
    }

    // Heading 1
    if (line.startsWith("# ")) {
      blocks.push({
        object: "block",
        type: "heading_1",
        heading_1: {
          rich_text: parseInlineFormatting(line.slice(2).trim()),
        },
      });
      i++;
      continue;
    }

    // Heading 2
    if (line.startsWith("## ")) {
      blocks.push({
        object: "block",
        type: "heading_2",
        heading_2: {
          rich_text: parseInlineFormatting(line.slice(3).trim()),
        },
      });
      i++;
      continue;
    }

    // Heading 3
    if (line.startsWith("### ")) {
      blocks.push({
        object: "block",
        type: "heading_3",
        heading_3: {
          rich_text: parseInlineFormatting(line.slice(4).trim()),
        },
      });
      i++;
      continue;
    }

    // Bullet list item
    if (line.match(/^[-*]\s/)) {
      blocks.push({
        object: "block",
        type: "bulleted_list_item",
        bulleted_list_item: {
          rich_text: parseInlineFormatting(line.slice(2).trim()),
        },
      });
      i++;
      continue;
    }

    // Numbered list item
    if (line.match(/^\d+\.\s/)) {
      const content = line.replace(/^\d+\.\s/, "").trim();
      blocks.push({
        object: "block",
        type: "numbered_list_item",
        numbered_list_item: {
          rich_text: parseInlineFormatting(content),
        },
      });
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      blocks.push({
        object: "block",
        type: "quote",
        quote: {
          rich_text: parseInlineFormatting(line.slice(2).trim()),
        },
      });
      i++;
      continue;
    }

    // Horizontal rule
    if (line.match(/^(-{3,}|\*{3,}|_{3,})$/)) {
      blocks.push({
        object: "block",
        type: "divider",
        divider: {},
      });
      i++;
      continue;
    }

    // Default: paragraph
    // Collect consecutive non-empty, non-special lines as a single paragraph
    const paragraphLines: string[] = [line];
    i++;

    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith("#") &&
      !lines[i].match(/^[-*]\s/) &&
      !lines[i].match(/^\d+\.\s/) &&
      !lines[i].startsWith(">") &&
      !lines[i].startsWith("```") &&
      !lines[i].match(/^(-{3,}|\*{3,}|_{3,})$/)
    ) {
      paragraphLines.push(lines[i]);
      i++;
    }

    blocks.push({
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: parseInlineFormatting(paragraphLines.join(" ")),
      },
    });
  }

  return blocks;
}

/**
 * Parse inline markdown formatting (bold, italic, code, links)
 */
function parseInlineFormatting(
  text: string
): Array<{
  type: "text";
  text: { content: string; link?: { url: string } | null };
  annotations?: {
    bold?: boolean;
    italic?: boolean;
    code?: boolean;
    strikethrough?: boolean;
    underline?: boolean;
  };
}> {
  const result: Array<{
    type: "text";
    text: { content: string; link?: { url: string } | null };
    annotations?: {
      bold?: boolean;
      italic?: boolean;
      code?: boolean;
      strikethrough?: boolean;
      underline?: boolean;
    };
  }> = [];

  // Pattern to match markdown inline elements
  // Order matters: bold before italic
  const patterns = [
    { regex: /\*\*(.+?)\*\*/g, type: "bold" },
    { regex: /__(.+?)__/g, type: "bold" },
    { regex: /\*(.+?)\*/g, type: "italic" },
    { regex: /_(.+?)_/g, type: "italic" },
    { regex: /`(.+?)`/g, type: "code" },
    { regex: /~~(.+?)~~/g, type: "strikethrough" },
    { regex: /\[(.+?)\]\((.+?)\)/g, type: "link" },
  ];

  // Simple approach: if no formatting, return plain text
  let hasFormatting = false;
  for (const pattern of patterns) {
    if (pattern.regex.test(text)) {
      hasFormatting = true;
      break;
    }
  }

  if (!hasFormatting) {
    return [
      {
        type: "text",
        text: { content: text },
      },
    ];
  }

  // More complex parsing needed - for now, strip formatting and return plain text
  // This is a simplified version; a full parser would be more complex
  let plainText = text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/_(.+?)_/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/\[(.+?)\]\((.+?)\)/g, "$1");

  return [
    {
      type: "text",
      text: { content: plainText },
    },
  ];
}

/**
 * Convert HTML content to Notion code blocks for embedding
 * Splits into multiple blocks if content exceeds Notion's 2000 char limit
 */
export function htmlToCodeBlock(html: string): BlockObjectRequest[] {
  const maxLength = 1990; // Leave room for continuation comments
  const blocks: BlockObjectRequest[] = [
    {
      object: "block",
      type: "heading_2",
      heading_2: {
        rich_text: [{ type: "text", text: { content: "Prototype Source Code" } }],
      },
    },
    {
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: [
          {
            type: "text",
            text: {
              content:
                "The HTML prototype code is shown below. Copy and save as an .html file to view.",
            },
          },
        ],
      },
    },
  ];

  // Split HTML into chunks if needed
  if (html.length <= maxLength) {
    blocks.push({
      object: "block",
      type: "code",
      code: {
        rich_text: [{ type: "text", text: { content: html } }],
        language: "html",
      },
    });
  } else {
    const chunks = splitCodeIntoChunks(html, maxLength);
    chunks.forEach((chunk, index) => {
      blocks.push({
        object: "block",
        type: "code",
        code: {
          rich_text: [
            {
              type: "text",
              text: { content: index > 0 ? `<!-- continued (part ${index + 1}) -->\n${chunk}` : chunk },
            },
          ],
          language: "html",
        },
      });
    });
  }

  return blocks;
}

/**
 * Create blocks for the prototype page with a link to the hosted prototype
 */
export function createPrototypeLinkBlocks(
  ideaTitle: string,
  prototypeUrl: string
): BlockObjectRequest[] {
  const timestamp = new Date().toISOString();

  const blocks: BlockObjectRequest[] = [
    {
      object: "block",
      type: "callout",
      callout: {
        rich_text: [
          {
            type: "text",
            text: {
              content: `Generated prototype for "${ideaTitle}"`,
            },
          },
        ],
        icon: { type: "emoji", emoji: "🎨" },
      },
    },
    {
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: [
          {
            type: "text",
            text: { content: `Generated: ${timestamp}` },
            annotations: { italic: true },
          },
        ],
      },
    },
    {
      object: "block",
      type: "divider",
      divider: {},
    },
    {
      object: "block",
      type: "heading_2",
      heading_2: {
        rich_text: [{ type: "text", text: { content: "View Prototype" } }],
      },
    },
    {
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: [
          {
            type: "text",
            text: { content: "Click the link below to view the interactive prototype in your browser:" },
          },
        ],
      },
    },
    {
      object: "block",
      type: "bookmark",
      bookmark: {
        url: prototypeUrl,
      },
    },
    {
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: [
          {
            type: "text",
            text: { 
              content: "🔗 Open Prototype",
              link: { url: prototypeUrl },
            },
            annotations: { bold: true },
          },
        ],
      },
    },
  ];

  return blocks;
}

/**
 * Create blocks for the prototype page including metadata and source
 * @deprecated Use createPrototypeLinkBlocks instead
 */
export function createPrototypeBlocks(
  ideaTitle: string,
  html: string
): BlockObjectRequest[] {
  const timestamp = new Date().toISOString();

  const blocks: BlockObjectRequest[] = [
    {
      object: "block",
      type: "callout",
      callout: {
        rich_text: [
          {
            type: "text",
            text: {
              content: `Generated prototype for "${ideaTitle}"`,
            },
          },
        ],
        icon: { type: "emoji", emoji: "🎨" },
      },
    },
    {
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: [
          {
            type: "text",
            text: { content: `Generated: ${timestamp}` },
            annotations: { italic: true },
          },
        ],
      },
    },
    {
      object: "block",
      type: "divider",
      divider: {},
    },
    ...htmlToCodeBlock(html),
  ];

  return blocks;
}





