import type { KnowledgeContent } from './sections';

/** Content is referenced by id and version, never imported by the workflow engine (BR-KNW-003). */
export interface ContentSource {
  get(contentId: string, version: number): Promise<KnowledgeContent | undefined>;
}
