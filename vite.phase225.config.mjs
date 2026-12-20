import config from './vite.config.js';
export default env=>({...config(env),cacheDir:'node_modules/.vite-phase225',server:{...config(env).server,host:'localhost',port:5185,strictPort:true}});
