const empty = { get: () => undefined, has: () => false, getAll: () => [] };
export const cookies = async () => empty;
export const headers = async () => ({ get: () => null });
