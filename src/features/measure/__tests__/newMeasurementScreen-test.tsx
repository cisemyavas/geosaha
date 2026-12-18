import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert, TextInput, type AlertButton } from 'react-native';

import { t } from '@/i18n';
import { useAreasStore, useDraftStore } from '@/store';
import { makeArea } from '@/test-support/fixtures';

import NewMeasurementScreen from '../../../../app/measure/new';

jest.mock('expo-sqlite/kv-store', () => {
  const {
    createKvStoreMock,
  } = require('@/test-support/kvStoreMock') as typeof import('@/test-support/kvStoreMock');
  return { __esModule: true, default: createKvStoreMock() };
});

jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-1' }));

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn() },
}));

// The icons ship as ES modules Jest does not load; the screen works without them.
jest.mock(
  'lucide-react-native',
  () =>
    new Proxy(
      {},
      { get: (_target, name) => (name === '__esModule' ? true : () => null) },
    ),
);

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

jest.mock(
  'react-native-safe-area-context',
  () =>
    (require('react-native-safe-area-context/jest/mock') as { default: unknown })
      .default,
);

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);

/** The test setup's TextInput keeps its `focus` on the prototype. */
const focus = (
  TextInput as unknown as {
    prototype: { focus: jest.Mock<void, [], { props: { accessibilityLabel?: string } }> };
  }
).prototype.focus;

/** Labels of the boxes that were given focus, in order. */
function focusedBoxes(): (string | undefined)[] {
  return focus.mock.contexts.map((input) => input.props.accessibilityLabel);
}

async function type(label: string, text: string) {
  await fireEvent.changeText(screen.getByLabelText(label), text);
}

async function chooseQuad() {
  await fireEvent.press(screen.getByText(t.newMeasurement.quadTitle));
}

/** Taps a button of the alert on screen. */
async function answerAlert(title: string, buttonText: string) {
  const call = alert.mock.calls.findLast(([shown]) => shown === title);
  const buttons: AlertButton[] = call?.[2] ?? [];
  const button = buttons.find((entry) => entry.text === buttonText);
  if (!button) throw new Error(`no “${buttonText}” in “${title}”`);
  await act(async () => button.onPress?.());
}

describe('new measurement screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useDraftStore.setState({ draft: null });
    useAreasStore.setState({ areas: [] });
  });

  afterEach(() => {
    useDraftStore.getState().flush();
  });

  it('asks for the area ID before measuring', async () => {
    await render(<NewMeasurementScreen />);

    await chooseQuad();

    expect(screen.getByText(t.newMeasurement.idRequired)).toBeOnTheScreen();
    expect(focusedBoxes()).toEqual([t.newMeasurement.idLabel]);
    expect(useDraftStore.getState().draft).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('moves on from the name box to the ID box', async () => {
    await render(<NewMeasurementScreen />);

    await fireEvent(screen.getByLabelText(t.newMeasurement.nameLabel), 'submitEditing');

    expect(focusedBoxes()).toEqual([t.newMeasurement.idLabel]);
  });

  it('takes spaces alone as no ID', async () => {
    await render(<NewMeasurementScreen />);

    await type(t.newMeasurement.idLabel, '   ');
    await chooseQuad();

    expect(screen.getByText(t.newMeasurement.idRequired)).toBeOnTheScreen();
    expect(useDraftStore.getState().draft).toBeNull();
  });

  it('clears the message once an ID is typed', async () => {
    await render(<NewMeasurementScreen />);
    await chooseQuad();

    await type(t.newMeasurement.idLabel, '6');

    expect(screen.queryByText(t.newMeasurement.idRequired)).not.toBeOnTheScreen();
  });

  it('starts measuring with the name and the ID, spaces trimmed', async () => {
    await render(<NewMeasurementScreen />);

    await type(t.newMeasurement.nameLabel, 'Örnek Cadde');
    await type(t.newMeasurement.idLabel, ' A-6000 ');
    await chooseQuad();

    const { draft } = useDraftStore.getState();
    expect(draft).toMatchObject({
      name: 'Örnek Cadde',
      externalId: 'A-6000',
      mode: 'quad',
    });
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/measure/[id]',
      params: { id: draft?.id },
    });
    expect(alert).not.toHaveBeenCalled();
  });

  it('warns before reusing a saved area’s ID, and starts when told to', async () => {
    useAreasStore.setState({
      areas: [makeArea({ id: 'a1', name: 'Kuzey Otopark', externalId: '6000' })],
    });
    await render(<NewMeasurementScreen />);

    await type(t.newMeasurement.idLabel, '6000');
    await chooseQuad();

    expect(alert).toHaveBeenCalledWith(
      t.newMeasurement.duplicateIdTitle,
      t.newMeasurement.duplicateIdBody('6000', 'Kuzey Otopark'),
      expect.any(Array),
    );
    expect(useDraftStore.getState().draft).toBeNull();

    await answerAlert(
      t.newMeasurement.duplicateIdTitle,
      t.newMeasurement.duplicateIdConfirm,
    );

    expect(useDraftStore.getState().draft?.externalId).toBe('6000');
    expect(router.replace).toHaveBeenCalledTimes(1);
  });

  it('starts nothing when the warning is cancelled', async () => {
    useAreasStore.setState({
      areas: [makeArea({ id: 'a1', externalId: '6000' })],
    });
    await render(<NewMeasurementScreen />);
    await type(t.newMeasurement.idLabel, '6000');
    await chooseQuad();

    await answerAlert(t.newMeasurement.duplicateIdTitle, t.common.cancel);

    expect(useDraftStore.getState().draft).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('still confirms replacing an unfinished measurement after the warning', async () => {
    useAreasStore.setState({
      areas: [makeArea({ id: 'a1', externalId: '6000' })],
    });
    useDraftStore.getState().createDraft('Yarım kalan', '5000', 'free');
    await render(<NewMeasurementScreen />);
    await type(t.newMeasurement.idLabel, '6000');
    await chooseQuad();

    await answerAlert(
      t.newMeasurement.duplicateIdTitle,
      t.newMeasurement.duplicateIdConfirm,
    );
    expect(useDraftStore.getState().draft?.externalId).toBe('5000');

    await answerAlert(
      t.newMeasurement.draftExistsTitle,
      t.newMeasurement.draftExistsConfirm,
    );
    expect(useDraftStore.getState().draft).toMatchObject({
      externalId: '6000',
      mode: 'quad',
    });
  });
});
