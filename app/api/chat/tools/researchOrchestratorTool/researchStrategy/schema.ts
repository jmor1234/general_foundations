// app/api/chat/tools/researchOrchestratorTool/researchStrategy/schema.ts

import { z } from 'zod';
import { EXA_CATEGORIES } from '../constants';

// Create the enum schema from the array
const exaCategoryEnum = z.enum(EXA_CATEGORIES);

export const researchPlannerSchema = z.object({
  // Single focused research objective
  focusedObjective: z.string()
    .describe('Clear, focused statement of the specific research objective for this iteration'),
  
  // Specific aspects to investigate
  focusAreas: z.array(z.string())
    .describe('Specific aspects or questions to investigate for this focused objective'),
    
  // Recommended search categories
  recommendedCategories: z.array(exaCategoryEnum)
    .describe('Exa content categories most relevant to this research objective'),
  
  // Strategic explanation
  rationale: z.string()
    .describe('Explanation of why this specific objective and approach will advance the overall research'),
  
  // Key entities to track
  keyEntities: z.array(z.string())
    .describe('Important entities, concepts, or terms central to this research objective'),
  
  // Temporal context
  timeContext: z.object({
    startDate: z.string().optional().describe('Start date for content in YYYY-MM-DD format'),
    endDate: z.string().optional().describe('End date for content in YYYY-MM-DD format'),
    recencyRequired: z.enum(['high', 'medium', 'low']).default('medium')
      .describe('How important recent information is to this research')
  }).optional(),
});

export type ResearchPlan = z.infer<typeof researchPlannerSchema>;