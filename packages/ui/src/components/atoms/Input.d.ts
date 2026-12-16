import type { ReactNode } from "react";

export interface InputProps {
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  type?: string;
  value?: string | number;
  placeholder?: string;
  className?: string;
  onChange?: (event: any) => void;
  [key: string]: any;
}
export function Input(props: InputProps): ReactNode;
