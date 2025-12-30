# AI Prompts

This directory contains all the AI prompts used in the workflow. Each prompt is stored as a markdown file for easy editing and version control.

## Prompt Files

### PRD Generation

- **`prd-system.md`**: System prompt that defines the role and output format for PRD generation
- **`prd-user.md`**: User prompt template for transforming an idea into a PRD

### Prototype Generation

- **`prototype-system.md`**: System prompt that defines the role and requirements for prototype generation
- **`prototype-user.md`**: User prompt template for creating an HTML prototype

## Template Variables

Prompts support template variables using the `{{variableName}}` syntax. These are automatically replaced at runtime.

### Available Variables

#### PRD Prompts
- `{{title}}` - The idea title
- `{{description}}` - The idea description
- `{{body}}` - The full idea body/details
- `{{targetUser}}` - Target user (optional, auto-formatted)
- `{{category}}` - Category (optional, auto-formatted)
- `{{priority}}` - Priority level (optional, auto-formatted)

#### Prototype Prompts
- `{{title}}` - The idea title
- `{{description}}` - The idea description
- `{{body}}` - The full idea body/details
- `{{prd}}` - The generated PRD markdown

## Editing Prompts

1. Open any `.md` file in this directory
2. Edit the prompt text as needed
3. Save the file
4. Changes take effect immediately on the next workflow run

## Best Practices

- Keep prompts focused and clear
- Use markdown formatting for structure
- Include specific requirements and constraints
- Test changes by running the workflow
- Version control prompt changes for easy rollback

