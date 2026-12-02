const secureMap = new Map();

export async function getItemAsync(key) {
  return secureMap.has(key) ? secureMap.get(key) : null;
}

export async function setItemAsync(key, value) {
  secureMap.set(key, String(value));
}

export async function deleteItemAsync(key) {
  secureMap.delete(key);
}
