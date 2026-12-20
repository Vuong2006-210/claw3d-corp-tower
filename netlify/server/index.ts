import type { Config } from '@netlify/server';

// Boots the CLAW3D office backend (HTTP health + WebSocket /ws).
// The imported module creates its own http server and listens on process.env.PORT,
// which Netlify Server provides, so no default export is needed here.
import '../../server/index.ts';

export const config: Config = {
  path: ['/ws', '/api/*'],
};
