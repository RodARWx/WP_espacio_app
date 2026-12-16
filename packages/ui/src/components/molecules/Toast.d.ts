import type { ReactNode } from "react";

export interface ToastProps {
  tone?: "success" | "danger" | "warning" | "info";
  message?: string;
}
export function Toast(props: ToastProps): ReactNode;
