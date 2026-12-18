import { Trash2 } from 'lucide-react-native';

import { Button, IconButton, Row } from '@/components/ui';
import { quadSaveLabel } from '@/features/guide';
import {
  QUAD_CORNER_COUNT,
  useSaveMeasurement,
  type QuadMeasure,
} from '@/features/measure';
import { t } from '@/i18n';
import type { DraftPhase, Side } from '@/types/domain';

import { MeasureActionButton, samplingRing } from './MeasureActionButton';
import { SidePicker } from './SidePicker';

export type QuadPanelProps = {
  quad: QuadMeasure;
  phase: DraftPhase;
  /** Location is allowed and a fix is in. The guide card says why when not. */
  canCapture: boolean;
  editingPoints: boolean;
  onToggleEditPoints: () => void;
  /** Alan Ekle. The screen wraps it to resume following the surveyor. */
  onAddPart: () => void;
  onCancel: () => void;
  /** Side of the area being measured; null until picked. */
  side: Side | null;
  onSideChange: (side: Side) => void;
};

/**
 * The bottom control panel in quad mode, one layout per phase. The buttons
 * only name their action; what to do and why lives in the guide card.
 */
export function QuadPanel({
  quad,
  phase,
  canCapture,
  editingPoints,
  onToggleEditPoints,
  onAddPart,
  onCancel,
  side,
  onSideChange,
}: QuadPanelProps) {
  const { saving, save } = useSaveMeasurement(quad.validation);

  const busy = quad.progress !== null;
  const backToLastPart =
    quad.corners.length === 0 && quad.finishedParts.length > 0;
  const sideMissing = side === null;

  if (phase === 'ready') {
    return (
      <MeasureActionButton
        label={t.measure.start}
        onPress={quad.start}
        disabled={!canCapture}
      />
    );
  }

  if (phase === 'review') {
    return (
      <>
        {/* Each area gets its own side, before it is kept either way. */}
        <SidePicker value={side} onChange={onSideChange} />

        <MeasureActionButton
          label={
            saving
              ? t.measure.saving
              : quadSaveLabel(quad.finishedParts.length)
          }
          tone="success"
          onPress={save}
          disabled={saving || busy || sideMissing}
        />

        {/* The region grows from here. A row of its own, so it is not
            mistaken for one of the corrections below. */}
        <Button
          label={t.measure.addPart}
          variant="secondary"
          size="lg"
          fullWidth
          disabled={saving || busy || editingPoints || sideMissing}
          onPress={onAddPart}
        />

        {/* Half-width, so the labels may wrap: "Son Köşeyi Yeniden Ölç" is
            wider than half of any phone. */}
        <Row gap="md">
          <Button
            label={editingPoints ? t.measure.editPointsOn : t.measure.editPoints}
            variant="secondary"
            size="lg"
            labelLines={2}
            onPress={onToggleEditPoints}
            style={{ flex: 1 }}
          />
          <Button
            label={t.measure.remeasureLast}
            variant="secondary"
            size="lg"
            labelLines={2}
            disabled={busy || editingPoints}
            onPress={quad.remeasureLastCorner}
            style={{ flex: 1 }}
          />
        </Row>
      </>
    );
  }

  // The corner's fix never settled: take it again, or keep it as it is.
  if (quad.pending) {
    return (
      <>
        <MeasureActionButton
          label={t.measure.retryCapture}
          onPress={() => void quad.markCorner()}
          disabled={!canCapture}
        />
        <Row gap="md">
          <Button
            label={t.measure.saveAnyway}
            variant="secondary"
            size="lg"
            onPress={quad.acceptPending}
            style={{ flex: 1 }}
          />
          <IconButton
            icon={Trash2}
            accessibilityLabel={t.measure.cancelMeasurement}
            onPress={onCancel}
          />
        </Row>
      </>
    );
  }

  return (
    <>
      <MeasureActionButton
        label={
          busy
            ? t.measure.capturing
            : t.measure.saveCorner(
                Math.min(quad.corners.length + 1, QUAD_CORNER_COUNT),
              )
        }
        onPress={() => void quad.markCorner()}
        disabled={!canCapture || busy}
        ring={samplingRing(quad.progress)}
      />

      {/* Destructive actions stay away from the main button, as the spec asks. */}
      <Row gap="md">
        {/* Before the added area has a corner, a mistaken Alan Ekle is the
            only thing to undo: without this the surveyor could not get back
            to Kaydet without measuring another area. */}
        {backToLastPart ? (
          <Button
            label={t.measure.cancelAddPart}
            variant="secondary"
            size="lg"
            disabled={busy}
            onPress={quad.cancelAddPart}
            style={{ flex: 1 }}
          />
        ) : (
          <Button
            label={t.measure.undoCorner}
            variant="secondary"
            size="lg"
            disabled={quad.corners.length === 0 || busy}
            onPress={quad.undoLastCorner}
            style={{ flex: 1 }}
          />
        )}
        <IconButton
          icon={Trash2}
          accessibilityLabel={t.measure.cancelMeasurement}
          onPress={onCancel}
        />
      </Row>
    </>
  );
}
