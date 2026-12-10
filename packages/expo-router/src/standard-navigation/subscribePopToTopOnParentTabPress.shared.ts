import type { NativeTabNavigationEventMap } from '../native-tabs/types';
import {
  type NavigationHelpers,
  type NavigationState,
  type ParamListBase,
  StackActions,
} from '../react-navigation/native';

export function createPopToTopSubscription(
  shouldSkip?: (data?: NativeTabNavigationEventMap['tabPress']['data']) => boolean
) {
  return function subscribePopToTopOnParentTabPress(
    navigation: NavigationHelpers<ParamListBase>,
    state: NavigationState
  ) {
    // @ts-expect-error: there may not be a tab navigator in parent
    return navigation.addListener?.('tabPress', (event) => {
      const isFocused = navigation.isFocused();

      requestAnimationFrame(() => {
        if (state.index > 0 && isFocused && !event.defaultPrevented && !shouldSkip?.(event.data)) {
          navigation.dispatch({ ...StackActions.popToTop(), target: state.key });
        }
      });
    });
  };
}
