import type { Db } from './db';
import type { SettingsState } from './settings';
import type { Tools } from './tools';
import type { WorkspaceLayout } from './workspace';

/** Shared server state handed to route modules. */
export type AppContext = {
   db: Db;
   layout: WorkspaceLayout;
   settings: SettingsState;
   tools: (force?: boolean) => Promise<Tools>;
};
