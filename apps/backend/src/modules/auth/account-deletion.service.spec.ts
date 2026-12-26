jest.mock('../../infrastructure/vector', () => ({ VectorStoreService: class {} }));

import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { AccountDeletionService, USER_OWNED_COLLECTIONS } from './account-deletion.service';

const USER = '6765a1f0c2b1a2d3e4f50617';

describe('AccountDeletionService', () => {
  it('deletes the user and every owned collection in one transaction', async () => {
    const deleted: string[] = [];
    const session = {
      withTransaction: (fn: () => Promise<void>) => fn(),
      endSession: jest.fn().mockResolvedValue(undefined),
    };
    const connection = {
      startSession: () => Promise.resolve(session),
      collection: (name: string) => ({
        find: () => ({
          toArray: () =>
            Promise.resolve([
              { _id: 'd1', vectorProvider: 'atlas' },
              { _id: 'd2', vectorProvider: 'qdrant' },
            ]),
        }),
        deleteOne: (_f: unknown, o: { session: unknown }) => {
          expect(o.session).toBe(session);
          deleted.push(name);
          return Promise.resolve();
        },
        deleteMany: (f: { userId: { $in: unknown[] } }, o: { session: unknown }) => {
          expect(o.session).toBe(session);
          expect(f.userId.$in.map(String)).toEqual([USER, USER]);
          deleted.push(name);
          return Promise.resolve();
        },
      }),
    };
    const vectors = { deleteFromProvider: jest.fn().mockResolvedValue(undefined) };

    await new AccountDeletionService(connection as never, vectors as never).deleteAccount(USER);

    expect(deleted.sort()).toEqual(['users', ...USER_OWNED_COLLECTIONS].sort());
    expect(vectors.deleteFromProvider.mock.calls).toEqual([['qdrant', USER, 'd2']]);
    expect(session.endSession).toHaveBeenCalled();
  });

  /** A new feature with user data must be added to the list. */
  it('covers every collection whose schema has a userId', () => {
    const root = join(__dirname, '..');
    const files = (readdirSync(root, { recursive: true }) as string[]).filter((f) =>
      f.endsWith('.schema.ts'),
    );
    const owned = files
      .map((f) => readFileSync(join(root, f), 'utf8'))
      .filter((source) => /\buserId!?:/.test(source))
      .map((source) => /collection: '([^']+)'/.exec(source)?.[1]);

    expect(owned.length).toBeGreaterThan(5);
    expect(USER_OWNED_COLLECTIONS).toEqual(expect.arrayContaining(owned));
  });
});
