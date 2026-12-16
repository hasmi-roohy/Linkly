import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";

// Check direct HTTP field references only. Conditional blocks and helpers
// can intentionally handle absent values, so leave those to Handlebars.
export function validateHttpFields(template: string, context: Record<string, unknown>) {
  const fields: string[][] = [];
  for (const statement of Handlebars.parse(template).body) {
    if (statement.type !== "MustacheStatement") continue;
    const expression = statement as hbs.AST.MustacheStatement;
    if (expression.params.length || expression.path.type !== "PathExpression") continue;
    const parts = (expression.path as hbs.AST.PathExpression).parts;
    if (parts[1] === "httpResponse") fields.push(parts);
  }
  if (!fields.length) return;

  const available = Object.keys(context).filter((key) => {
    const value = context[key];
    return value && typeof value === "object" && Object.hasOwn(value, "httpResponse");
  });
  for (const parts of fields) {
    let value: unknown = context;
    for (const key of parts) {
      if (!value || typeof value !== "object" || !Object.hasOwn(value, key)) {
        const hint = available.length
          ? "Available HTTP variables are " + available.join(", ") + ". Check capitalization and the response structure."
          : "No HTTP output is available. Connect the HTTP Request before Discord and save the workflow.";
        throw new NonRetriableError("Discord could not resolve " + parts.join(".") + ". " + hint);
      }
      value = (value as Record<string, unknown>)[key];
    }
  }
}
