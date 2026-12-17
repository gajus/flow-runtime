const path = require('node:path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = {
  entry: './src/index.js',
  output: {
    path: path.resolve(__dirname, 'build'),
    filename: 'static/js/[name].[contenthash:8].js',
    assetModuleFilename: 'static/media/[name].[contenthash:8][ext]',
    clean: true
  },
  resolve: {
    fallback: {
      fs: false,
      module: false,
      path: require.resolve('path-browserify'),
      assert: require.resolve('assert/')
    }
  },
  module: {
    rules: [
      {test: /\.jsx?$/, include: path.resolve(__dirname, 'src'), loader: 'babel-loader'},
      {test: /\.css$/, use: [MiniCssExtractPlugin.loader, 'css-loader']},
      {test: /\.(eot|ttf|woff2?|svg|png)$/, type: 'asset/resource'}
    ]
  },
  plugins: [
    new MiniCssExtractPlugin({filename: '[name].[contenthash:8].css'}),
    new HtmlWebpackPlugin({template: './src/index.html'}),
    new webpack.ProvidePlugin({process: 'process/browser'})
  ]
};
