import type { ReactNode } from "react";

export interface BadgeProps {
  tone?: "neutral" | "success" | "danger" | "warning";
  children?: ReactNode;
}
export function Badge(props: BadgeProps): ReactNode;
