import type { ReactNode } from "react";

export interface CardProps {
  title?: string;
  className?: string;
  children?: ReactNode;
}
export function Card(props: CardProps): ReactNode;
