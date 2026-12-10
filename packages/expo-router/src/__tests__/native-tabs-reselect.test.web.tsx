/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ExpoRoot } from '../ExpoRoot';
import { router } from '../imperative-api';
import { Stack } from '../layouts/Stack';
import { NativeTabs } from '../native-tabs';
import { getMockContext } from '../testing-library/mock-config';

const resizeObserverDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver');

beforeAll(() => {
  // The web Stack observes its frame, which jsdom does not implement.
  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
});

afterAll(() => {
  if (resizeObserverDescriptor) {
    Object.defineProperty(globalThis, 'ResizeObserver', resizeObserverDescriptor);
  } else {
    Reflect.deleteProperty(globalThis, 'ResizeObserver');
  }
});

it('preserves the nested stack on tab switch and pops it to the root on reselect', async () => {
  window.history.replaceState(null, '', '/');
  render(
    <ExpoRoot
      context={getMockContext({
        _layout: () => (
          <NativeTabs>
            <NativeTabs.Trigger name="library" />
            <NativeTabs.Trigger name="index" />
          </NativeTabs>
        ),
        index: () => <h1>Home</h1>,
        'library/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
        'library/index': () => <h1>Library</h1>,
        'library/details': () => <h1>Details</h1>,
      })}
      location="/library"
    />
  );

  await act(() => router.push('/library/details'));
  await waitFor(() => expect(window.location.pathname).toBe('/library/details'));

  const libraryTab = screen.getByRole('tab', { name: 'library' });
  fireEvent.mouseDown(screen.getByRole('tab', { name: 'index' }), { button: 0 });
  await waitFor(() => expect(window.location.pathname).toBe('/'));

  fireEvent.mouseDown(libraryTab, { button: 0 });
  await waitFor(() => expect(window.location.pathname).toBe('/library/details'));
  await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  expect(window.location.pathname).toBe('/library/details');

  fireEvent.mouseDown(libraryTab, { button: 0 });
  await waitFor(() => expect(window.location.pathname).toBe('/library'));
});
