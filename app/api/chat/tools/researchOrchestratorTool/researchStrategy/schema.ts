// app/api/chat/tools/researchOrchestratorTool/researchStrategy/schema.ts

import { z } from 'zod';
import { EXA_CATEGORIES } from '../constants';

// Create the enum schema from the array
const exaCategoryEnum = z.enum(EXA_CATEGORIES);

export const researchPlannerSchema = z.object({
  // Core research classification
  researchType: z.enum(['depth-first', 'breadth-first'])
    .describe('Classification of research approach: depth-first (multiple perspectives on one topic) or breadth-first (multiple distinct topics)'),
  
  // Key research components
  mainObjective: z.string()
    .describe('Clear statement of the overall research goal'),
  
  rationale: z.string()
    .describe('Explanation of the research strategy, including reasoning for the chosen approach and sub-agent structure'),
  
  keyEntities: z.array(z.string())
    .describe('Important entities, concepts, or terms that need to be researched'),
  
  // Add temporal context fields - simple flat structure
  timeContext: z.object({
    startDate: z.string().optional().describe('Start date for content in YYYY-MM-DD format'),
    endDate: z.string().optional().describe('End date for content in YYYY-MM-DD format'),
    recencyRequired: z.enum(['high', 'medium', 'low']).default('medium')
      .describe('How important recent information is to this research')
  }).optional(),
  
  // Sub-agent structure
  subAgents: z.array(z.object({
    id: z.string()
      .describe('Unique identifier for this sub-agent (e.g., "market-analysis", "technical-capabilities")'),
    
    objective: z.string()
      .describe('Clear, specific research objective for this sub-agent'),
    
    focusAreas: z.array(z.string())
      .describe('Specific aspects or questions this sub-agent should investigate'),
      
    recommendedCategories: z.array(exaCategoryEnum)
      .describe('Specific Exa content categories most relevant to this sub-agent\'s research focus')
  }))
});

export type ResearchPlan = z.infer<typeof researchPlannerSchema>;