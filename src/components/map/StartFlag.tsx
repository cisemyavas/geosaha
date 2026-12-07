import { Flag } from 'lucide-react-native';
import { View } from 'react-native';
import { Marker } from 'react-native-maps';

import { t } from '@/i18n';
import type { Point } from '@/types/domain';

import { MARKER_BODY, MARKER_OUTLINE, MARKER_START } from './markerStyle';

export type StartFlagProps = {
  point: Point;
};

/** The walk's start point, flagged as the spec requires. */
export function StartFlag({ point }: StartFlagProps) {
  return (
    <Marker
      coordinate={{ latitude: point.latitude, longitude: point.longitude }}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={false}
      accessibilityLabel={t.pointRole.start}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: MARKER_START,
          borderWidth: 3,
          borderColor: MARKER_BODY,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: MARKER_OUTLINE,
          shadowOpacity: 1,
          shadowRadius: 2,
          shadowOffset: { width: 0, height: 1 },
          elevation: 5,
        }}
      >
        {/* Near-black on amber: the flag has to read against bright imagery
            and against the amber trail that starts here. */}
        <Flag size={17} strokeWidth={2.6} color="#101A18" />
      </View>
    </Marker>
  );
}
