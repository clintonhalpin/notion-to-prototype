import { uploadPrototype } from "../lib/blob";

async function testBlobUpload() {
  console.log("🧪 Testing Vercel Blob upload...\n");

  const html = `<!DOCTYPE html>
<html>
<head>
  <title>Test Prototype</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      padding: 60px;
      text-align: center;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      margin: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .card {
      background: white;
      padding: 40px 60px;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
    }
    h1 { color: #667eea; margin-bottom: 10px; }
    p { color: #666; }
  </style>
</head>
<body>
  <div class="card">
    <h1>🎉 Blob Storage Works!</h1>
    <p>This HTML was uploaded to Vercel Blob.</p>
    <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
  </div>
</body>
</html>`;

  try {
    const { viewUrl, blobUrl } = await uploadPrototype(html, "Test Prototype");

    console.log("✅ Upload successful!");
    console.log(`🔗 View URL: ${viewUrl}`);
    console.log(`📦 Blob URL: ${blobUrl}`);
    console.log("\nOpen the View URL in your browser (make sure dev server is running!)");
  } catch (error) {
    console.error("❌ Error:", error);
    throw error;
  }
}

testBlobUpload()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));

