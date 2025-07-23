// app/api/chat/tools/researchOrchestratorTool/signalQualityAssessment/types.ts

/**
 * Defines the input structure for the Signal Quality Assessment (SQA) agent
 * when it evaluates a single URL based on its full text content.
 */
export interface SQAInput {
  /** The URL of the web content to be assessed. */
  url: string;

  /** The full text content of the URL. */
  fullText: string;

  /** The title of the document for logging/debugging purposes. */
  title?: string | null;

  /** The research objective for which this URL was fetched. */
  focusedObjective: string;

  /** Specific aspects or questions to investigate for this focused objective. */
  focusAreas: string[];

  /** Important entities, concepts, or terms central to this research objective. */
  keyEntities: string[];

  /** The published date of the content as reported by Exa, if available. */
  publishedDate?: string;

  /** The current date when the assessment is being performed. */
  currentDate: string;
}

/**
 * Defines the structured output from the Signal Quality Assessment (SQA) agent
 * for a single assessed URL.
 */
export interface SQAOutput {
  /** The URL that was assessed. */
  url: string;

  /** The title of the document (passed through for logging/debugging). */
  title?: string | null;

  /** Indicates if the SQA agent deems this URL to contain a high-quality signal for the research objective. */
  isHighSignal: boolean;

  /**
   * A clear rationale from the SQA agent explaining its relevance assessment.
   */
  rationale: string;

  /** The research objective for which this URL was assessed (passed through for context). */
  focusedObjective: string;

  /** The published date of the content as reported by Exa (passed through, if available). */
  publishedDate?: string;

  /** The full text content (passed through for downstream processing). */
  fullText: string;
}