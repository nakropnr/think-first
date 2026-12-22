export const Platform = {
  OS: 'web',
  Version: 0,
  select(spec) {
    return spec.web ?? spec.default;
  },
};

export const PermissionsAndroid = {
  RESULTS: {
    GRANTED: 'granted',
    DENIED: 'denied',
    NEVER_ASK_AGAIN: 'never_ask_again',
  },
  async check() {
    return false;
  },
  async request() {
    return 'denied';
  },
};

export default { Platform, PermissionsAndroid };
