import { beforeEach, expect, it, vi } from 'vitest';

import { accountCalls } from './calls';

const mockRpc = vi.fn();
const upload = vi.fn();
const remove = vi.fn(async (_paths: string[]) => ({ error: null }));
const auth = { signInWithPassword: vi.fn() };
const calls = accountCalls({ rpc: mockRpc, auth, storage: { from: () => ({ upload, remove }) } } as never, 'https://db.example');

beforeEach(() => vi.clearAllMocks());

it('tells a wrong password from no connection and a server in trouble', async () => {
  const answer = async (error: object) => {
    auth.signInWithPassword.mockResolvedValueOnce({ error });
    return calls.signIn('me@example.com', 'secret');
  };
  expect(await answer({ status: 400 })).toBe('wrong-password');
  expect(await answer({ status: 429 })).toBe('busy');
  expect(await answer({ status: 0 })).toBe('offline');
  expect(await answer({ status: 503 })).toBe('unavailable');
});

it('uploads a picture, uses it, and deletes the one it replaced', async () => {
  upload.mockResolvedValue({ error: null });
  mockRpc.mockResolvedValue({ data: 'me/old-picture.jpg', error: null });
  await calls.addPicture('me', new ArrayBuffer(1));
  const path = upload.mock.calls[0][0];
  expect(path).toMatch(/^me\/[A-Za-z0-9_-]{8,64}\.jpg$/); // As shared.profiles of oevDB wants it.
  expect(mockRpc).toHaveBeenCalledWith('set_avatar', { p_path: path });
  expect(remove).toHaveBeenCalledWith(['me/old-picture.jpg']);
});

it('leaves no file behind when the picture was not taken', async () => {
  upload.mockResolvedValue({ error: null });
  mockRpc.mockResolvedValue({ data: null, error: new Error('no') });
  await expect(calls.addPicture('me', new ArrayBuffer(1))).rejects.toThrow('no');
  expect(remove).toHaveBeenCalledWith([upload.mock.calls[0][0]]);
});
