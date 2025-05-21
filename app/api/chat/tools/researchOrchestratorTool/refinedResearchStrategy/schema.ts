// app/api/chat/tools/researchOrchestratorTool/refinedResearchStrategy/schema.ts

/**
 * This module defines the output schema for the refined research strategy generation agent.
 * Importantly, it reuses the existing ResearchPlan schema from the initial research strategy module
 * to ensure consistency and allow the output of this refined planning step to be seamlessly 
 * integrated back into the research execution pipeline.
 */

import { 
    researchPlannerSchema as refinedResearchPlannerSchema, 
    ResearchPlan as RefinedResearchPlan 
} from '../researchStrategy/schema';

// Re-export the existing schema and type under potentially aliased names if needed,
// or directly if no naming conflict is anticipated in this module's context.
// For clarity and to signify its role in refinement, we can use aliases,
// but they point to the exact same underlying structure.

export const researchPlannerSchema = refinedResearchPlannerSchema;
export type ResearchPlan = RefinedResearchPlan;

// Alternatively, if no aliasing is desired and to keep it very direct:
// export { researchPlannerSchema, ResearchPlan } from '../researchStrategy/schema';

// The key is that the refined plan adheres to the original ResearchPlan structure.