import { Client } from "@notionhq/client";

// Initialize Notion client
const notion = new Client({
  auth: process.env.NOTION_API_KEY,
});

// Database ID from environment variable
const DATABASE_ID = process.env.IDEAS_DATABASE_ID!;
if (!DATABASE_ID) {
  console.error("❌ IDEAS_DATABASE_ID environment variable is not set");
  process.exit(1);
}

/**
 * Update the Ideas database schema to match the expected structure
 */
async function updateDatabaseSchema() {
  console.log("🔄 Updating database schema...\n");

  try {
    // First, fetch the current database to see what exists
    const database = await notion.databases.retrieve({
      database_id: DATABASE_ID,
    });

    console.log("📊 Current database:", "title" in database && database.title?.[0]?.plain_text || "Untitled");
    console.log("📋 Current properties:", "properties" in database && database.properties ? Object.keys(database.properties).join(", ") : "none");
    console.log("");

    // Define the schema we want
    const schemaUpdate = {
      database_id: DATABASE_ID,
      properties: {
        // Title property (already exists by default, but we can rename it)
        "Title": {
          title: {},
        },
        // Description - rich text for idea details
        "Description": {
          rich_text: {},
        },
        // Status - workflow status
        "Status": {
          select: {
            options: [
              { name: "Draft", color: "gray" },
              { name: "Processing", color: "yellow" },
              { name: "Ready for Review", color: "blue" },
              { name: "Approved", color: "green" },
            ],
          },
        },
        // Category - type of idea
        "Category": {
          select: {
            options: [
              { name: "Feature", color: "purple" },
              { name: "Tool", color: "blue" },
              { name: "Experiment", color: "orange" },
              { name: "Flow", color: "pink" },
            ],
          },
        },
        // Target User - who this is for
        "Target User": {
          rich_text: {},
        },
        // Priority - importance level
        "Priority": {
          select: {
            options: [
              { name: "Low", color: "gray" },
              { name: "Medium", color: "yellow" },
              { name: "High", color: "red" },
            ],
          },
        },
        // Submitted By - person who added it
        "Submitted By": {
          people: {},
        },
        // Submitted Date - when added
        "Submitted Date": {
          date: {},
        },
        // Reviewers - people who should review
        "Reviewers": {
          people: {},
        },
        // Auto-Generate - trigger workflow when checked
        "Auto-Generate": {
          checkbox: {},
        },
      },
    };

    console.log("🚀 Applying schema updates...\n");

    const updatedDatabase = await notion.databases.update(schemaUpdate);

    console.log("✅ Database schema updated successfully!");
    
    if ("properties" in updatedDatabase && updatedDatabase.properties) {
      console.log("📋 Updated properties:", Object.keys(updatedDatabase.properties).join(", "));
      console.log("");

      // Print the full schema for verification
      console.log("📝 Full schema details:");
      for (const [name, prop] of Object.entries(updatedDatabase.properties)) {
        const type = (prop as any).type;
        let details = "";
        
        if (type === "select" && "select" in prop && (prop as any).select?.options) {
          details = ` [${(prop as any).select.options.map((o: any) => o.name).join(", ")}]`;
        }
        
        console.log(`   - ${name}: ${type}${details}`);
      }
    } else {
      console.log("📋 Schema updated (properties not returned in response)");
    }

  } catch (error) {
    console.error("❌ Error updating database schema:", error);
    throw error;
  }
}

// Run the script
updateDatabaseSchema()
  .then(() => {
    console.log("\n🎉 Done!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n💥 Failed:", error.message);
    process.exit(1);
  });

