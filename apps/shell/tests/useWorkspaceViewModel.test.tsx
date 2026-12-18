import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { WorkspaceRepository } from "../src/ports/WorkspaceRepository";
import { useWorkspaceViewModel } from "../src/viewmodels/useWorkspaceViewModel";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("useWorkspaceViewModel (MVVM + DIP + Figma tokens)", () => {
  it("transitions to success state and exposes @espacio/ui CSS variable tokens", async () => {
    const mockRepository: WorkspaceRepository = {
      getSummary: vi.fn().mockResolvedValue({
        environment: "qa",
        activeListings: 24,
        verifiedSpaces: 18,
        gatewayHealthy: true,
      }),
    };

    const { result } = renderHook(() => useWorkspaceViewModel(mockRepository), {
      wrapper: createWrapper(),
    });

    expect(result.current.status).toBe("loading");

    await waitFor(() => {
      expect(result.current.status).toBe("success");
    });

    expect(result.current.error).toBeNull();
    expect(result.current.data).toEqual({
      environment: "qa",
      activeListings: 24,
      verifiedSpaces: 18,
      gatewayHealthy: true,
    });
    expect(result.current.tokens.primary).toBe("var(--espacio-primary)");
    expect(result.current.tokens.accent).toBe("var(--espacio-accent)");
    expect(result.current.tokens.primary).not.toMatch(/^#[0-9a-f]{3,8}$/i);
  });

  it("transitions to error state when the repository port rejects", async () => {
    const failingRepository: WorkspaceRepository = {
      getSummary: vi.fn().mockRejectedValue(new Error("Gateway timeout (504)")),
    };

    const { result } = renderHook(() => useWorkspaceViewModel(failingRepository), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.status).toBe("error");
    });

    expect(result.current.data).toBeNull();
    expect(result.current.error).toBe("Gateway timeout (504)");
  });
});
