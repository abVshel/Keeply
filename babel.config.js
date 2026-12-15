module.exports = function (api) {
  api.cache(true);
  return {
    // In Expo SDK 58, `babel-preset-expo` automatically detects `react-native-reanimated` (v4)
    // and registers `react-native-worklets/plugin` without duplicating worklet transforms.
    presets: ['babel-preset-expo'],
  };
};
