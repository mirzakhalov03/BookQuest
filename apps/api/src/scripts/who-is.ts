/**
 * Read-only: who is behind a registration number, Telegram id or @handle — every
 * name the account has used, what it registered as, and who lists it as a contact.
 *
 *   pnpm --filter @bookquest/api who-is 3085
 *   pnpm --filter @bookquest/api who-is 7384702159
 *   pnpm --filter @bookquest/api who-is @habibiyyam
 */
import { connectToDatabase, disconnectFromDatabase } from '../db/connect.js';
import { ParticipantModel } from '../models/participant.model.js';
import { TelegramIdentityModel } from '../models/telegram-identity.model.js';
import { UserModel } from '../models/user.model.js';
import { escapeRegex } from '../utils/regex.js';

const day = (date: Date) => date.toISOString().slice(0, 16).replace('T', ' ');
const fullName = (first?: string | null, last?: string | null) => [first, last].filter(Boolean).join(' ');
const handleRx = (handle: string) => new RegExp(`^@?${escapeRegex(handle.replace(/^@/, ''))}$`, 'i');

/** Every Telegram account the query could mean. */
async function resolveAccounts(query: string): Promise<string[]> {
  if (/^\d{1,4}$/.test(query)) {
    const rows = await ParticipantModel.find({ number: Number(query) }, 'user').lean();
    const users = await UserModel.find({ _id: { $in: rows.map((r) => r.user) } }, 'telegramUserId').lean();
    return users.flatMap((u) => (u.telegramUserId ? [u.telegramUserId] : []));
  }
  if (/^\d+$/.test(query)) return [query];
  const rx = handleRx(query);
  const [users, identities] = await Promise.all([
    UserModel.find({ username: rx }, 'telegramUserId').lean(),
    TelegramIdentityModel.find({ username: rx }, 'telegramUserId').lean()
  ]);
  return [...new Set([...users, ...identities].flatMap((r) => (r.telegramUserId ? [r.telegramUserId] : [])))];
}

async function describe(telegramUserId: string): Promise<void> {
  const user = await UserModel.findOne({ telegramUserId }, 'firstName lastName username lastSeenAt').lean();
  console.log(`\n■ Telegram ${telegramUserId}${user ? '' : '  (never signed in)'}`);

  const identities = await TelegramIdentityModel.find({ telegramUserId }).sort({ firstSeenAt: 1 }).lean();
  console.log('  Names used:');
  if (identities.length === 0) console.log('    none recorded');
  for (const id of identities) {
    console.log(
      `    ${fullName(id.firstName, id.lastName)}${id.username ? ` @${id.username}` : ''}` +
        `  · ${day(id.firstSeenAt)} → ${day(id.lastSeenAt)}  [${id.sources.join(', ')}]`
    );
  }

  if (user) {
    const registrations = await ParticipantModel.find({ user: user._id }).lean();
    for (const p of registrations) {
      const by = p.registeredBy;
      console.log(
        `  Registered #${p.number} as "${p.fullName}", contact ${p.contact.value}` +
          (by ? `  (account was "${fullName(by.firstName, by.lastName)}"${by.username ? ` @${by.username}` : ''}${by.backfilled ? ', reconstructed' : ''})` : '')
      );
    }
  }

  // Registrations elsewhere that list one of this account's handles as their contact.
  const handles = [...new Set(identities.flatMap((id) => (id.username ? [id.username] : [])))];
  if (user?.username) handles.push(user.username);
  for (const handle of new Set(handles)) {
    const rx = handleRx(handle);
    const naming = await ParticipantModel.find(
      { user: { $ne: user?._id }, $or: [{ 'contact.value': rx }, { 'previousContacts.value': rx }] },
      'number fullName'
    ).lean();
    for (const p of naming) console.log(`  Listed as the contact on #${p.number} "${p.fullName}" (another account)`);
  }
}

async function main(): Promise<void> {
  const query = process.argv[2]?.trim();
  if (!query) throw new Error('Usage: who-is <reg number | telegram id | @handle>');
  await connectToDatabase();

  const accounts = await resolveAccounts(query);
  if (accounts.length === 0) console.log(`No account found for ${query}.`);
  for (const account of accounts) await describe(account);

  // A handle nobody has signed in with may still be someone's typed contact.
  if (accounts.length === 0 && !/^\d+$/.test(query)) {
    const rx = handleRx(query);
    const typed = await ParticipantModel.find({ $or: [{ 'contact.value': rx }, { 'previousContacts.value': rx }] }, 'number fullName user').lean();
    const users = await UserModel.find({ _id: { $in: typed.map((p) => p.user) } }, 'telegramUserId firstName').lean();
    const byId = new Map(users.map((u) => [String(u._id), u]));
    for (const p of typed) {
      const owner = byId.get(String(p.user));
      console.log(`\n${query} is the contact on #${p.number} "${p.fullName}", registered from ${owner ? `"${owner.firstName}" (${owner.telegramUserId})` : 'an unknown account'}`);
    }
  }
  await disconnectFromDatabase();
}

main().catch(async (error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  await disconnectFromDatabase();
  process.exit(1);
});
