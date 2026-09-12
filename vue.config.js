module.exports = {
    publicPath: process.env.NODE_ENV === 'production' ? "" : "/",
    devServer: {
        host: 'localhost',
        port: 8081,
        https: false,
        proxy: {
            '/api': {
                target: 'https://localhost:7171',
                changeOrigin: true
            }
        }
    }
}