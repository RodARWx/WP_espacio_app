import type { ReactNode } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  id?: string;
  label?: string;
  options?: SelectOption[];
  hint?: string;
  error?: string;
  className?: string;
  onChange?: (event: any) => void;
  [key: string]: any;
}
export function Select(props: SelectProps): ReactNode;
