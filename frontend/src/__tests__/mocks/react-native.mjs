export const Platform = {
  OS: 'web',
  select(spec) {
    return spec.web ?? spec.default;
  },
};

export default { Platform };
