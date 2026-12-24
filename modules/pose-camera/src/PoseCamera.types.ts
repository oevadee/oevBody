import type { StyleProp, ViewStyle } from 'react-native';

/** Joint names sent by the native view (Apple Vision body pose). */
export type JointName =
  | 'nose'
  | 'neck'
  | 'root'
  | 'leftShoulder'
  | 'rightShoulder'
  | 'leftElbow'
  | 'rightElbow'
  | 'leftWrist'
  | 'rightWrist'
  | 'leftHip'
  | 'rightHip'
  | 'leftKnee'
  | 'rightKnee'
  | 'leftAnkle'
  | 'rightAnkle';

/** x, y normalized 0–1 in the upright image, origin top-left; c = confidence 0–1. */
export type Joint = { x: number; y: number; c: number };

export type Pose = Partial<Record<JointName, Joint>>;

export type PoseEventPayload = { joints: Pose; t: number };

export type PoseCameraViewProps = {
  /** Camera runs only while true. Ask for camera permission before setting it. */
  active: boolean;
  facing?: 'front' | 'back';
  /** Color of the lines between the joints. */
  skeletonColor?: string;
  onPose?: (event: { nativeEvent: PoseEventPayload }) => void;
  onCameraError?: (event: { nativeEvent: { message: string } }) => void;
  style?: StyleProp<ViewStyle>;
};
