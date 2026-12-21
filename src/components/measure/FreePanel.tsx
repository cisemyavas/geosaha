import { Pause, Trash2 } from 'lucide-react-native';

import { Button, IconButton, Pulse, Row } from '@/components/ui';
import { quadSaveLabel } from '@/features/guide';
import { useSaveMeasurement, type FreeMeasure } from '@/features/measure';
import { t } from '@/i18n';
import type { DraftPhase, Side } from '@/types/domain';

import { MeasureActionButton, samplingRing } from './MeasureActionButton';
import { SidePicker } from './SidePicker';

export type FreePanelProps = {
  free: FreeMeasure;
  phase: DraftPhase;
  /** Location is allowed and a fix is in. The guide card says why when not. */
  canCapture: boolean;
  editingPoints: boolean;
  onToggleEditPoints: () => void;
  /** Alan Ekle. The screen wraps it to resume following the surveyor. */
  onAddPart: () => void;
  onCancel: () => void;
  /** Side of the walked area; null until picked. */
  side: Side | null;
  onSideChange: (side: Side) => void;
};

/**
 * The bottom control panel in free mode, one layout per phase. The buttons
 * only name their action; what to do and why lives in the guide card.
 */
export function FreePanel({
  free,
  phase,
  canCapture,
  editingPoints,
  onToggleEditPoints,
  onAddPart,
  onCancel,
  side,
  onSideChange,
}: FreePanelProps) {
  const { saving, save } = useSaveMeasurement(free.validation);

  const busy = free.progress !== null;
  const sideMissing = side === null;
  // After Alan Ekle, until Başlat: the closed area can still be taken back.
  const backToLastPart =
    free.points.length === 0 && free.finishedParts.length > 0;

  if (phase === 'ready') {
    // The start point's fix never settled: take it again, or keep it.
    if (free.pending) {
      return (
        <>
          <MeasureActionButton
            label={t.measure.retryCapture}
            onPress={() => void free.start()}
            disabled={!canCapture}
          />
          <Row gap="md">
            <Button
              label={t.measure.saveAnyway}
              variant="secondary"
              size="lg"
              onPress={free.acceptPending}
              style={{ flex: 1 }}
            />
          </Row>
        </>
      );
    }

    const startButton = (
      <MeasureActionButton
        label={busy ? t.measure.capturing : t.measure.start}
        onPress={() => void free.start()}
        disabled={!canCapture || busy}
        ring={samplingRing(free.progress)}
      />
    );
    if (!backToLastPart) return startButton;

    return (
      <>
        {startButton}
        <Row gap="md">
          <Button
            label={t.measure.cancelAddPart}
            variant="secondary"
            size="lg"
            disabled={busy}
            onPress={free.cancelAddPart}
            style={{ flex: 1 }}
          />
        </Row>
      </>
    );
  }

  if (phase === 'paused') {
    return (
      <>
        <MeasureActionButton label={t.measure.resume} onPress={free.resume} />
        <Row gap="md">
          <Button
            label={t.measure.cancelMeasurementLong}
            variant="secondary"
            size="lg"
            onPress={onCancel}
            style={{ flex: 1 }}
          />
        </Row>
      </>
    );
  }

  if (phase === 'review') {
    return (
      <>
        <SidePicker value={side} onChange={onSideChange} />

        <MeasureActionButton
          label={
            saving
              ? t.measure.saving
              : quadSaveLabel(free.finishedParts.length)
          }
          tone="success"
          onPress={save}
          disabled={saving || sideMissing}
        />

        {/* The region grows from here, as in quad mode. */}
        <Button
          label={t.measure.addPart}
          variant="secondary"
          size="lg"
          fullWidth
          disabled={saving || editingPoints || sideMissing}
          onPress={onAddPart}
        />

        <Row gap="md">
          <Button
            label={editingPoints ? t.measure.editPointsOn : t.measure.editPoints}
            variant="secondary"
            size="lg"
            onPress={onToggleEditPoints}
            style={{ flex: 1 }}
          />
        </Row>
      </>
    );
  }

  // Measuring: the walk records itself and corners mark themselves, so the
  // only decision left is when to close.
  return (
    <>
      {/* Beats once closing becomes possible; the enabled state, the card and
          the vibration carry the same news for anyone who cannot see motion. */}
      <Pulse active={free.closure.allowed}>
        <MeasureActionButton
          label={t.measure.closeArea}
          tone={free.closure.allowed ? 'success' : 'neutral'}
          onPress={free.closeArea}
          disabled={!free.closure.allowed}
        />
      </Pulse>

      <Row gap="md">
        <Button
          label={t.measure.closeStraight}
          variant="secondary"
          size="lg"
          labelLines={2}
          disabled={free.straightGapM === null}
          onPress={free.closeStraight}
          style={{ flex: 1 }}
        />
        <IconButton
          icon={Pause}
          accessibilityLabel={t.measure.pause}
          onPress={free.pause}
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
