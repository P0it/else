import '@testing-library/jest-dom/vitest';

// jsdom lacks matchMedia; vendored sidebar/use-mobile rely on it.
if (typeof window !== 'undefined' && !window.matchMedia) {
   window.matchMedia = (query: string) =>
      ({
         matches: false,
         media: query,
         onchange: null,
         addListener: () => {},
         removeListener: () => {},
         addEventListener: () => {},
         removeEventListener: () => {},
         dispatchEvent: () => false,
      }) as MediaQueryList;
}

// Default fake API so screens that query the local server render deterministically in unit tests.
import { beforeEach } from 'vitest';
import { fakeApi, EMPTY_API } from './unit/fake-api';
beforeEach(() => {
   fakeApi(EMPTY_API);
});
