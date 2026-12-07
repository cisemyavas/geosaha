import { Platform } from 'react-native';

import { t } from '@/i18n';

import type { LocationStatus } from './useLiveLocation';

/** A state that blocks measuring, and the one action that fixes it. */
export type LocationProblem = {
  title: string;
  body: string;
  action: string;
  /** True when only the Settings app can fix it. */
  opensSettings: boolean;
};

/**
 * What is wrong with location, if anything. Null while it is usable or still
 * being checked. Shared by the map's notice and the measuring guide card, so
 * both say the same thing.
 */
export function locationProblem(
  status: LocationStatus,
  canAskAgain: boolean,
  platform: string = Platform.OS,
): LocationProblem | null {
  switch (status) {
    case 'denied':
      return {
        title: t.map.permissionTitle,
        body: t.map.permissionBody,
        // Once Android stops asking, only the Settings app can grant it.
        action: canAskAgain ? t.map.permissionAllow : t.map.permissionOpenSettings,
        opensSettings: !canAskAgain,
      };
    case 'servicesOff':
      // Android's retry shows Google's one-tap dialog that switches location
      // on; an iPhone can only be told to do it in Settings.
      return platform === 'android'
        ? {
            title: t.map.servicesOffTitle,
            body: t.map.servicesOffBodyAndroid,
            action: t.map.servicesOffAction,
            opensSettings: false,
          }
        : {
            title: t.map.servicesOffTitle,
            body: t.map.servicesOffBody,
            action: t.common.retry,
            opensSettings: false,
          };
    case 'coarseOnly':
      return {
        title: t.map.coarseOnlyTitle,
        body: t.map.coarseOnlyBody,
        action: t.map.permissionOpenSettings,
        opensSettings: true,
      };
    case 'unavailable':
      return {
        title: t.map.unavailableTitle,
        body: t.map.unavailableBody,
        action: t.common.retry,
        opensSettings: false,
      };
    case 'checking':
    case 'ready':
      return null;
  }
}
