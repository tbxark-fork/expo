import { createPopToTopSubscription } from './subscribePopToTopOnParentTabPress.shared';

// Native tab hosts handle stack resets on iOS and Android.
export const subscribePopToTopOnParentTabPress = createPopToTopSubscription(
  (data) => data?.__internalTabsType === 'native'
);
