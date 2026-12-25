const edition = {
  options(tier, ppi) {
    const codes = Printset.presets[Number($('last').value)];
    return {targets: codes.map(code => Printset.target(code, tier, ppi))};
  },
  guideNote() {
    return t('内含英文打印说明和原图。','Each ZIP includes an English print guide and the original images.');
  }
};
