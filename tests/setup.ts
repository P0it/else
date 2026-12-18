import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

// findBy*/waitFor default to 1 s. The first render of a screen in a file loads its whole module tree,
// which under a parallel run can take longer; 5 s removes that cold-start flake without slowing passing tests.
configure({ asyncUtilTimeout: 5000 });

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
