// Checks a real Supabase project: schema, auth settings and row level security (who can see and change what).
// Uses only the public (publishable) key, exactly like the browser does, so it cannot reach anything the app cannot.
//
//   npm run check:supabase     reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from .env.local or the environment
//
// It signs in two anonymous users, creates and removes a few rows, and exits with code 1 if anything fails.
// The anonymous users themselves stay in the project (a public key cannot delete users); purge them in the dashboard.
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

/** Reads KEY=value lines from .env.local, if the file exists. */
function fromEnvFile() {
  try {
    const lines = readFileSync('.env.local', 'utf8').split('\n').map((line) => line.trim());
    const pairs = lines.filter((line) => line.includes('=') && !line.startsWith('#')).map((line) => {
      const at = line.indexOf('=');
      return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
    });
    return Object.fromEntries(pairs);
  } catch {
    return {};
  }
}

const env = { ...fromEnvFile(), ...process.env };
const URL = env.VITE_SUPABASE_URL;
const KEY = env.VITE_SUPABASE_ANON_KEY;
if (!URL || !KEY) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (in .env.local or the environment).');
  process.exit(2);
}

const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
process.on('exit', (code) => {
  console.log(results.join('\n'));
  const failed = results.filter((line) => line.startsWith('FAIL')).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  if (failed && code === 0) process.exitCode = 1;
});

const fresh = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const pickup = { id: 'alatoo', name: 'Площадь Ала-Тоо', address: 'ул. Киевская', lat: 42.87607, lng: 74.60368 };
const newOrder = { service: 'battery', pickup, destination: null, description: 'integration check', price: 600, urgent: false };

// 0. No session at all: the plain anon role must not reach any table.
const nobody = fresh();
for (const table of ['profiles', 'orders', 'favorites']) {
  const { data, error } = await nobody.from(table).select('*');
  // "Closed" means the table exists and access is refused (42501). A missing table (PGRST205) is NOT a pass.
  check(`table ${table} exists`, error?.code !== 'PGRST205', error?.code === 'PGRST205' ? 'the migration has not been applied' : '');
  check(`no session: ${table} is closed`, error?.code === '42501' && !data?.length, error ? `(${error.code} ${error.message.slice(0, 60)})` : `returned ${data?.length} rows`);
}

// 1. Two anonymous visitors, like two different demo users.
const a = fresh();
const b = fresh();
const signedA = await a.auth.signInAnonymously();
const signedB = await b.auth.signInAnonymously();
check('anonymous sign-in is enabled (A)', !signedA.error && !!signedA.data.user, signedA.error?.message ?? '');
check('anonymous sign-in is enabled (B)', !signedB.error && !!signedB.data.user, signedB.error?.message ?? '');
if (signedA.error || signedB.error) process.exit(1);
const idA = signedA.data.user.id;

// 2. The trigger created a profile for each.
const profileA = await a.from('profiles').select('*').eq('id', idA).maybeSingle();
check('a profile row is created for a new user (trigger)', !profileA.error && profileA.data?.id === idA, profileA.error?.message ?? '');
const upd = await a.from('profiles').update({ name: 'Айбек', car: 'Camry', role: 'client' }).eq('id', idA).select().single();
check('a user can edit their own profile', !upd.error && upd.data?.name === 'Айбек', upd.error?.message ?? '');
const spyProfile = await b.from('profiles').select('*').eq('id', idA);
check("B cannot read A's profile", !spyProfile.error && spyProfile.data.length === 0);
const hijack = await b.from('profiles').update({ name: 'Взломано' }).eq('id', idA).select();
check("B cannot edit A's profile", !hijack.error && hijack.data.length === 0);
const stillA = await a.from('profiles').select('name').eq('id', idA).single();
check("A's name is unchanged after B's attempt", stillA.data?.name === 'Айбек');
const insProfile = await a.from('profiles').insert({ id: idA, name: 'x' });
check('clients cannot create profiles (no insert policy)', !!insProfile.error, insProfile.error?.message.slice(0, 60) ?? '');

