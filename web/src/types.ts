import type { ReactNode } from "react";

export type FieldType = "text" | "textarea" | "select" | "date" | "datetime" | "json" | "list";

export interface Option {
  value: string;
  label: string;
}

export interface FieldSpec {
  name: string;
  label: string;
  type: FieldType;
  options?: Option[]; // for select
  required?: boolean;
  placeholder?: string;
}

export interface ColumnSpec {
  key: string;
  label: string;
  render?: (row: any) => ReactNode;
}

export interface FilterSpec {
  name: string;
  label: string;
  options: Option[];
}
