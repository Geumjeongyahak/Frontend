const test=require('node:test');
const assert=require('node:assert/strict');
const {inScope}=require('../scripts/scope.cjs');
test('production TS scope includes Next routes and both existing and migrated paths',()=>{
 for(const p of ['app/(admin)/admin/page.tsx','api/client/authClient.ts','pwa/pages/foo.tsx','middleware.ts','src/features/payment/index.ts','features/payment/index.ts'])assert.equal(inScope(p),true,p);
 for(const p of ['api/client/authClient.test.ts','components/foo.spec.tsx','src/features/__tests__/a.ts','tools/quality/dashboard/src/main.tsx','mocks/server.ts','.next/types/routes.d.ts','next-env.d.ts','public/sw.js','next.config.ts'])assert.equal(inScope(p),false,p);
});
