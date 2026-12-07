import type { WorkspaceSummary } from "../models/workspace";
import type { WorkspaceRepository } from "../ports/WorkspaceRepository";

/**
 * Concrete HTTP adapter implementing WorkspaceRepository via injectable fetchFn.
 */
export class HttpWorkspaceRepository implements WorkspaceRepository {
  private readonly endpointUrl: string;
  private readonly fetchFn: typeof fetch;

  constructor(
    endpointUrl = "/api/v1/workspace/summary",
    fetchFn: typeof fetch = (input, init) => fetch(input, init)
  ) {
    this.endpointUrl = endpointUrl;
    this.fetchFn = fetchFn;
  }

  async getSummary(): Promise<WorkspaceSummary> {
    const response = await this.fetchFn(this.endpointUrl, {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Workspace summary request failed with HTTP ${response.status}`);
    }

    return (await response.json()) as WorkspaceSummary;
  }
}
