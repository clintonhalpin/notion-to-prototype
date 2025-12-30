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

// Expected schema based on plan.md
const EXPECTED_SCHEMA: Record<string, { type: string; options?: string[] }> = {
  // Title is always present as default
  "Title": { type: "title" },
  "Description": { type: "rich_text" },
  "Status": { 
    type: "select", 
    options: ["Draft", "Processing", "Ready for Review", "Approved"] 
  },
  "Category": { 
    type: "select", 
    options: ["Feature", "Tool", "Experiment", "Flow"] 
  },
  "Target User": { type: "rich_text" },
  "Priority": { 
    type: "select", 
    options: ["Low", "Medium", "High"] 
  },
  "Submitted By": { type: "people" },
  "Submitted Date": { type: "date" },
  "Reviewers": { type: "people" },
  "Auto-Generate": { type: "checkbox" },
};

/**
 * Check the Ideas database schema against expected structure
 */
async function checkDatabaseSchema() {
  console.log("🔍 Checking database schema...\n");

  try {
    const database = await notion.databases.retrieve({
      database_id: DATABASE_ID,
    });

    console.log("📊 Database:", "title" in database && database.title?.[0]?.plain_text || "Untitled");
    console.log("🔗 URL:", "url" in database ? database.url : "N/A");
    console.log("");

    // Check if properties exist in response
    if (!("properties" in database) || !database.properties || Object.keys(database.properties).length === 0) {
      console.log("⚠️  No properties returned from API.");
      console.log("");
      console.log("This usually means the integration doesn't have access to this database.");
      console.log("To fix:");
      console.log("  1. Open the database in Notion");
      console.log("  2. Click '...' menu → 'Add connections'");
      console.log("  3. Search for and add your integration");
      console.log("");
      return;
    }

    if (!("properties" in database)) {
      console.log("⚠️  Database response doesn't include properties.");
      return;
    }

    const currentProps = database.properties;
    const currentPropNames = Object.keys(currentProps);

    console.log("📋 Current properties:", currentPropNames.join(", "));
    console.log("");

    // Check each expected property
    console.log("━".repeat(60));
    console.log("Schema Validation Results");
    console.log("━".repeat(60));
    console.log("");

    let missingCount = 0;
    let mismatchCount = 0;
    let matchCount = 0;

    for (const [name, expected] of Object.entries(EXPECTED_SCHEMA)) {
      const current = currentProps[name];

      if (!current) {
        console.log(`❌ MISSING: "${name}" (expected: ${expected.type})`);
        missingCount++;
        continue;
      }

      if (current.type !== expected.type) {
        console.log(`⚠️  TYPE MISMATCH: "${name}"`);
        console.log(`   Expected: ${expected.type}`);
        console.log(`   Got: ${current.type}`);
        mismatchCount++;
        continue;
      }

      // Check select options if applicable
      if (expected.type === "select" && expected.options) {
        const currentOptions = 
          current.type === "select" && current.select?.options
            ? current.select.options.map((o) => o.name)
            : [];
        
        const missingOptions = expected.options.filter(
          (opt) => !currentOptions.includes(opt)
        );

        if (missingOptions.length > 0) {
          console.log(`⚠️  MISSING OPTIONS: "${name}"`);
          console.log(`   Has: [${currentOptions.join(", ")}]`);
          console.log(`   Missing: [${missingOptions.join(", ")}]`);
          mismatchCount++;
          continue;
        }
      }

      console.log(`✅ OK: "${name}" (${expected.type})`);
      matchCount++;
    }

    // Check for extra properties not in expected schema
    console.log("");
    const extraProps = currentPropNames.filter(
      (name) => !EXPECTED_SCHEMA[name]
    );
    if (extraProps.length > 0) {
      console.log("ℹ️  Extra properties (not in expected schema):");
      for (const name of extraProps) {
        const prop = currentProps[name];
        console.log(`   • ${name} (${prop.type})`);
      }
    }

    // Summary
    console.log("");
    console.log("━".repeat(60));
    console.log("Summary");
    console.log("━".repeat(60));
    console.log(`✅ Matching: ${matchCount}`);
    console.log(`❌ Missing: ${missingCount}`);
    console.log(`⚠️  Mismatched: ${mismatchCount}`);
    console.log(`ℹ️  Extra: ${extraProps.length}`);
    console.log("");

    if (missingCount === 0 && mismatchCount === 0) {
      console.log("🎉 Schema is valid and complete!");
    } else {
      console.log("💡 Run 'npm run update-schema' to fix missing/mismatched properties.");
    }

  } catch (error) {
    console.error("❌ Error checking database schema:", error);
    throw error;
  }
}

// Run the script
checkDatabaseSchema()
  .then(() => {
    console.log("\n✨ Done!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n💥 Failed:", error.message);
    process.exit(1);
  });

