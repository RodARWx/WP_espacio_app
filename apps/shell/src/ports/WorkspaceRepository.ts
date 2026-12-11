import type { WorkspaceSummary } from "../models/workspace";

/**
 * Repository port (DIP / ISP) consumed by the shell ViewModel.
 * Implementations are injected at the composition root.
 */
export interface WorkspaceRepository {
  getSummary(): Promise<WorkspaceSummary>;
}
