import { readFileSync } from "fs";
import { join } from "path";

/**
 * Load a prompt template from a markdown file
 */
function loadPrompt(filename: string): string {
  const promptPath = join(process.cwd(), "prompts", filename);
  return readFileSync(promptPath, "utf-8");
}

/**
 * Replace template variables in a prompt
 */
function interpolate(template: string, variables: Record<string, string>): string {
  let result = template;
  
  for (const [key, value] of Object.entries(variables)) {
    // Replace {{key}} with value
    const regex = new RegExp(`\\{\\{${key}\\}\\}`, "g");
    result = result.replace(regex, value);
  }
  
  // Clean up any remaining template variables that weren't provided
  // This handles optional fields
  result = result.replace(/\n\{\{[^}]+\}\}\n/g, "\n");
  result = result.replace(/\{\{[^}]+\}\}/g, "");
  
  return result;
}

/**
 * Get the PRD system prompt
 */
export function getPRDSystemPrompt(): string {
  return loadPrompt("prd-system.md");
}

/**
 * Get the PRD user prompt with variables interpolated
 */
export function getPRDUserPrompt(variables: {
  title: string;
  description?: string;
  body?: string;
  targetUser?: string;
  category?: string;
  priority?: string;
}): string {
  const template = loadPrompt("prd-user.md");
  
  // Prepare variables with defaults and formatting
  const vars: Record<string, string> = {
    title: variables.title,
    description: variables.description || "Not provided",
    body: variables.body || "Not provided",
    targetUser: variables.targetUser ? `**Target User:** ${variables.targetUser}` : "",
    category: variables.category ? `**Category:** ${variables.category}` : "",
    priority: variables.priority ? `**Priority:** ${variables.priority}` : "",
  };
  
  return interpolate(template, vars);
}

/**
 * Get the Prototype system prompt
 */
export function getPrototypeSystemPrompt(): string {
  return loadPrompt("prototype-system.md");
}

/**
 * Get the Prototype user prompt with variables interpolated
 */
export function getPrototypeUserPrompt(variables: {
  title: string;
  description?: string;
  body?: string;
  prd: string;
}): string {
  const template = loadPrompt("prototype-user.md");
  
  const vars: Record<string, string> = {
    title: variables.title,
    description: variables.description || "Not provided",
    body: variables.body || "Not provided",
    prd: variables.prd,
  };
  
  return interpolate(template, vars);
}

