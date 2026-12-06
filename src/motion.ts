// Shared motion values (from the expo-animation skill tables). Builders live at module scope so they aren't rebuilt per render.
import { cubicBezier, Easing, FadeIn, FadeInDown, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';

/** Strong ease-out for CSS transitions. */
export const CSS_EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
/** On-screen movement (sliding pill). */
export const CSS_EASE_IN_OUT = cubicBezier(0.77, 0, 0.175, 1);
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** Content the user asked for arriving: short rise + fade. Reduced motion keeps only the fade. */
export const enterUp = (delay = 0) => FadeInDown.duration(250).delay(delay).easing(EASE_OUT).reduceMotion(ReduceMotion.System);
export const enterFade = FadeIn.duration(200).easing(EASE_OUT);
export const exitFade = FadeOut.duration(150);
/** Reflow when rows are added, removed or reordered in a short (non-virtualized) list. */
export const reflow = LinearTransition.duration(200).easing(EASE_OUT).reduceMotion(ReduceMotion.System);
