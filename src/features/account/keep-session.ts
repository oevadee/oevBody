type Fetch = typeof fetch;

/**
 * auth-js ends the session for any answer to a refresh that it does not know as temporary, such as 429, the 540 of a
 * paused project, or the page of a hotel's wifi. Only a clear no of the server may sign somebody out, so anything else
 * counts as no connection. The same as in oevPets.
 */
export function keepSession(send: Fetch): Fetch {
  return async (input, init) => {
    const response = await send(input, init);
    const url = input instanceof Request ? input.url : String(input);
    if (response.ok || !url.includes('grant_type=refresh_token')) return response;
    if (await isRejection(response.clone())) return response;
    throw new TypeError(`No usable answer (${response.status})`);
  };
}

async function isRejection(response: Response): Promise<boolean> {
  if (![400, 401, 403].includes(response.status)) return false;
  try {
    const { error_code, code, error } = await response.json();
    return typeof (error_code ?? code ?? error) === 'string';
  } catch {
    return false;
  }
}
