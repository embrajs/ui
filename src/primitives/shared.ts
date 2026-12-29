import { derived, type Readable } from "embra";

export function boolStr(value: boolean): "true" | "false" {
  return value ? "true" : "false";
}

export function boolAttr(source$: Readable<boolean>): Readable<"true" | "false"> {
  return derived(source$, boolStr);
}

export function cx(base: string, extra?: string): string {
  return extra ? `${base} ${extra}` : base;
}
