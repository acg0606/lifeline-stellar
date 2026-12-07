export function inviteURL(c, index, href = location.href) {
  const { name, needs, cycle, root, salts, commitments, contractId } = c;
  const { secret, allowance, siblings, directions } = c.seats[index];
  const bytes = new TextEncoder().encode(
    JSON.stringify({
      v: c.contractVersion || 1,
      name,
      needs,
      cycle,
      root,
      salts,
      commitments,
      contractId,
      seat: { secret, allowance, siblings, directions },
    }),
  );
  const url = new URL(href);
  url.hash =
    'entrada=' +
    btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replaceAll('=', '');
  return url.href;
}
