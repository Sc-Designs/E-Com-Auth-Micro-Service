export default {
  presets: [
    [
      '@babel/preset-env',
      {
        targets: {
          node: 'current', // Jest runs on current Node
        },
      },
    ],
  ],
};
