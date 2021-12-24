module.exports = [
  {
    jobName: 'test',
    pattern: '0 */2 * * * *',
    fn: async () => {
      setTimeout(() => console.log('hie'), 1000);
    },
    isActive: 1,
  },
];
