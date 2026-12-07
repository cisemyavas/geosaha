import { t } from '@/i18n';

import { locationProblem } from '../problem';

describe('locationProblem', () => {
  it('offers a retry when the receiver would not start', () => {
    expect(locationProblem('unavailable', true, 'android')).toEqual({
      title: t.map.unavailableTitle,
      body: t.map.unavailableBody,
      action: t.common.retry,
      opensSettings: false,
    });
  });

  it('switches location on from the card on Android', () => {
    const problem = locationProblem('servicesOff', true, 'android');
    expect(problem?.action).toBe(t.map.servicesOffAction);
    expect(problem?.body).toBe(t.map.servicesOffBodyAndroid);
    expect(problem?.opensSettings).toBe(false);
  });

  it('asks an iPhone user to switch location on, then retry', () => {
    const problem = locationProblem('servicesOff', true, 'ios');
    expect(problem?.action).toBe(t.common.retry);
    expect(problem?.body).toBe(t.map.servicesOffBody);
  });

  it('has nothing to say while location works or is being checked', () => {
    expect(locationProblem('ready', true, 'android')).toBeNull();
    expect(locationProblem('checking', true, 'android')).toBeNull();
  });
});
