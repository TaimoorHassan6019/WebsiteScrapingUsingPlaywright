import { z } from 'zod';

/** Zod schema for a single selector rule */
export const SelectorRuleSchema = z.object({
  field: z.string().min(1, 'Field name cannot be empty'),
  selector: z.string().min(1, 'Selector cannot be empty'),
  attribute: z.string().optional(),
});

/** Zod schema for pagination config */
export const PaginationSchema = z.object({
  nextSelector: z.string().min(1),
  maxPages: z.number().int().min(1).max(1000),
  itemLinkSelector: z.string().optional(),
});

/** Zod schema for the full project config file */
export const ProjectConfigSchema = z.object({
  projectName: z.string().min(1, 'Project name is required'),
  approvedDomain: z.string().min(1, 'Approved domain is required'),
  mode: z.enum(['live', 'offline']).default('offline'),
  inputPath: z.string().default('./fixtures'),
  outputFolder: z.string().default('./output'),
  allowedFields: z.array(z.string().min(1)).min(1, 'At least one allowed field is required'),
  primaryKey: z.string().optional(),
  maxPages: z.number().int().min(1).max(10000).default(10),
  delayRange: z.tuple([z.number().min(0), z.number().min(0)]).default([1000, 3000]),
  concurrency: z.number().int().min(1).max(5).default(1),
  headless: z.boolean().default(true),
  storageStatePath: z.string().default('./storage-state.json'),
  selectors: z.array(SelectorRuleSchema).min(1, 'At least one selector rule is required'),
  pagination: PaginationSchema.optional(),
  listingUrl: z.string().optional(),
  dryRun: z.boolean().default(false),
}).refine(
  (data) => data.delayRange[0] <= data.delayRange[1],
  { message: 'delayRange[0] must be <= delayRange[1]', path: ['delayRange'] }
);

/** Zod schema for validating an export record against allowed fields */
export function createRecordSchema(allowedFields: string[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of allowedFields) {
    shape[field] = z.string().optional();
  }
  return z.object(shape).passthrough();
}
