export function serializeDecimal<T extends { unitValue?: unknown }>(
  row: T,
): T & { unitValue: number | null } {
  const v = row.unitValue;
  const unitValue =
    v === null || v === undefined
      ? null
      : Number((v as { toString(): string }).toString());
  return { ...row, unitValue };
}
