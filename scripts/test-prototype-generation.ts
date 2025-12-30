import { config } from "dotenv";
import { resolve } from "path";
import { generatePrototype, generatePRD } from "../lib/ai";
import { uploadPrototype } from "../lib/blob";
import type { IdeaContent } from "../lib/notion";

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), ".env.local") });

async function testPrototypeGeneration() {
  console.log("🧪 Testing Full Prototype Generation Flow...\n");

  // Create a test idea
  const testIdea: IdeaContent = {
    title: "Task Manager App",
    description: "A simple task manager to help users organize their daily tasks",
    body: `
## Overview
A modern task management application that helps users keep track of their daily tasks.

## Key Requirements
- Add new tasks with title and description
- Mark tasks as complete/incomplete
- Delete tasks
- Filter tasks by status (all, active, completed)
- Clean, intuitive interface

## User Story
As a busy professional, I want to quickly add and manage my daily tasks so that I can stay organized and productive.
    `.trim(),
    targetUser: "Busy professionals who need simple task management",
    category: "Productivity",
    priority: "High",
  };

  console.log("📝 Test Idea:");
  console.log(`   Title: ${testIdea.title}`);
  console.log(`   Description: ${testIdea.description}`);
  console.log(`   Target User: ${testIdea.targetUser}\n`);

  try {
    // Step 1: Generate PRD
    console.log("1️⃣ Generating PRD...");
    const prd = await generatePRD(testIdea);
    
    if (!prd || prd.length < 100) {
      throw new Error("PRD generation failed - insufficient content");
    }
    
    console.log(`✅ PRD generated (${prd.length} characters)`);
    console.log("\n--- PRD Preview (first 500 chars) ---");
    console.log(prd.substring(0, 500) + "...\n");

    // Step 2: Generate HTML Prototype
    console.log("2️⃣ Generating HTML prototype...");
    const html = await generatePrototype(testIdea, prd);
    
    if (!html || (!html.includes("<html") && !html.includes("<!DOCTYPE"))) {
      throw new Error("Prototype generation failed - invalid HTML");
    }
    
    console.log(`✅ Prototype generated (${html.length} characters)`);
    
    // Check for key HTML elements
    const hasBody = html.includes("<body");
    const hasStyle = html.includes("<style") || html.includes("style=");
    const hasScript = html.includes("<script");
    
    console.log("\n--- HTML Analysis ---");
    console.log(`   Has DOCTYPE/HTML: ✅`);
    console.log(`   Has Body: ${hasBody ? '✅' : '❌'}`);
    console.log(`   Has Styles: ${hasStyle ? '✅' : '❌'}`);
    console.log(`   Has JavaScript: ${hasScript ? '✅' : '❌'}`);

    // Step 3: Upload to Blob Storage
    console.log("\n3️⃣ Uploading to Vercel Blob...");
    const { viewUrl, blobUrl } = await uploadPrototype(html, testIdea.title);
    
    console.log("✅ Upload successful!");
    console.log(`\n🎉 Prototype Ready!`);
    console.log(`────────────────────────────────────────`);
    console.log(`🔗 View URL: ${viewUrl}`);
    console.log(`📦 Blob URL: ${blobUrl}`);
    console.log(`────────────────────────────────────────`);
    console.log(`\n💡 Next Steps:`);
    console.log(`   1. Make sure your dev server is running (pnpm dev)`);
    console.log(`   2. Open the View URL in your browser`);
    console.log(`   3. Test the prototype interactions\n`);

    // Step 4: Verify the prototype is accessible
    console.log("4️⃣ Verifying blob accessibility...");
    const response = await fetch(blobUrl);
    
    if (!response.ok) {
      throw new Error(`Blob not accessible: ${response.status} ${response.statusText}`);
    }
    
    const fetchedHtml = await response.text();
    
    if (fetchedHtml.length !== html.length) {
      console.warn(`⚠️  Warning: Fetched HTML length (${fetchedHtml.length}) differs from uploaded (${html.length})`);
    } else {
      console.log(`✅ Blob is accessible and content matches (${fetchedHtml.length} bytes)`);
    }

    // Save a sample HTML locally for inspection
    const fs = await import("fs/promises");
    const path = await import("path");
    const samplePath = path.join(process.cwd(), "test-prototype-output.html");
    await fs.writeFile(samplePath, html);
    console.log(`\n📄 Sample HTML saved to: test-prototype-output.html`);
    console.log(`   You can open this file locally to inspect the generated HTML\n`);

    console.log("✅ All tests passed!");
    return {
      success: true,
      prdLength: prd.length,
      htmlLength: html.length,
      viewUrl,
      blobUrl,
    };

  } catch (error) {
    console.error("\n❌ Test failed:", error);
    if (error instanceof Error) {
      console.error("Error message:", error.message);
      console.error("Stack:", error.stack);
    }
    throw error;
  }
}

// Run the test
testPrototypeGeneration()
  .then((result) => {
    console.log("\n🎊 Test completed successfully!");
    console.log(JSON.stringify(result, null, 2));
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n💥 Test failed!");
    process.exit(1);
  });

