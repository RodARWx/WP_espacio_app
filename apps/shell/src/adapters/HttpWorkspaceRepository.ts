import type { WorkspaceSummary } from "../models/workspace";
import type { WorkspaceRepository } from "../ports/WorkspaceRepository";
import { GatewayClient } from "./GatewayClient";

/**
 * Concrete HTTP adapter implementing WorkspaceRepository via GatewayClient (CORS + JWT).
 */
export class HttpWorkspaceRepository implements WorkspaceRepository {
  private readonly endpointUrl: string;
  private readonly gatewayClient: GatewayClient;

  constructor(
    endpointUrl = "/api/v1/workspace/summary",
    fetchFn: typeof fetch = (input, init) => fetch(input, init)
  ) {
    this.endpointUrl = endpointUrl;
    this.gatewayClient = new GatewayClient(undefined, fetchFn);
  }

  async getSummary(): Promise<WorkspaceSummary> {
    return this.gatewayClient.request<WorkspaceSummary>(this.endpointUrl);
  }
}
