import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Shows a calm banner while the device is offline; screens keep their last loaded data. */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  const insets = useSafeAreaInsets();
  useEffect(() => NetInfo.addEventListener((s) => setOffline(s.isConnected === false)), []);
  if (!offline) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ paddingTop: insets.top + 4, paddingBottom: 6, backgroundColor: '#D99A32', alignItems: 'center' }}>
      <Text style={{ color: '#202D2A', fontWeight: '700' }}>You're offline — showing saved results</Text>
    </View>
  );
}
