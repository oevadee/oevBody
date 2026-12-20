import { requireNativeView } from 'expo';
import * as React from 'react';

import type { PoseCameraViewProps } from './PoseCamera.types';

const NativeView: React.ComponentType<PoseCameraViewProps> = requireNativeView('PoseCamera');

/** Live camera preview with an on-device body pose skeleton (iOS, Apple Vision). */
export default function PoseCameraView(props: PoseCameraViewProps) {
  return <NativeView facing="front" {...props} />;
}
