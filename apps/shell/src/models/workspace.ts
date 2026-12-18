export interface WorkspaceSummary {
  environment: string;
  activeListings: number;
  verifiedSpaces: number;
  gatewayHealthy: boolean;
}

export type WorkspaceStatus = "loading" | "success" | "error";

export interface WorkspaceViewState {
  status: WorkspaceStatus;
  data: WorkspaceSummary | null;
  error: string | null;
}
