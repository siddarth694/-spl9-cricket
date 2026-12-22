import config from './vite.config.js';
export default env=>({...config(env),cacheDir:'node_modules/.vite-phase225',server:{host:'localhost',port:5185,strictPort:true}});
