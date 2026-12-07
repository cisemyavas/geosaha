import { Column, Divider, Row, Text } from '@/components/ui';

export type InfoRow = {
  label: string;
  value: string;
};

export type InfoRowsProps = {
  rows: readonly InfoRow[];
};

/** Label/value list for the detail screen's descriptive fields. */
export function InfoRows({ rows }: InfoRowsProps) {
  return (
    <Column gap="sm">
      {rows.map((row, index) => (
        <Column key={row.label} gap="sm">
          {index > 0 ? <Divider /> : null}
          <Row gap="lg" align="flex-start">
            <Text variant="callout" color="textMuted" style={{ flex: 1 }}>
              {row.label}
            </Text>
            <Text
              variant="callout"
              align="right"
              numeric
              style={{ flex: 1.4 }}
            >
              {row.value}
            </Text>
          </Row>
        </Column>
      ))}
    </Column>
  );
}
