if (config.devServer) {
  config.devServer.proxy = [
    {
      context: ['/api'],
      target: process.env.MOLECULE_API_URL || 'http://localhost:4000',
      changeOrigin: true,
    },
  ]
}
