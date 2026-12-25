import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ringRotations } from '@/lib/ring';

/**
 * A circular progress ring built from Views: a track plus two half rings, each clipped to its side.
 * A half ring is a circle with only its top and right borders colored, which is a 180° arc;
 * turned 45° it covers the right half, turned 225° the left.
 */
export function ProgressRing(props: {
  size: number;
  stroke: number;
  ratio: number;
  color: string;
  track: string;
  children?: ReactNode;
}) {
  const { size, stroke, ratio, color, track, children } = props;
  const { right, left } = ringRotations(ratio);
  const half = size / 2;
  const arc = {
    width: size,
    height: size,
    borderRadius: half,
    borderWidth: stroke,
    borderTopColor: color,
    borderRightColor: color,
    borderBottomColor: 'transparent',
    borderLeftColor: 'transparent',
  } as const;

  return (
    <View style={{ width: size, height: size }}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: half, borderWidth: stroke, borderColor: track }]} />
      {/* Right half: shows 0–180°. The arc starts on the hidden left side and turns into view. */}
      <View style={[styles.clip, { left: half, width: half, height: size }]}>
        {right > 0 && <View style={[arc, { position: 'absolute', left: -half, transform: [{ rotate: `${225 + right}deg` }] }]} />}
      </View>
      {/* Left half: shows 180–360°, once the right half is full. */}
      <View style={[styles.clip, { left: 0, width: half, height: size }]}>
        {left > 0 && <View style={[arc, { position: 'absolute', left: 0, transform: [{ rotate: `${45 + left}deg` }] }]} />}
      </View>
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { position: 'absolute', top: 0, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
