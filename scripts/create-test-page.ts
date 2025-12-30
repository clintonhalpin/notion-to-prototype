import { Client } from "@notionhq/client";

const notion = new Client({
  auth: process.env.NOTION_API_KEY,
});

const DATABASE_ID = process.env.IDEAS_DATABASE_ID!;
if (!DATABASE_ID) {
  console.error("❌ IDEAS_DATABASE_ID environment variable is not set");
  process.exit(1);
}

async function createTestPage() {
  console.log("📝 Creating test page in Ideas database...\n");

  const response = await notion.pages.create({
    parent: {
      // @ts-ignore
      database_id: DATABASE_ID,
    },
    properties: {
      Title: {
        title: [
          {
            text: {
              content: "AI-Powered Expense Tracker",
            },
          },
        ],
      },
      Description: {
        rich_text: [
          {
            text: {
              content: "A mobile app that automatically categorizes expenses from receipts using AI image recognition.",
            },
          },
        ],
      },
      Status: {
        select: {
          name: "Draft",
        },
      },
      Category: {
        select: {
          name: "Tool",
        },
      },
      "Target User": {
        rich_text: [
          {
            text: {
              content: "Small business owners and freelancers who need to track expenses",
            },
          },
        ],
      },
      Priority: {
        select: {
          name: "High",
        },
      },
    },
    children: [
      {
        object: "block",
        type: "heading_2",
        heading_2: {
          rich_text: [{ type: "text", text: { content: "Problem" } }],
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
                content: "Manually tracking and categorizing expenses is time-consuming and error-prone. Many small business owners lose valuable tax deductions because they forget to log receipts or miscategorize expenses.",
              },
            },
          ],
        },
      },
      {
        object: "block",
        type: "heading_2",
        heading_2: {
          rich_text: [{ type: "text", text: { content: "Solution" } }],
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
                content: "Users can snap a photo of any receipt. The AI extracts the merchant, amount, date, and automatically suggests a category. It learns from user corrections to improve over time.",
              },
            },
          ],
        },
      },
    ],
  });

  console.log("✅ Page created successfully!");
  console.log(`📄 Page ID: ${response.id}`);
  console.log(`🔗 URL: ${(response as { url: string }).url}`);
}

createTestPage()
  .then(() => {
    console.log("\n🚀 This should trigger the webhook!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Error:", error.message);
    process.exit(1);
  });

