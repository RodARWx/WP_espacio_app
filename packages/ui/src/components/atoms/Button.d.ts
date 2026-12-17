import type { ReactNode } from "react";

export interface ButtonProps {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  className?: string;
  onClick?: (event: any) => void;
  children?: ReactNode;
  [key: string]: any;
}
export function Button(props: ButtonProps): ReactNode;