// 3. Orders: ids come from the database, the owner is set by the database.
const o1 = await a.from('orders').insert(newOrder).select().single();
check('A creates an order; the database assigns the id', !o1.error && /^AH-\d+$/.test(o1.data?.id ?? ''), o1.error?.message ?? o1.data?.id);
check('the owner is set by the database, not the client', o1.data?.user_id === idA);
const o2 = await a.from('orders').insert(newOrder).select().single();
const n1 = Number(o1.data?.id.slice(3));
const n2 = Number(o2.data?.id.slice(3));
check('order numbers keep counting', n2 === n1 + 1, `${o1.data?.id} -> ${o2.data?.id}`);

const listA = await a.from('orders').select('id');
const listB = await b.from('orders').select('id');
check('A sees their own orders', listA.data?.length === 2);
check("B sees none of A's orders", !listB.error && listB.data.length === 0);

const stolen = await b.from('orders').update({ status: 'cancelled', price: 100 }).eq('id', o1.data.id).select();
check("B cannot change A's order", !stolen.error && stolen.data.length === 0);
const wiped = await b.from('orders').delete().eq('id', o1.data.id).select();
check("B cannot delete A's order", !wiped.error && wiped.data.length === 0);
const intact = await a.from('orders').select('status, price').eq('id', o1.data.id).single();
check("A's order is untouched", intact.data?.status === 'searching' && intact.data?.price === 600);

const forged = await b.from('orders').insert({ ...newOrder, user_id: idA });
check("B cannot create an order in A's name", !!forged.error, forged.error?.message.slice(0, 70) ?? 'it was accepted!');

// 4. Constraints keep the data sane even for the owner.
check('a price below 100 is rejected', !!(await a.from('orders').insert({ ...newOrder, price: 50 })).error);
check('an unknown status is rejected', !!(await a.from('orders').update({ status: 'teleported' }).eq('id', o1.data.id)).error);
check('an unknown service is rejected', !!(await a.from('orders').insert({ ...newOrder, service: 'helicopter' })).error);
check('a rating above 5 is rejected', !!(await a.from('orders').update({ rating: 9 }).eq('id', o1.data.id)).error);

// 5. The app's own operations: save progress, finish, rate.
const saved = await a.from('orders').update({
  status: 'completed', agreed: 550, provider_id: 'p1', rating: 5, progress: 1,
  offers: [{ providerId: 'p1', price: 550, eta: 6, distance: 1.8 }],
}).eq('id', o1.data.id).select().single();
check('the app can save a finished, rated order', !saved.error && saved.data?.status === 'completed' && saved.data?.rating === 5, saved.error?.message ?? '');
check('updated_at moves forward on update (trigger)', !saved.error && new Date(saved.data.updated_at) > new Date(saved.data.created_at));

// 6. Favourites.
const addFavourite = () => a.from('favorites').upsert({ provider_id: 'p1' }, { onConflict: 'user_id,provider_id', ignoreDuplicates: true });
check('A can add a favourite', !(await addFavourite()).error);
check('adding the same favourite twice is harmless', !(await addFavourite()).error);
check("B cannot see A's favourites", (await b.from('favorites').select('*')).data?.length === 0);
check('A sees exactly one favourite', (await a.from('favorites').select('provider_id')).data?.length === 1);
const unfav = await b.from('favorites').delete().eq('provider_id', 'p1').select();
check("B cannot remove A's favourite", !unfav.error && unfav.data.length === 0);

// 7. Clearing the history removes only finished orders.
const cleared = await a.from('orders').delete().in('status', ['completed', 'cancelled']).select('id');
check('clear history deletes the finished order only', cleared.data?.length === 1 && cleared.data[0].id === o1.data.id, `deleted ${cleared.data?.map((row) => row.id)}`);
check('the active order is still there', (await a.from('orders').select('id')).data?.length === 1);

// 8. Clean up what this check created.
await a.from('orders').delete().eq('id', o2.data.id);
await a.from('favorites').delete().eq('provider_id', 'p1');
await a.auth.signOut();
await b.auth.signOut();
