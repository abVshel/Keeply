import { Image } from 'expo-image';
import React, { useCallback, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const SPRING_CONFIG = {
  damping: 20,
  stiffness: 220,
  mass: 0.8,
};

export interface ZoomableImageViewerProps {
  uri: string;
  style?: StyleProp<ViewStyle>;
  onSingleTap?: () => void;
  onZoomStateChange?: (isZoomed: boolean) => void;
}

function clamp(value: number, min: number, max: number): number {
  'worklet';
  return Math.min(max, Math.max(min, value));
}

/**
 * Smooth pinch-to-zoom (1x–4x), pan while zoomed, and double-tap zoom/reset viewer
 * built with `react-native-gesture-handler` + `react-native-reanimated`.
 */
export function ZoomableImageViewer({
  uri,
  style,
  onSingleTap,
  onZoomStateChange,
}: ZoomableImageViewerProps) {
  const [isZoomed, setIsZoomed] = useState(false);

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const viewWidth = useSharedValue(0);
  const viewHeight = useSharedValue(0);

  const notifyZoomChange = useCallback(
    (zoomed: boolean) => {
      setIsZoomed(zoomed);
      onZoomStateChange?.(zoomed);
    },
    [onZoomStateChange]
  );

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      viewWidth.value = event.nativeEvent.layout.width;
      viewHeight.value = event.nativeEvent.layout.height;
    },
    [viewHeight, viewWidth]
  );

  const composedGesture = useMemo(() => {
    const pinchGesture = Gesture.Pinch()
      .onStart(() => {
        savedScale.value = scale.value;
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
      })
      .onUpdate((event) => {
        const nextScale = clamp(savedScale.value * event.scale, 0.72, MAX_SCALE + 0.5);
        scale.value = nextScale;

        const maxX = Math.max(0, ((Math.max(nextScale, 1) - 1) * viewWidth.value) / 2);
        const maxY = Math.max(0, ((Math.max(nextScale, 1) - 1) * viewHeight.value) / 2);
        translateX.value = clamp(translateX.value, -maxX, maxX);
        translateY.value = clamp(translateY.value, -maxY, maxY);
      })
      .onEnd(() => {
        if (scale.value <= 1.02) {
          scale.value = withSpring(MIN_SCALE, SPRING_CONFIG);
          translateX.value = withSpring(0, SPRING_CONFIG);
          translateY.value = withSpring(0, SPRING_CONFIG);
          savedScale.value = MIN_SCALE;
          savedTranslateX.value = 0;
          savedTranslateY.value = 0;
          scheduleOnRN(notifyZoomChange, false);
          return;
        }

        const clampedScale = clamp(scale.value, MIN_SCALE, MAX_SCALE);
        const maxX = Math.max(0, ((clampedScale - 1) * viewWidth.value) / 2);
        const maxY = Math.max(0, ((clampedScale - 1) * viewHeight.value) / 2);
        const clampedX = clamp(translateX.value, -maxX, maxX);
        const clampedY = clamp(translateY.value, -maxY, maxY);

        scale.value = withSpring(clampedScale, SPRING_CONFIG);
        translateX.value = withSpring(clampedX, SPRING_CONFIG);
        translateY.value = withSpring(clampedY, SPRING_CONFIG);
        savedScale.value = clampedScale;
        savedTranslateX.value = clampedX;
        savedTranslateY.value = clampedY;
        scheduleOnRN(notifyZoomChange, true);
      });

    // When at 1x, require 2 pointers so 1-finger vertical scrolling passes through to parent ScrollView.
    // Once zoomed in, allow smooth 1-finger panning across the zoomed document.
    const panGesture = Gesture.Pan()
      .averageTouches(true)
      .minPointers(isZoomed ? 1 : 2)
      .maxPointers(2)
      .onStart(() => {
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
      })
      .onUpdate((event) => {
        if (scale.value <= 1.02) {
          return;
        }
        const maxX = Math.max(0, ((scale.value - 1) * viewWidth.value) / 2);
        const maxY = Math.max(0, ((scale.value - 1) * viewHeight.value) / 2);
        translateX.value = clamp(savedTranslateX.value + event.translationX, -maxX, maxX);
        translateY.value = clamp(savedTranslateY.value + event.translationY, -maxY, maxY);
      })
      .onEnd(() => {
        if (scale.value <= 1.02) {
          translateX.value = withSpring(0, SPRING_CONFIG);
          translateY.value = withSpring(0, SPRING_CONFIG);
          savedTranslateX.value = 0;
          savedTranslateY.value = 0;
          return;
        }
        const maxX = Math.max(0, ((scale.value - 1) * viewWidth.value) / 2);
        const maxY = Math.max(0, ((scale.value - 1) * viewHeight.value) / 2);
        const clampedX = clamp(translateX.value, -maxX, maxX);
        const clampedY = clamp(translateY.value, -maxY, maxY);
        translateX.value = withSpring(clampedX, SPRING_CONFIG);
        translateY.value = withSpring(clampedY, SPRING_CONFIG);
        savedTranslateX.value = clampedX;
        savedTranslateY.value = clampedY;
      });

    const doubleTapGesture = Gesture.Tap()
      .numberOfTaps(2)
      .maxDelay(260)
      .onEnd((event) => {
        if (scale.value > 1.05) {
          scale.value = withSpring(MIN_SCALE, SPRING_CONFIG);
          translateX.value = withSpring(0, SPRING_CONFIG);
          translateY.value = withSpring(0, SPRING_CONFIG);
          savedScale.value = MIN_SCALE;
          savedTranslateX.value = 0;
          savedTranslateY.value = 0;
          scheduleOnRN(notifyZoomChange, false);
          return;
        }

        const targetScale = DOUBLE_TAP_SCALE;
        const maxX = Math.max(0, ((targetScale - 1) * viewWidth.value) / 2);
        const maxY = Math.max(0, ((targetScale - 1) * viewHeight.value) / 2);
        const focusOffsetX = (viewWidth.value / 2 - event.x) * (targetScale - 1);
        const focusOffsetY = (viewHeight.value / 2 - event.y) * (targetScale - 1);
        const targetX = clamp(focusOffsetX, -maxX, maxX);
        const targetY = clamp(focusOffsetY, -maxY, maxY);

        scale.value = withSpring(targetScale, SPRING_CONFIG);
        translateX.value = withSpring(targetX, SPRING_CONFIG);
        translateY.value = withSpring(targetY, SPRING_CONFIG);
        savedScale.value = targetScale;
        savedTranslateX.value = targetX;
        savedTranslateY.value = targetY;
        scheduleOnRN(notifyZoomChange, true);
      });

    if (onSingleTap) {
      const singleTapGesture = Gesture.Tap()
        .numberOfTaps(1)
        .onEnd(() => {
          if (scale.value <= 1.05) {
            scheduleOnRN(onSingleTap);
          }
        });

      const tapGroup = Gesture.Exclusive(doubleTapGesture, singleTapGesture);
      return Gesture.Simultaneous(pinchGesture, panGesture, tapGroup);
    }

    return Gesture.Simultaneous(pinchGesture, panGesture, doubleTapGesture);
  }, [
    isZoomed,
    notifyZoomChange,
    onSingleTap,
    savedScale,
    savedTranslateX,
    savedTranslateY,
    scale,
    translateX,
    translateY,
    viewHeight,
    viewWidth,
  ]);

  const animatedImageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <View style={[styles.viewport, style]} onLayout={handleLayout}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View style={[styles.canvas, animatedImageStyle]}>
          <Image
            source={{ uri }}
            contentFit="contain"
            style={styles.image}
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvas: {
    width: '100%',
    height: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
